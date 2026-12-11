import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApplicationStatus,
  InvitationStatus,
  KitchenShift,
  KitchenTaskCategory,
  KitchenTaskStatus,
  MealType,
  MembershipStatus,
  MessCustomerStatus,
  MessFeedbackStatus,
  MessFeedbackType,
  MessMealAttendanceStatus,
  MessPaymentStatus,
  MessSubscriptionStatus,
  PaymentMethod,
  RoleCode,
  StockTransactionType,
  UserStatus,
} from '@prisma/client';
import {
  addDecimals,
  decimalToMinorUnits,
  minorUnitsToDecimalString,
  normalizePagination,
} from '@platform/shared';
import { AuditService } from '../audit/audit.service';
import { generateRandomToken, hashPassword, hashWithPepper } from '../common/crypto.util';
import { loadAppConfig } from '../config/env';
import { NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MessService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  async getDashboardStats(businessId: string) {
    const todayStart = new Date(new Date().toISOString().slice(0, 10));
    const [
      totalCustomers,
      activeSubscriptions,
      pendingRegistrations,
      todaysMealAttendance,
      activeMealPlans,
      allInventory,
      recentPurchases,
      expenses,
      subPayments,
    ] = await Promise.all([
      this.prisma.messCustomer.count({ where: { businessId, deletedAt: null } }),
      this.prisma.messSubscription.count({
        where: { businessId, status: MessSubscriptionStatus.ACTIVE },
      }),
      this.prisma.registrationApplication.count({
        where: { businessId, categoryCode: 'MESS', status: { in: ['PENDING', 'CORRECTION_REQUESTED'] } },
      }),
      this.prisma.messMealAttendance.count({
        where: { businessId, attendanceDate: todayStart, status: MessMealAttendanceStatus.CONSUMED },
      }),
      this.prisma.messMealPlan.count({
        where: { businessId, isActive: true, deletedAt: null },
      }),
      this.prisma.messInventoryItem.findMany({
        where: { businessId, deletedAt: null },
      }),
      this.prisma.messPurchase.findMany({
        where: { businessId },
        include: { vendor: { select: { name: true } } },
        orderBy: { purchaseDate: 'desc' },
        take: 5,
      }),
      this.prisma.messExpense.findMany({ where: { businessId } }),
      this.prisma.messSubscriptionPayment.findMany({
        where: { businessId, status: 'COMPLETED' },
      }),
    ]);

    const lowStockItems = allInventory.filter(
      (item) => Number(item.currentQuantity) <= Number(item.reorderThreshold),
    );
    const totalExpensesMinor = expenses.reduce(
      (sum, e) => sum + decimalToMinorUnits(e.amount.toString()),
      0,
    );
    const subscriptionRevenueMinor = subPayments.reduce(
      (sum, p) => sum + decimalToMinorUnits(p.amount.toString()),
      0,
    );

    return {
      stats: {
        totalCustomers,
        activeSubscriptions,
        pendingRegistrations,
        todaysMealAttendance,
        activeMealPlans,
        inventoryAlertsCount: lowStockItems.length,
        totalExpenses: minorUnitsToDecimalString(totalExpensesMinor),
        subscriptionRevenue: minorUnitsToDecimalString(subscriptionRevenueMinor),
      },
      lowStockItems,
      recentPurchases,
    };
  }

  async getBusinessProfile(businessId: string) {
    return this.prisma.business.findFirstOrThrow({
      where: { id: businessId, deletedAt: null },
    });
  }

  async updateBusinessProfile(businessId: string, actorUserId: string, data: any) {
    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.address ? { address: data.address } : {}),
        ...(data.contactPhone ? { contactPhone: data.contactPhone } : {}),
        ...(data.contactEmail !== undefined ? { contactEmail: data.contactEmail } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.rulesText !== undefined ? { rulesText: data.rulesText } : {}),
        ...(data.physicalLocationRef !== undefined ? { physicalLocationRef: data.physicalLocationRef } : {}),
      },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'MESS_BUSINESS_UPDATED',
      entityType: 'Business',
      entityId: businessId,
    });
    return updated;
  }

  // =========================================================================
  // CUSTOMER REGISTRATIONS & APPROVAL WORKFLOW
  // =========================================================================

  async listApplications(
    businessId: string,
    query: { status?: ApplicationStatus; page?: number; limit?: number },
  ) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit);
    const where: any = {
      businessId,
      categoryCode: 'MESS',
      ...(query.status ? { status: query.status } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.registrationApplication.findMany({
        where,
        include: {
          applicantUser: { select: { id: true, fullName: true, email: true, mobileNumber: true } },
        },
        orderBy: { submittedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.registrationApplication.count({ where }),
    ]);
    return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async reviewApplication(
    businessId: string,
    applicationId: string,
    ownerUserId: string,
    input: {
      action: 'APPROVE' | 'REJECT' | 'REQUEST_CORRECTION';
      reasonOrNotes?: string;
      paymentVerified?: boolean;
    },
  ) {
    const app = await this.prisma.registrationApplication.findFirst({
      where: { id: applicationId, businessId, categoryCode: 'MESS' },
    });
    if (!app) throw new NotFoundException('Mess application not found');
    if (app.status === ApplicationStatus.APPROVED || app.status === ApplicationStatus.REJECTED) {
      throw new BadRequestException(`Application is already ${app.status}`);
    }

    if (input.action === 'REJECT') {
      const updated = await this.prisma.registrationApplication.update({
        where: { id: app.id },
        data: {
          status: ApplicationStatus.REJECTED,
          rejectionReason: input.reasonOrNotes,
          reviewedByUserId: ownerUserId,
          reviewedAt: new Date(),
        },
      });
      if (app.applicantUserId) {
        await this.notifications.create({
          userId: app.applicantUserId,
          businessId,
          title: 'Mess Registration Rejected',
          message: `Your mess registration was rejected: ${input.reasonOrNotes}`,
          type: 'MESS_APPLICATION_REJECTED',
        });
      }
      await this.audit.log({
        businessId,
        actorUserId: ownerUserId,
        action: 'MESS_APPLICATION_REJECTED',
        entityType: 'RegistrationApplication',
        entityId: app.id,
        metadata: { reason: input.reasonOrNotes },
      });
      return updated;
    }

    if (input.action === 'REQUEST_CORRECTION') {
      const updated = await this.prisma.registrationApplication.update({
        where: { id: app.id },
        data: {
          status: ApplicationStatus.CORRECTION_REQUESTED,
          reviewNotes: input.reasonOrNotes,
          reviewedByUserId: ownerUserId,
          reviewedAt: new Date(),
        },
      });
      if (app.applicantUserId) {
        await this.notifications.create({
          userId: app.applicantUserId,
          businessId,
          title: 'Mess Registration Correction Requested',
          message: `Please update your registration: ${input.reasonOrNotes}`,
          type: 'MESS_APPLICATION_CORRECTION',
        });
      }
      return updated;
    }

    const data = app.applicationData as Record<string, any>;
    const mealPlan = await this.prisma.messMealPlan.findFirst({
      where: { id: data.mealPlanId, businessId, deletedAt: null },
    });
    if (!mealPlan) {
      throw new BadRequestException('Selected meal plan no longer exists.');
    }

    const customerRole = await this.prisma.role.findUniqueOrThrow({
      where: { code: RoleCode.MESS_CUSTOMER },
    });

    const res = await this.prisma.$transaction(async (tx) => {
      let targetUserId = app.applicantUserId;
      if (!targetUserId) {
        const existingUser = await tx.user.findUnique({
          where: { mobileNumber: data.mobileNumber },
        });
        if (existingUser) {
          targetUserId = existingUser.id;
          await tx.user.update({
            where: { id: existingUser.id },
            data: { status: UserStatus.ACTIVE, mobileVerified: true },
          });
        } else {
          const fallbackEmail =
            data.email && String(data.email).trim()
              ? String(data.email).trim().toLowerCase()
              : `mess.customer.${Date.now()}.${Math.floor(Math.random() * 1000)}@customer.local`;
          const createdUser = await tx.user.create({
            data: {
              fullName: data.fullName,
              mobileNumber: data.mobileNumber,
              mobileVerified: true,
              email: fallbackEmail,
              passwordHash: hashPassword(generateRandomToken(16)),
              address: data.address || 'Registered via QR',
              status: UserStatus.ACTIVE,
            },
          });
          targetUserId = createdUser.id;
        }
      }

      const customerCode = `SUH-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

      const customer = await tx.messCustomer.upsert({
        where: { businessId_userId: { businessId, userId: targetUserId } },
        update: {
          applicationId: app.id,
          fullName: data.fullName,
          mobileNumber: data.mobileNumber,
          email: data.email || null,
          dietaryPreferences: data.dietaryPreferences || null,
          foodAllergies: data.foodAllergies || null,
          allergyConsentGiven: Boolean(data.allergyConsentGiven),
          status: MessCustomerStatus.ACTIVE,
        },
        create: {
          businessId,
          userId: targetUserId,
          customerCode,
          applicationId: app.id,
          fullName: data.fullName,
          mobileNumber: data.mobileNumber,
          email: data.email || null,
          address: data.address || null,
          organizationOrCollege: data.organizationOrCollege || null,
          dietaryPreferences: data.dietaryPreferences || null,
          foodAllergies: data.foodAllergies || null,
          allergyConsentGiven: Boolean(data.allergyConsentGiven),
          emergencyContactName: data.emergencyContactName || null,
          emergencyContactNumber: data.emergencyContactNumber || null,
        },
      });

      await tx.businessMembership.upsert({
        where: {
          businessId_userId_roleId: {
            businessId,
            userId: targetUserId,
            roleId: customerRole.id,
          },
        },
        update: {
          status: MembershipStatus.ACTIVE,
          approvedByUserId: ownerUserId,
          approvedAt: new Date(),
        },
        create: {
          businessId,
          userId: targetUserId,
          roleId: customerRole.id,
          status: MembershipStatus.ACTIVE,
          approvedByUserId: ownerUserId,
          approvedAt: new Date(),
        },
      });

      const startDate = new Date(data.subscriptionStartDate || new Date().toISOString());
      const endDate = new Date(startDate.getTime() + mealPlan.durationDays * 24 * 60 * 60 * 1000);

      // Subscription activates ONLY when owner approves AND payment condition is satisfied
      const subscriptionStatus = input.paymentVerified
        ? MessSubscriptionStatus.ACTIVE
        : MessSubscriptionStatus.PENDING;

      const subscription = await tx.messSubscription.create({
        data: {
          businessId,
          customerId: customer.id,
          mealPlanId: mealPlan.id,
          subscriptionCode: `SUB-${Date.now().toString(36).toUpperCase()}`,
          startDate,
          endDate,
          status: subscriptionStatus,
          totalPrice: mealPlan.price,
          amountPaid: input.paymentVerified ? mealPlan.price : '0.00',
          paymentStatus: input.paymentVerified ? MessPaymentStatus.PAID : MessPaymentStatus.PENDING,
          approvedByUserId: ownerUserId,
          approvedAt: new Date(),
        },
      });

      const updatedApp = await tx.registrationApplication.update({
        where: { id: app.id },
        data: {
          status: ApplicationStatus.APPROVED,
          applicantUserId: targetUserId,
          reviewNotes: input.reasonOrNotes || 'Approved',
          reviewedByUserId: ownerUserId,
          reviewedAt: new Date(),
        },
      });

      return { application: updatedApp, customer, subscription };
    });

    await this.notifications.create({
      userId: res.customer.userId,
      businessId,
      title: 'Mess Registration Approved',
      message: `Welcome to Suhani Kitchen! Customer ID: ${res.customer.customerCode}. Subscription status: ${res.subscription.status}.`,
      type: 'MESS_APPLICATION_APPROVED',
      linkUrl: '/portal/mess',
    });

    await this.audit.log({
      businessId,
      actorUserId: ownerUserId,
      action: 'MESS_APPLICATION_APPROVED',
      entityType: 'RegistrationApplication',
      entityId: app.id,
      metadata: {
        customerId: res.customer.id,
        subscriptionStatus: res.subscription.status,
      },
    });

    return res;
  }

  // =========================================================================
  // CUSTOMERS, MEAL PLANS & SUBSCRIPTIONS
  // =========================================================================

  async listCustomers(
    businessId: string,
    query: { search?: string; page?: number; limit?: number },
    includeSensitiveDetails: boolean,
  ) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit);
    const where: any = {
      businessId,
      deletedAt: null,
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { customerCode: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.messCustomer.findMany({
        where,
        select: {
          id: true,
          customerCode: true,
          fullName: true,
          status: true,
          dietaryPreferences: true,
          foodAllergies: true, // Protected allergy field shown for kitchen safety
          joinedAt: true,
          ...(includeSensitiveDetails
            ? {
                mobileNumber: true,
                email: true,
                address: true,
                organizationOrCollege: true,
                emergencyContactName: true,
                emergencyContactNumber: true,
              }
            : {}),
          subscriptions: {
            where: { status: { in: ['ACTIVE', 'PENDING'] } },
            include: { mealPlan: { select: { name: true, mealsIncluded: true } } },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.messCustomer.count({ where }),
    ]);
    return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async listMealPlans(businessId: string) {
    const items = await this.prisma.messMealPlan.findMany({
      where: { businessId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async createMealPlan(
    businessId: string,
    actorUserId: string,
    input: {
      name: string;
      description?: string;
      mealsIncluded: MealType[];
      durationDays: number;
      price: string;
      isActive?: boolean;
    },
  ) {
    const plan = await this.prisma.messMealPlan.create({
      data: {
        businessId,
        name: input.name,
        description: input.description,
        mealsIncluded: input.mealsIncluded,
        durationDays: input.durationDays,
        price: input.price,
        isActive: input.isActive ?? true,
      },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'MESS_MEAL_PLAN_CREATED',
      entityType: 'MessMealPlan',
      entityId: plan.id,
    });
    return plan;
  }

  async updateMealPlan(businessId: string, planId: string, data: any) {
    const existing = await this.prisma.messMealPlan.findFirst({
      where: { id: planId, businessId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Meal plan not found');
    return this.prisma.messMealPlan.update({ where: { id: planId }, data });
  }

  async listSubscriptions(businessId: string, status?: MessSubscriptionStatus) {
    const items = await this.prisma.messSubscription.findMany({
      where: { businessId, ...(status ? { status } : {}) },
      include: {
        customer: { select: { id: true, fullName: true, customerCode: true } },
        mealPlan: { select: { id: true, name: true, mealsIncluded: true, durationDays: true } },
        payments: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async createSubscription(
    businessId: string,
    actorUserId: string,
    input: {
      customerId: string;
      mealPlanId: string;
      startDate: string;
      amountPaid: string;
      paymentStatus: MessPaymentStatus;
      notes?: string;
    },
  ) {
    const [customer, mealPlan, existingActive] = await Promise.all([
      this.prisma.messCustomer.findFirst({
        where: { id: input.customerId, businessId, deletedAt: null },
      }),
      this.prisma.messMealPlan.findFirst({
        where: { id: input.mealPlanId, businessId, deletedAt: null },
      }),
      this.prisma.messSubscription.findFirst({
        where: { customerId: input.customerId, businessId, status: MessSubscriptionStatus.ACTIVE },
      }),
    ]);

    if (!customer) throw new NotFoundException('Mess customer not found');
    if (!mealPlan) throw new NotFoundException('Meal plan not found');
    if (existingActive) {
      throw new ConflictException('Customer already has an active subscription. Cancel or expire it first.');
    }

    const startDate = new Date(input.startDate);
    const endDate = new Date(startDate.getTime() + mealPlan.durationDays * 24 * 60 * 60 * 1000);
    const isPaidOrWaived =
      input.paymentStatus === MessPaymentStatus.PAID ||
      input.paymentStatus === MessPaymentStatus.WAIVED;

    const sub = await this.prisma.messSubscription.create({
      data: {
        businessId,
        customerId: customer.id,
        mealPlanId: mealPlan.id,
        subscriptionCode: `SUB-${Date.now().toString(36).toUpperCase()}`,
        startDate,
        endDate,
        status: isPaidOrWaived ? MessSubscriptionStatus.ACTIVE : MessSubscriptionStatus.PENDING,
        totalPrice: mealPlan.price,
        amountPaid: input.amountPaid,
        paymentStatus: input.paymentStatus,
        approvedByUserId: actorUserId,
        approvedAt: new Date(),
        notes: input.notes,
      },
    });

    await this.audit.log({
      businessId,
      actorUserId,
      action: 'MESS_SUBSCRIPTION_CREATED',
      entityType: 'MessSubscription',
      entityId: sub.id,
    });
    return sub;
  }

  async recordSubscriptionPayment(
    businessId: string,
    subscriptionId: string,
    actorUserId: string,
    input: {
      amount: string;
      method: PaymentMethod;
      referenceNumber: string;
      idempotencyKey: string;
      notes?: string;
    },
  ) {
    const dup = await this.prisma.messSubscriptionPayment.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (dup) throw new ConflictException('Duplicate payment blocked by idempotency key.');

    return this.prisma.$transaction(async (tx) => {
      const sub = await tx.messSubscription.findFirst({
        where: { id: subscriptionId, businessId },
      });
      if (!sub) throw new NotFoundException('Subscription not found');

      const newPaid = addDecimals(sub.amountPaid.toString(), input.amount);
      const totalMinor = decimalToMinorUnits(sub.totalPrice.toString());
      const newPaidMinor = decimalToMinorUnits(newPaid);
      if (newPaidMinor > totalMinor) {
        throw new BadRequestException('Payment exceeds subscription total price.');
      }

      const payment = await tx.messSubscriptionPayment.create({
        data: {
          businessId,
          customerId: sub.customerId,
          subscriptionId: sub.id,
          receiptNumber: `MESS-RCPT-${Date.now().toString(36).toUpperCase()}`,
          amount: input.amount,
          method: input.method,
          referenceNumber: input.referenceNumber,
          idempotencyKey: input.idempotencyKey,
          notes: input.notes,
          recordedByUserId: actorUserId,
        },
      });

      const fullyPaid = newPaidMinor >= totalMinor;
      const updatedSub = await tx.messSubscription.update({
        where: { id: sub.id },
        data: {
          amountPaid: newPaid,
          paymentStatus: fullyPaid ? MessPaymentStatus.PAID : MessPaymentStatus.PARTIAL,
          status: fullyPaid ? MessSubscriptionStatus.ACTIVE : sub.status,
        },
      });

      return { payment, subscription: updatedSub };
    });
  }

  async updateSubscriptionStatus(
    businessId: string,
    subscriptionId: string,
    status: MessSubscriptionStatus,
  ) {
    const sub = await this.prisma.messSubscription.findFirst({
      where: { id: subscriptionId, businessId },
    });
    if (!sub) throw new NotFoundException('Subscription not found');
    return this.prisma.messSubscription.update({ where: { id: sub.id }, data: { status } });
  }

  // =========================================================================
  // MENUS & MEAL ATTENDANCE
  // =========================================================================

  async listMenus(businessId: string, fromDate?: string) {
    const items = await this.prisma.messMenu.findMany({
      where: {
        businessId,
        ...(fromDate ? { menuDate: { gte: new Date(fromDate.slice(0, 10)) } } : {}),
      },
      include: { items: true },
      orderBy: [{ menuDate: 'asc' }, { mealType: 'asc' }],
    });
    return { items };
  }

  async upsertMenu(
    businessId: string,
    actorUserId: string,
    input: {
      menuDate: string;
      mealType: MealType;
      title: string;
      notes?: string;
      items: Array<{ itemName: string; category?: string; isVegetarian?: boolean; allergenInfo?: string }>;
    },
  ) {
    const dateObj = new Date(input.menuDate.slice(0, 10));
    return this.prisma.$transaction(async (tx) => {
      const menu = await tx.messMenu.upsert({
        where: {
          businessId_menuDate_mealType: {
            businessId,
            menuDate: dateObj,
            mealType: input.mealType,
          },
        },
        update: { title: input.title, notes: input.notes, publishedByUserId: actorUserId },
        create: {
          businessId,
          menuDate: dateObj,
          mealType: input.mealType,
          title: input.title,
          notes: input.notes,
          publishedByUserId: actorUserId,
        },
      });

      await tx.messMenuItem.deleteMany({ where: { menuId: menu.id } });
      if (Array.isArray(input.items) && input.items.length > 0) {
        await tx.messMenuItem.createMany({
          data: input.items.map((it) => ({
            businessId,
            menuId: menu.id,
            itemName: it.itemName,
            category: it.category,
            isVegetarian: it.isVegetarian ?? true,
            allergenInfo: it.allergenInfo,
          })),
        });
      }

      return tx.messMenu.findUnique({ where: { id: menu.id }, include: { items: true } });
    });
  }

  async listMealAttendance(businessId: string, date?: string) {
    const items = await this.prisma.messMealAttendance.findMany({
      where: {
        businessId,
        ...(date ? { attendanceDate: new Date(date.slice(0, 10)) } : {}),
      },
      include: {
        customer: { select: { id: true, fullName: true, customerCode: true } },
      },
      orderBy: { attendanceDate: 'desc' },
      take: 200,
    });
    return { items };
  }

  async markMealAttendance(
    businessId: string,
    actorUserId: string,
    input: {
      customerId: string;
      attendanceDate: string;
      mealType: MealType;
      status: MessMealAttendanceStatus;
    },
  ) {
    const customer = await this.prisma.messCustomer.findFirst({
      where: { id: input.customerId, businessId, deletedAt: null },
    });
    if (!customer) throw new NotFoundException('Customer not found');

    const activeSub = await this.prisma.messSubscription.findFirst({
      where: { businessId, customerId: customer.id, status: MessSubscriptionStatus.ACTIVE },
    });
    const dateObj = new Date(input.attendanceDate.slice(0, 10));

    return this.prisma.messMealAttendance.upsert({
      where: {
        customerId_attendanceDate_mealType: {
          customerId: customer.id,
          attendanceDate: dateObj,
          mealType: input.mealType,
        },
      },
      update: { status: input.status, markedByUserId: actorUserId },
      create: {
        businessId,
        customerId: customer.id,
        subscriptionId: activeSub?.id ?? null,
        attendanceDate: dateObj,
        mealType: input.mealType,
        status: input.status,
        markedByUserId: actorUserId,
      },
    });
  }

  // =========================================================================
  // INVENTORY, STOCK TRANSACTIONS, PURCHASES, VENDORS, KITCHEN, WASTAGE, EXPENSES
  // =========================================================================

  async listInventory(businessId: string) {
    const items = await this.prisma.messInventoryItem.findMany({
      where: { businessId, deletedAt: null },
      orderBy: { itemName: 'asc' },
    });
    return { items };
  }

  async createInventoryItem(businessId: string, input: any) {
    return this.prisma.messInventoryItem.create({
      data: {
        businessId,
        itemName: input.itemName,
        category: input.category,
        unit: input.unit,
        currentQuantity: input.currentQuantity ?? '0',
        reorderThreshold: input.reorderThreshold ?? '5',
        averageUnitCost: input.averageUnitCost ?? '0',
        storageLocation: input.storageLocation,
      },
    });
  }

  async listStockTransactions(businessId: string) {
    const items = await this.prisma.messStockTransaction.findMany({
      where: { businessId },
      include: { inventoryItem: { select: { itemName: true, unit: true } } },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    return { items };
  }

  async recordStockTransaction(
    businessId: string,
    actorUserId: string,
    input: {
      inventoryItemId: string;
      transactionType: StockTransactionType;
      quantity: string;
      unitCost?: string;
      referenceNote?: string;
    },
  ) {
    const qty = Number(input.quantity);
    if (Number.isNaN(qty) || qty <= 0) {
      throw new BadRequestException('Quantity must be greater than 0');
    }

    return this.prisma.$transaction(async (tx) => {
      const item = await tx.messInventoryItem.findFirst({
        where: { id: input.inventoryItemId, businessId, deletedAt: null },
      });
      if (!item) throw new NotFoundException('Inventory item not found');

      const currentQty = Number(item.currentQuantity);
      let nextQty = currentQty;
      if (input.transactionType === StockTransactionType.IN) {
        nextQty = currentQty + qty;
      } else if (
        input.transactionType === StockTransactionType.OUT ||
        input.transactionType === StockTransactionType.WASTAGE
      ) {
        if (currentQty < qty) {
          throw new BadRequestException(`Insufficient stock for ${item.itemName} (available: ${currentQty})`);
        }
        nextQty = currentQty - qty;
      } else {
        nextQty = qty; // ADJUSTMENT sets absolute quantity
      }

      const unitCostNum = Number(input.unitCost ?? item.averageUnitCost);
      const totalCost = (qty * unitCostNum).toFixed(2);

      const stockTx = await tx.messStockTransaction.create({
        data: {
          businessId,
          inventoryItemId: item.id,
          transactionType: input.transactionType,
          quantity: qty.toFixed(3),
          unitCost: unitCostNum.toFixed(2),
          totalCost,
          referenceNote: input.referenceNote,
          recordedByUserId: actorUserId,
        },
      });

      const updatedItem = await tx.messInventoryItem.update({
        where: { id: item.id },
        data: {
          currentQuantity: nextQty.toFixed(3),
          ...(input.transactionType === StockTransactionType.IN ? { lastRestockedAt: new Date() } : {}),
        },
      });

      return { transaction: stockTx, item: updatedItem };
    });
  }

  async listVendors(businessId: string) {
    const items = await this.prisma.messVendor.findMany({
      where: { businessId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async createVendor(businessId: string, input: any) {
    return this.prisma.messVendor.create({ data: { businessId, ...input } });
  }

  async listPurchases(businessId: string) {
    const items = await this.prisma.messPurchase.findMany({
      where: { businessId },
      include: { vendor: { select: { name: true } } },
      orderBy: { purchaseDate: 'desc' },
    });
    return { items };
  }

  async createPurchase(businessId: string, actorUserId: string, input: any) {
    return this.prisma.messPurchase.create({
      data: {
        businessId,
        vendorId: input.vendorId || null,
        invoiceNumber: input.invoiceNumber,
        purchaseDate: new Date(input.purchaseDate),
        totalAmount: input.totalAmount,
        paymentStatus: input.paymentStatus || MessPaymentStatus.PAID,
        itemsSummary: input.itemsSummary ?? [],
        notes: input.notes,
        recordedByUserId: actorUserId,
      },
    });
  }

  async listKitchenTasks(businessId: string) {
    const items = await this.prisma.messKitchenTask.findMany({
      where: { businessId },
      orderBy: [{ taskDate: 'desc' }, { createdAt: 'desc' }],
    });
    return { items };
  }

  async createKitchenTask(
    businessId: string,
    input: {
      taskDate: string;
      shift: KitchenShift;
      title: string;
      category: KitchenTaskCategory;
      notes?: string;
    },
  ) {
    return this.prisma.messKitchenTask.create({
      data: {
        businessId,
        taskDate: new Date(input.taskDate.slice(0, 10)),
        shift: input.shift,
        title: input.title,
        category: input.category,
        notes: input.notes,
      },
    });
  }

  async updateKitchenTask(businessId: string, taskId: string, status: KitchenTaskStatus) {
    const existing = await this.prisma.messKitchenTask.findFirst({
      where: { id: taskId, businessId },
    });
    if (!existing) throw new NotFoundException('Kitchen task not found');
    return this.prisma.messKitchenTask.update({
      where: { id: taskId },
      data: {
        status,
        completedAt: status === KitchenTaskStatus.COMPLETED ? new Date() : existing.completedAt,
      },
    });
  }

  async listFoodWastage(businessId: string) {
    const items = await this.prisma.messFoodWastage.findMany({
      where: { businessId },
      orderBy: { wastageDate: 'desc' },
    });
    return { items };
  }

  async recordFoodWastage(businessId: string, actorUserId: string, input: any) {
    return this.prisma.messFoodWastage.create({
      data: {
        businessId,
        wastageDate: new Date(input.wastageDate.slice(0, 10)),
        mealType: input.mealType,
        itemDescription: input.itemDescription,
        quantityKg: input.quantityKg,
        estimatedCost: input.estimatedCost ?? '0.00',
        reason: input.reason,
        recordedByUserId: actorUserId,
      },
    });
  }

  async listExpenses(businessId: string) {
    const items = await this.prisma.messExpense.findMany({
      where: { businessId },
      include: { vendor: { select: { name: true } } },
      orderBy: { expenseDate: 'desc' },
    });
    return { items };
  }

  async createExpense(businessId: string, actorUserId: string, input: any) {
    return this.prisma.messExpense.create({
      data: {
        businessId,
        vendorId: input.vendorId || null,
        title: input.title,
        category: input.category,
        amount: input.amount,
        expenseDate: new Date(input.expenseDate),
        paymentMethod: input.paymentMethod || PaymentMethod.BANK_TRANSFER,
        referenceNumber: input.referenceNumber,
        notes: input.notes,
        recordedByUserId: actorUserId,
      },
    });
  }

  async listFeedbacks(businessId: string) {
    const items = await this.prisma.messFeedback.findMany({
      where: { businessId },
      include: { customer: { select: { id: true, fullName: true, customerCode: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async respondToFeedback(
    businessId: string,
    feedbackId: string,
    actorUserId: string,
    input: { status: MessFeedbackStatus; responseNotes?: string },
  ) {
    const fb = await this.prisma.messFeedback.findFirst({ where: { id: feedbackId, businessId } });
    if (!fb) throw new NotFoundException('Feedback not found');
    return this.prisma.messFeedback.update({
      where: { id: feedbackId },
      data: {
        status: input.status,
        responseNotes: input.responseNotes,
        respondedByUserId: actorUserId,
        respondedAt: new Date(),
      },
    });
  }

  // =========================================================================
  // STAFF MANAGEMENT & REPORTS
  // =========================================================================

  async listStaffAndInvitations(businessId: string) {
    const [staff, invitations] = await Promise.all([
      this.prisma.businessMembership.findMany({
        where: { businessId, role: { code: RoleCode.MESS_STAFF } },
        include: {
          user: { select: { id: true, fullName: true, email: true, mobileNumber: true } },
          role: { select: { code: true, name: true } },
          permissions: { include: { permission: { select: { code: true, name: true } } } },
        },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.staffInvitation.findMany({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { staff, invitations };
  }

  async createStaffInvitation(
    businessId: string,
    ownerUserId: string,
    input: {
      staffTitle: string;
      targetEmail?: string;
      targetMobile?: string;
      permissions: string[];
      expiresInDays: number;
    },
  ) {
    const cfg = loadAppConfig();
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: RoleCode.MESS_STAFF } });
    const rawCode = `MESS-${generateRandomToken(6).toUpperCase()}`;

    const invitation = await this.prisma.staffInvitation.create({
      data: {
        businessId,
        roleId: role.id,
        invitationCodeHash: hashWithPepper(rawCode, cfg.qrTokenPepper),
        codePreview: rawCode.slice(0, 7),
        staffTitle: input.staffTitle,
        targetEmail: input.targetEmail || null,
        targetMobile: input.targetMobile || null,
        permissionsJson: input.permissions,
        status: InvitationStatus.PENDING,
        createdByUserId: ownerUserId,
        expiresAt: new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000),
      },
    });

    await this.audit.log({
      businessId,
      actorUserId: ownerUserId,
      action: 'MESS_STAFF_INVITATION_CREATED',
      entityType: 'StaffInvitation',
      entityId: invitation.id,
    });

    return { invitation, invitationCode: rawCode };
  }

  async authorizeStaffMembership(
    businessId: string,
    membershipId: string,
    ownerUserId: string,
    input: { permissions: string[]; status?: MembershipStatus },
  ) {
    const membership = await this.prisma.businessMembership.findFirst({
      where: { id: membershipId, businessId, role: { code: RoleCode.MESS_STAFF } },
    });
    if (!membership) throw new NotFoundException('Mess staff membership not found');

    const perms = await this.prisma.permission.findMany({
      where: { code: { in: input.permissions }, categoryCode: 'MESS' },
    });

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.membershipPermission.deleteMany({ where: { membershipId: membership.id } });
      if (perms.length > 0) {
        await tx.membershipPermission.createMany({
          data: perms.map((p) => ({
            membershipId: membership.id,
            permissionId: p.id,
            grantedByUserId: ownerUserId,
          })),
        });
      }
      return tx.businessMembership.update({
        where: { id: membership.id },
        data: {
          status: input.status ?? MembershipStatus.ACTIVE,
          approvedByUserId: ownerUserId,
          approvedAt: new Date(),
        },
        include: {
          user: { select: { id: true, fullName: true, email: true } },
          permissions: { include: { permission: true } },
        },
      });
    });

    await this.notifications.create({
      userId: membership.userId,
      businessId,
      title: 'Mess Staff Access Updated',
      message: `Your mess staff status is now ${updated.status}.`,
      type: 'STAFF_AUTHORIZED',
    });

    await this.audit.log({
      businessId,
      actorUserId: ownerUserId,
      action: 'MESS_STAFF_PERMISSIONS_UPDATED',
      entityType: 'BusinessMembership',
      entityId: membership.id,
      metadata: { status: updated.status, permissions: perms.map((p) => p.code) },
    });

    return updated;
  }

  async getReportsAndAudit(businessId: string) {
    const [subPayments, expenses, purchases, wastage, auditLogs] = await Promise.all([
      this.prisma.messSubscriptionPayment.findMany({ where: { businessId, status: 'COMPLETED' } }),
      this.prisma.messExpense.findMany({ where: { businessId } }),
      this.prisma.messPurchase.findMany({ where: { businessId } }),
      this.prisma.messFoodWastage.findMany({ where: { businessId } }),
      this.prisma.auditLog.findMany({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { actorUser: { select: { fullName: true } } },
      }),
    ]);

    const revenueMinor = subPayments.reduce((s, p) => s + decimalToMinorUnits(p.amount.toString()), 0);
    const expensesMinor = expenses.reduce((s, e) => s + decimalToMinorUnits(e.amount.toString()), 0);
    const purchasesMinor = purchases.reduce((s, p) => s + decimalToMinorUnits(p.totalAmount.toString()), 0);
    const wastageKg = wastage.reduce((s, w) => s + Number(w.quantityKg), 0);

    return {
      financialSummary: {
        subscriptionRevenue: minorUnitsToDecimalString(revenueMinor),
        totalExpenses: minorUnitsToDecimalString(expensesMinor),
        totalPurchases: minorUnitsToDecimalString(purchasesMinor),
        totalWastageKg: wastageKg.toFixed(3),
      },
      auditLogs,
    };
  }
}

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  ApplicationStatus,
  ComplaintStatus,
  InvitationStatus,
  LeaveRequestStatus,
  MaintenanceTaskStatus,
  MembershipStatus,
  PGAllocationStatus,
  PGAttendanceStatus,
  PGBedStatus,
  PGInvoiceStatus,
  PaymentMethod,
  PriorityLevel,
  RoleCode,
  UserStatus,
} from '@prisma/client';
import {
  addDecimals,
  decimalToMinorUnits,
  minorUnitsToDecimalString,
  normalizePagination,
  subtractDecimals,
} from '@platform/shared';
import { AuditService } from '../audit/audit.service';
import { generateRandomToken, hashPassword, hashWithPepper } from '../common/crypto.util';
import { loadAppConfig } from '../config/env';
import { NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PgOperationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  // =========================================================================
  // STUDENT REGISTRATIONS & APPROVAL WORKFLOW
  // =========================================================================

  async listApplications(
    businessId: string,
    query: { status?: ApplicationStatus; search?: string; page?: number; limit?: number },
  ) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit);
    const where: any = {
      businessId,
      categoryCode: 'PG',
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.registrationApplication.findMany({
        where,
        include: {
          applicantUser: { select: { id: true, fullName: true, email: true, mobileNumber: true } },
          documents: {
            where: { deletedAt: null },
            select: {
              id: true,
              documentType: true,
              originalFileName: true,
              mimeType: true,
              sizeBytes: true,
              verificationStatus: true,
              uploadedAt: true,
            },
          },
        },
        orderBy: { submittedAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.registrationApplication.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async reviewApplication(
    businessId: string,
    applicationId: string,
    ownerUserId: string,
    input: {
      action: 'APPROVE' | 'REJECT' | 'REQUEST_CORRECTION';
      reasonOrNotes?: string;
      roomId?: string;
      bedId?: string;
      monthlyRent?: string;
      securityDeposit?: string;
    },
  ) {
    const app = await this.prisma.registrationApplication.findFirst({
      where: { id: applicationId, businessId, categoryCode: 'PG' },
    });
    if (!app) {
      throw new NotFoundException('Registration application not found');
    }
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
          title: 'PG Application Rejected',
          message: `Your PG application was rejected: ${input.reasonOrNotes}`,
          type: 'PG_APPLICATION_REJECTED',
        });
      }
      await this.audit.log({
        businessId,
        actorUserId: ownerUserId,
        action: 'PG_APPLICATION_REJECTED',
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
          title: 'PG Application Corrections Requested',
          message: `Please update your application: ${input.reasonOrNotes}`,
          type: 'PG_APPLICATION_CORRECTION',
        });
      }
      await this.audit.log({
        businessId,
        actorUserId: ownerUserId,
        action: 'PG_APPLICATION_CORRECTION_REQUESTED',
        entityType: 'RegistrationApplication',
        entityId: app.id,
        metadata: { notes: input.reasonOrNotes },
      });
      return updated;
    }

    // APPROVE flow inside atomic DB transaction
    const data = app.applicationData as Record<string, any>;
    const residentRole = await this.prisma.role.findUniqueOrThrow({
      where: { code: RoleCode.PG_RESIDENT },
    });

    const result = await this.prisma.$transaction(async (tx) => {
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
              : `resident.${Date.now()}.${Math.floor(Math.random() * 1000)}@resident.local`;
          const createdUser = await tx.user.create({
            data: {
              fullName: data.fullName,
              mobileNumber: data.mobileNumber,
              mobileVerified: true,
              email: fallbackEmail,
              passwordHash: hashPassword(generateRandomToken(16)),
              address: data.permanentAddress || 'Registered via QR',
              dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
              gender: data.gender ?? null,
              status: UserStatus.ACTIVE,
            },
          });
          targetUserId = createdUser.id;
        }
      }

      const residentCode = `ASH-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

      const resident = await tx.pGResident.upsert({
        where: { businessId_userId: { businessId, userId: targetUserId } },
        update: {
          applicationId: app.id,
          fullName: data.fullName,
          mobileNumber: data.mobileNumber,
          email: data.email || null,
          status: 'ACTIVE',
        },
        create: {
          businessId,
          userId: targetUserId,
          residentCode,
          applicationId: app.id,
          fullName: data.fullName,
          dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
          gender: data.gender ?? null,
          mobileNumber: data.mobileNumber,
          email: data.email || null,
          permanentAddress: data.permanentAddress,
          city: data.city,
          state: data.state,
          pinCode: data.pinCode,
          nativePlace: data.nativePlace || null,
          fatherName: data.fatherName || null,
          fatherContact: data.fatherContact || null,
          motherName: data.motherName || null,
          motherContact: data.motherContact || null,
          guardianName: data.guardianName || null,
          guardianContact: data.guardianContact || null,
          emergencyContactName: data.emergencyContactName,
          emergencyContactNumber: data.emergencyContactNumber,
          emergencyRelationship: data.emergencyRelationship,
          occupantType: data.occupantType,
          occupationDetails: {
            collegeName: data.collegeName,
            course: data.course,
            branch: data.branch,
            currentYearSemester: data.currentYearSemester,
            studentIdNumber: data.studentIdNumber,
            collegeAddress: data.collegeAddress,
            companyName: data.companyName,
            designation: data.designation,
            officeAddress: data.officeAddress,
            employmentType: data.employmentType,
          },
          identityDocumentType: data.identityDocumentType || 'NONE',
          identityVerificationStatus: data.identityVerificationStatus || 'NOT_PROVIDED',
          joinedAt: data.joiningDate ? new Date(data.joiningDate) : new Date(),
        },
      });

      await tx.documentMetadata.updateMany({
        where: { applicationId: app.id },
        data: { residentId: resident.id },
      });

      await tx.businessMembership.upsert({
        where: {
          businessId_userId_roleId: {
            businessId,
            userId: targetUserId,
            roleId: residentRole.id,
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
          roleId: residentRole.id,
          status: MembershipStatus.ACTIVE,
          approvedByUserId: ownerUserId,
          approvedAt: new Date(),
        },
      });

      let allocation = null;
      if (input.roomId && input.bedId) {
        allocation = await this.allocateBedInTx(tx, businessId, ownerUserId, {
          residentId: resident.id,
          roomId: input.roomId,
          bedId: input.bedId,
          monthlyRent: input.monthlyRent || data.agreedRent || '0.00',
          securityDeposit: input.securityDeposit || data.securityDeposit || '0.00',
          startDate: data.joiningDate || new Date().toISOString(),
          notes: 'Allocated on application approval',
        });
      }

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

      return { application: updatedApp, resident, allocation };
    });

    await this.notifications.create({
      userId: result.resident.userId,
      businessId,
      title: 'PG Application Approved',
      message: `Welcome! Your resident ID is ${result.resident.residentCode}. Your Resident Portal is now active.`,
      type: 'PG_APPLICATION_APPROVED',
      linkUrl: '/portal/pg',
    });

    await this.audit.log({
      businessId,
      actorUserId: ownerUserId,
      action: 'PG_APPLICATION_APPROVED',
      entityType: 'RegistrationApplication',
      entityId: app.id,
      metadata: {
        residentId: result.resident.id,
        residentCode: result.resident.residentCode,
        allocatedBedId: input.bedId ?? null,
      },
    });

    return result;
  }

  // =========================================================================
  // ROOM ALLOCATION (TRANSACTIONAL DOUBLE-ALLOCATION PREVENTION)
  // =========================================================================

  private async allocateBedInTx(
    tx: any,
    businessId: string,
    actorUserId: string,
    input: {
      residentId: string;
      roomId: string;
      bedId: string;
      monthlyRent: string;
      securityDeposit: string;
      startDate: string;
      notes?: string;
    },
  ) {
    const resident = await tx.pGResident.findFirst({
      where: { id: input.residentId, businessId, deletedAt: null },
    });
    if (!resident) throw new NotFoundException('Resident not found in this PG');

    const bed = await tx.pGBed.findFirst({
      where: { id: input.bedId, roomId: input.roomId, businessId, deletedAt: null },
    });
    if (!bed) throw new NotFoundException('Bed not found in the specified room');

    // Lock check: prevent double allocation of bed or resident
    const [existingBedAlloc, existingResidentAlloc] = await Promise.all([
      tx.pGRoomAllocation.findFirst({
        where: { bedId: bed.id, isActive: true },
      }),
      tx.pGRoomAllocation.findFirst({
        where: { residentId: resident.id, isActive: true },
      }),
    ]);

    if (existingBedAlloc || bed.status === PGBedStatus.OCCUPIED) {
      throw new ConflictException(`Bed ${bed.bedCode} is already occupied`);
    }
    if (existingResidentAlloc) {
      throw new ConflictException('Resident already has an active bed allocation. Vacate existing bed first.');
    }

    const updatedBed = await tx.pGBed.updateMany({
      where: { id: bed.id, status: { in: [PGBedStatus.AVAILABLE, PGBedStatus.RESERVED] } },
      data: { status: PGBedStatus.OCCUPIED },
    });
    if (updatedBed.count === 0) {
      throw new ConflictException('Bed could not be allocated due to concurrent update.');
    }

    return tx.pGRoomAllocation.create({
      data: {
        businessId,
        residentId: resident.id,
        roomId: input.roomId,
        bedId: bed.id,
        monthlyRent: input.monthlyRent,
        securityDeposit: input.securityDeposit,
        startDate: new Date(input.startDate),
        isActive: true,
        status: PGAllocationStatus.ACTIVE,
        allocatedByUserId: actorUserId,
        notes: input.notes,
      },
    });
  }

  async allocateRoomBed(
    businessId: string,
    actorUserId: string,
    input: {
      residentId: string;
      roomId: string;
      bedId: string;
      monthlyRent: string;
      securityDeposit: string;
      startDate: string;
      notes?: string;
    },
  ) {
    const alloc = await this.prisma.$transaction((tx) =>
      this.allocateBedInTx(tx, businessId, actorUserId, input),
    );
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_ROOM_BED_ALLOCATED',
      entityType: 'PGRoomAllocation',
      entityId: alloc.id,
      metadata: { residentId: input.residentId, roomId: input.roomId, bedId: input.bedId },
    });
    return alloc;
  }

  async vacateAllocation(businessId: string, allocationId: string, actorUserId: string) {
    const alloc = await this.prisma.pGRoomAllocation.findFirst({
      where: { id: allocationId, businessId, isActive: true },
    });
    if (!alloc) throw new NotFoundException('Active allocation not found');

    const updated = await this.prisma.$transaction(async (tx) => {
      const closed = await tx.pGRoomAllocation.update({
        where: { id: alloc.id },
        data: {
          isActive: false,
          status: PGAllocationStatus.VACATED,
          endDate: new Date(),
          vacatedByUserId: actorUserId,
        },
      });
      await tx.pGBed.update({
        where: { id: alloc.bedId },
        data: { status: PGBedStatus.AVAILABLE },
      });
      return closed;
    });

    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_BED_VACATED',
      entityType: 'PGRoomAllocation',
      entityId: alloc.id,
    });
    return updated;
  }

  async listAllocations(businessId: string, activeOnly = false) {
    const items = await this.prisma.pGRoomAllocation.findMany({
      where: { businessId, ...(activeOnly ? { isActive: true } : {}) },
      include: {
        resident: { select: { id: true, fullName: true, residentCode: true, mobileNumber: true } },
        room: { select: { id: true, roomNumber: true, floor: { select: { name: true } } } },
        bed: { select: { id: true, bedCode: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  // =========================================================================
  // RESIDENTS DIRECTORY
  // =========================================================================

  async listResidents(
    businessId: string,
    query: { search?: string; status?: string; page?: number; limit?: number },
    includeDocuments: boolean,
  ) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit);
    const where: any = {
      businessId,
      deletedAt: null,
      ...(query.status ? { status: query.status } : {}),
      ...(query.search
        ? {
            OR: [
              { fullName: { contains: query.search, mode: 'insensitive' } },
              { residentCode: { contains: query.search, mode: 'insensitive' } },
              { mobileNumber: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.pGResident.findMany({
        where,
        include: {
          allocations: {
            where: { isActive: true },
            include: {
              room: { select: { id: true, roomNumber: true, floor: { select: { name: true } } } },
              bed: { select: { id: true, bedCode: true } },
            },
          },
          ...(includeDocuments
            ? {
                documents: {
                  where: { deletedAt: null },
                  select: { id: true, documentType: true, originalFileName: true, verificationStatus: true },
                },
              }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.pGResident.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // =========================================================================
  // ATTENDANCE & LEAVE REQUESTS
  // =========================================================================

  async listAttendance(businessId: string, date?: string) {
    const items = await this.prisma.pGAttendance.findMany({
      where: {
        businessId,
        ...(date ? { attendanceDate: new Date(date) } : {}),
      },
      include: {
        resident: { select: { id: true, fullName: true, residentCode: true } },
      },
      orderBy: { attendanceDate: 'desc' },
      take: 200,
    });
    return { items };
  }

  async markAttendance(
    businessId: string,
    actorUserId: string,
    input: { residentId: string; attendanceDate: string; status: PGAttendanceStatus; remarks?: string },
  ) {
    const resident = await this.prisma.pGResident.findFirst({
      where: { id: input.residentId, businessId, deletedAt: null },
    });
    if (!resident) throw new NotFoundException('Resident not found');

    const dateObj = new Date(input.attendanceDate.slice(0, 10));
    return this.prisma.pGAttendance.upsert({
      where: { residentId_attendanceDate: { residentId: resident.id, attendanceDate: dateObj } },
      update: { status: input.status, remarks: input.remarks, markedByUserId: actorUserId },
      create: {
        businessId,
        residentId: resident.id,
        attendanceDate: dateObj,
        status: input.status,
        remarks: input.remarks,
        markedByUserId: actorUserId,
      },
    });
  }

  async listLeaveRequests(businessId: string, status?: LeaveRequestStatus) {
    const items = await this.prisma.pGLeaveRequest.findMany({
      where: { businessId, ...(status ? { status } : {}) },
      include: {
        resident: { select: { id: true, fullName: true, residentCode: true, mobileNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async reviewLeaveRequest(
    businessId: string,
    leaveId: string,
    actorUserId: string,
    input: { status: 'APPROVED' | 'REJECTED'; reviewNotes?: string },
  ) {
    const leave = await this.prisma.pGLeaveRequest.findFirst({
      where: { id: leaveId, businessId },
      include: { resident: true },
    });
    if (!leave) throw new NotFoundException('Leave request not found');

    const updated = await this.prisma.pGLeaveRequest.update({
      where: { id: leaveId },
      data: {
        status: input.status,
        reviewNotes: input.reviewNotes,
        reviewedByUserId: actorUserId,
        reviewedAt: new Date(),
      },
    });

    await this.notifications.create({
      userId: leave.resident.userId,
      businessId,
      title: `Leave Request ${input.status}`,
      message: input.reviewNotes || `Your leave request was ${input.status.toLowerCase()}.`,
      type: 'PG_LEAVE_REVIEWED',
    });

    return updated;
  }

  // =========================================================================
  // RENT INVOICES & IMMUTABLE PAYMENTS (DECIMAL-SAFE)
  // =========================================================================

  async listInvoices(businessId: string, query: { status?: PGInvoiceStatus; page?: number; limit?: number }) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit);
    const where: any = { businessId, ...(query.status ? { status: query.status } : {}) };
    const [items, total] = await Promise.all([
      this.prisma.pGInvoice.findMany({
        where,
        include: {
          resident: { select: { id: true, fullName: true, residentCode: true } },
          payments: { orderBy: { paidAt: 'desc' } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.pGInvoice.count({ where }),
    ]);
    return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async createInvoice(
    businessId: string,
    actorUserId: string,
    input: {
      residentId: string;
      billingMonth: string;
      dueDate: string;
      rentAmount: string;
      utilityAmount: string;
      otherCharges: string;
      discountAmount: string;
      notes?: string;
    },
  ) {
    const resident = await this.prisma.pGResident.findFirst({
      where: { id: input.residentId, businessId, deletedAt: null },
    });
    if (!resident) throw new NotFoundException('Resident not found');

    const gross = addDecimals(input.rentAmount, input.utilityAmount, input.otherCharges);
    const totalAmount = subtractDecimals(gross, input.discountAmount);
    if (decimalToMinorUnits(totalAmount) < 0) {
      throw new BadRequestException('Discount cannot exceed total charges.');
    }

    const invoiceNumber = `INV-${input.billingMonth.replace('-', '')}-${Date.now().toString(36).toUpperCase()}`;
    const invoice = await this.prisma.pGInvoice.create({
      data: {
        businessId,
        residentId: resident.id,
        invoiceNumber,
        billingMonth: input.billingMonth,
        dueDate: new Date(input.dueDate),
        rentAmount: input.rentAmount,
        utilityAmount: input.utilityAmount,
        otherCharges: input.otherCharges,
        discountAmount: input.discountAmount,
        totalAmount,
        paidAmount: '0.00',
        status: decimalToMinorUnits(totalAmount) === 0 ? PGInvoiceStatus.PAID : PGInvoiceStatus.PENDING,
        notes: input.notes,
        createdByUserId: actorUserId,
      },
    });

    await this.notifications.create({
      userId: resident.userId,
      businessId,
      title: `Rent Invoice ${invoice.invoiceNumber}`,
      message: `Invoice for ${input.billingMonth} of ₹${totalAmount} generated.`,
      type: 'PG_INVOICE_CREATED',
    });

    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_INVOICE_CREATED',
      entityType: 'PGInvoice',
      entityId: invoice.id,
      metadata: { totalAmount },
    });

    return invoice;
  }

  async listPayments(businessId: string, query: { page?: number; limit?: number }) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit);
    const [items, total] = await Promise.all([
      this.prisma.pGPayment.findMany({
        where: { businessId },
        include: {
          resident: { select: { id: true, fullName: true, residentCode: true } },
          invoice: { select: { id: true, invoiceNumber: true, billingMonth: true } },
        },
        orderBy: { paidAt: 'desc' },
        skip,
        take: limit,
      }),
      this.prisma.pGPayment.count({ where: { businessId } }),
    ]);
    return { items, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  async recordPayment(
    businessId: string,
    actorUserId: string,
    input: {
      invoiceId: string;
      amount: string;
      method: PaymentMethod;
      referenceNumber: string;
      idempotencyKey: string;
      paidAt?: string;
      notes?: string;
    },
  ) {
    // Idempotency guard to prevent duplicate payment processing
    const duplicate = await this.prisma.pGPayment.findUnique({
      where: { idempotencyKey: input.idempotencyKey },
    });
    if (duplicate) {
      throw new ConflictException('Duplicate payment submission blocked by idempotency key.');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const invoice = await tx.pGInvoice.findFirst({
        where: { id: input.invoiceId, businessId },
        include: { resident: true },
      });
      if (!invoice) throw new NotFoundException('Invoice not found');
      if (invoice.status === PGInvoiceStatus.VOID || invoice.status === PGInvoiceStatus.PAID) {
        throw new BadRequestException(`Cannot record payment against a ${invoice.status} invoice.`);
      }

      const amountMinor = decimalToMinorUnits(input.amount);
      const totalMinor = decimalToMinorUnits(invoice.totalAmount.toString());
      const paidMinor = decimalToMinorUnits(invoice.paidAmount.toString());
      const remainingMinor = totalMinor - paidMinor;

      if (amountMinor > remainingMinor) {
        throw new BadRequestException(
          `Payment exceeds remaining balance of ₹${minorUnitsToDecimalString(remainingMinor)}.`,
        );
      }

      const newPaidMinor = paidMinor + amountMinor;
      const newStatus = newPaidMinor >= totalMinor ? PGInvoiceStatus.PAID : PGInvoiceStatus.PARTIAL;
      const receiptNumber = `RCPT-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

      const payment = await tx.pGPayment.create({
        data: {
          businessId,
          residentId: invoice.residentId,
          invoiceId: invoice.id,
          receiptNumber,
          amount: input.amount,
          method: input.method,
          referenceNumber: input.referenceNumber,
          idempotencyKey: input.idempotencyKey,
          status: 'COMPLETED',
          notes: input.notes,
          recordedByUserId: actorUserId,
          paidAt: input.paidAt ? new Date(input.paidAt) : new Date(),
        },
      });

      const updatedInvoice = await tx.pGInvoice.update({
        where: { id: invoice.id },
        data: {
          paidAmount: minorUnitsToDecimalString(newPaidMinor),
          status: newStatus,
        },
      });

      return { payment, invoice: updatedInvoice, residentUserId: invoice.resident.userId };
    });

    await this.notifications.create({
      userId: result.residentUserId,
      businessId,
      title: `Payment Receipt ${result.payment.receiptNumber}`,
      message: `Payment of ₹${input.amount} recorded.`,
      type: 'PG_PAYMENT_RECORDED',
    });

    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_PAYMENT_RECORDED',
      entityType: 'PGPayment',
      entityId: result.payment.id,
      metadata: { amount: input.amount, invoiceId: input.invoiceId },
    });

    return { payment: result.payment, invoice: result.invoice };
  }

  async createPaymentCorrectionOrRefund(
    businessId: string,
    paymentId: string,
    actorUserId: string,
    input: { reason: string; type: 'REFUNDED' | 'CORRECTED' },
  ) {
    const original = await this.prisma.pGPayment.findFirst({
      where: { id: paymentId, businessId },
      include: { invoice: true },
    });
    if (!original) throw new NotFoundException('Payment record not found');
    if (original.status !== 'COMPLETED') {
      throw new BadRequestException('Only completed payments can have a refund/correction entry issued.');
    }

    const res = await this.prisma.$transaction(async (tx) => {
      // Completed transactions are never deleted or modified in amount; we record an explicit reversal/correction entry
      const reversal = await tx.pGPayment.create({
        data: {
          businessId,
          residentId: original.residentId,
          invoiceId: original.invoiceId,
          receiptNumber: `REV-${Date.now().toString(36).toUpperCase()}`,
          amount: `-${original.amount.toString()}`,
          method: original.method,
          referenceNumber: `REV-${original.receiptNumber}`,
          idempotencyKey: `rev-${original.id}-${Date.now()}`,
          status: input.type,
          isCorrectionOfId: original.id,
          notes: input.reason,
          recordedByUserId: actorUserId,
        },
      });

      const currentPaidMinor = decimalToMinorUnits(original.invoice.paidAmount.toString());
      const origMinor = decimalToMinorUnits(original.amount.toString());
      const nextPaidMinor = Math.max(0, currentPaidMinor - origMinor);
      const nextStatus =
        nextPaidMinor === 0 ? PGInvoiceStatus.PENDING : PGInvoiceStatus.PARTIAL;

      await tx.pGInvoice.update({
        where: { id: original.invoiceId },
        data: {
          paidAmount: minorUnitsToDecimalString(nextPaidMinor),
          status: nextStatus,
        },
      });

      return reversal;
    });

    await this.audit.log({
      businessId,
      actorUserId,
      action: `PG_PAYMENT_${input.type}`,
      entityType: 'PGPayment',
      entityId: res.id,
      metadata: { originalPaymentId: original.id, reason: input.reason },
    });

    return res;
  }

  // =========================================================================
  // COMPLAINTS, MAINTENANCE, VENDORS, EXPENSES, ANNOUNCEMENTS
  // =========================================================================

  async listComplaints(businessId: string, status?: ComplaintStatus) {
    const items = await this.prisma.pGComplaint.findMany({
      where: { businessId, ...(status ? { status } : {}) },
      include: { resident: { select: { id: true, fullName: true, residentCode: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async updateComplaint(
    businessId: string,
    complaintId: string,
    actorUserId: string,
    input: { status: ComplaintStatus; resolutionNotes?: string; assignedToUserId?: string },
  ) {
    const existing = await this.prisma.pGComplaint.findFirst({
      where: { id: complaintId, businessId },
    });
    if (!existing) throw new NotFoundException('Complaint not found');
    const updated = await this.prisma.pGComplaint.update({
      where: { id: complaintId },
      data: {
        status: input.status,
        resolutionNotes: input.resolutionNotes,
        assignedToUserId: input.assignedToUserId,
        resolvedAt: input.status === ComplaintStatus.RESOLVED ? new Date() : existing.resolvedAt,
      },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_COMPLAINT_UPDATED',
      entityType: 'PGComplaint',
      entityId: complaintId,
      metadata: { status: input.status },
    });
    return updated;
  }

  async listMaintenanceTasks(businessId: string) {
    const items = await this.prisma.pGMaintenanceTask.findMany({
      where: { businessId },
      include: {
        room: { select: { roomNumber: true } },
        floor: { select: { name: true } },
        vendor: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async createMaintenanceTask(
    businessId: string,
    actorUserId: string,
    input: {
      propertyId?: string;
      floorId?: string;
      roomId?: string;
      vendorId?: string;
      title: string;
      description: string;
      priority?: PriorityLevel;
      estimatedCost?: string;
      scheduledDate?: string;
    },
  ) {
    return this.prisma.pGMaintenanceTask.create({
      data: {
        businessId,
        propertyId: input.propertyId || null,
        floorId: input.floorId || null,
        roomId: input.roomId || null,
        vendorId: input.vendorId || null,
        title: input.title,
        description: input.description,
        priority: input.priority || PriorityLevel.MEDIUM,
        estimatedCost: input.estimatedCost || null,
        scheduledDate: input.scheduledDate ? new Date(input.scheduledDate) : null,
        createdByUserId: actorUserId,
      },
    });
  }

  async updateMaintenanceTask(
    businessId: string,
    taskId: string,
    input: { status: MaintenanceTaskStatus; actualCost?: string },
  ) {
    const existing = await this.prisma.pGMaintenanceTask.findFirst({
      where: { id: taskId, businessId },
    });
    if (!existing) throw new NotFoundException('Maintenance task not found');
    return this.prisma.pGMaintenanceTask.update({
      where: { id: taskId },
      data: {
        status: input.status,
        actualCost: input.actualCost,
        completedAt: input.status === MaintenanceTaskStatus.COMPLETED ? new Date() : existing.completedAt,
      },
    });
  }

  async listVendors(businessId: string) {
    const items = await this.prisma.pGVendor.findMany({
      where: { businessId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
    });
    return { items };
  }

  async createVendor(businessId: string, input: any) {
    return this.prisma.pGVendor.create({ data: { businessId, ...input } });
  }

  async listExpenses(businessId: string) {
    const items = await this.prisma.pGExpense.findMany({
      where: { businessId },
      include: { vendor: { select: { name: true } } },
      orderBy: { expenseDate: 'desc' },
    });
    return { items };
  }

  async createExpense(businessId: string, actorUserId: string, input: any) {
    return this.prisma.pGExpense.create({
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

  async listAnnouncements(businessId: string) {
    const items = await this.prisma.pGAnnouncement.findMany({
      where: { businessId },
      orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
    });
    return { items };
  }

  async createAnnouncement(
    businessId: string,
    actorUserId: string,
    input: { title: string; content: string; isRule?: boolean; isPinned?: boolean },
  ) {
    return this.prisma.pGAnnouncement.create({
      data: {
        businessId,
        title: input.title,
        content: input.content,
        isRule: Boolean(input.isRule),
        isPinned: Boolean(input.isPinned),
        publishedByUserId: actorUserId,
      },
    });
  }

  // =========================================================================
  // STAFF INVITATIONS, AUTHORIZATION & ACCESS REQUESTS
  // =========================================================================

  async listStaffAndInvitations(businessId: string) {
    const [memberships, invitations, accessRequests] = await Promise.all([
      this.prisma.businessMembership.findMany({
        where: { businessId, role: { code: RoleCode.PG_STAFF } },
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
      this.prisma.businessAccessRequest.findMany({
        where: { businessId },
        include: { user: { select: { id: true, fullName: true, email: true, mobileNumber: true } } },
        orderBy: { createdAt: 'desc' },
      }),
    ]);
    return { staff: memberships, invitations, accessRequests };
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
    const role = await this.prisma.role.findUniqueOrThrow({ where: { code: RoleCode.PG_STAFF } });
    const rawCode = `PG-${generateRandomToken(6).toUpperCase()}`;

    const invitation = await this.prisma.staffInvitation.create({
      data: {
        businessId,
        roleId: role.id,
        invitationCodeHash: hashWithPepper(rawCode, cfg.qrTokenPepper),
        codePreview: rawCode.slice(0, 6),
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
      action: 'PG_STAFF_INVITATION_CREATED',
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
      where: { id: membershipId, businessId, role: { code: RoleCode.PG_STAFF } },
    });
    if (!membership) throw new NotFoundException('Staff membership not found');

    const perms = await this.prisma.permission.findMany({
      where: { code: { in: input.permissions }, categoryCode: 'PG' },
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
      title: 'PG Staff Access Updated',
      message: `Your staff membership status is now ${updated.status}.`,
      type: 'STAFF_AUTHORIZED',
    });

    await this.audit.log({
      businessId,
      actorUserId: ownerUserId,
      action: 'PG_STAFF_PERMISSIONS_UPDATED',
      entityType: 'BusinessMembership',
      entityId: membership.id,
      metadata: { status: updated.status, permissions: perms.map((p) => p.code) },
    });

    return updated;
  }

  async getReportsAndAudit(businessId: string) {
    const [payments, expenses, auditLogs, floors] = await Promise.all([
      this.prisma.pGPayment.findMany({ where: { businessId, status: 'COMPLETED' } }),
      this.prisma.pGExpense.findMany({ where: { businessId } }),
      this.prisma.auditLog.findMany({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: { actorUser: { select: { fullName: true, email: true } } },
      }),
      this.prisma.pGFloor.findMany({
        where: { businessId },
        include: {
          rooms: {
            where: { deletedAt: null },
            include: { beds: { where: { deletedAt: null } } },
          },
        },
        orderBy: { floorNumber: 'asc' },
      }),
    ]);

    const totalRevenueMinor = payments.reduce((acc, p) => acc + decimalToMinorUnits(p.amount.toString()), 0);
    const totalExpensesMinor = expenses.reduce((acc, e) => acc + decimalToMinorUnits(e.amount.toString()), 0);

    const floorOccupancy = floors.map((f) => {
      const beds = f.rooms.flatMap((r) => r.beds);
      const occupied = beds.filter((b) => b.status === PGBedStatus.OCCUPIED).length;
      return {
        floorName: f.name,
        roomCount: f.rooms.length,
        totalBeds: beds.length,
        occupiedBeds: occupied,
        availableBeds: beds.filter((b) => b.status === PGBedStatus.AVAILABLE).length,
      };
    });

    return {
      financialSummary: {
        totalRevenue: minorUnitsToDecimalString(totalRevenueMinor),
        totalExpenses: minorUnitsToDecimalString(totalExpensesMinor),
        netOperatingBalance: minorUnitsToDecimalString(totalRevenueMinor - totalExpensesMinor),
      },
      floorOccupancy,
      auditLogs,
    };
  }
}

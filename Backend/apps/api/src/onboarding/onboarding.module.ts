import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { JwtModule, JwtService } from '@nestjs/jwt';
import {
  ApplicationStatus,
  BusinessCategoryCode,
  BusinessStatus,
  InvitationStatus,
  MembershipStatus,
  Prisma,
  RegistrationTokenScope,
  RoleCode,
} from '@prisma/client';
import { BUSINESS_CATEGORY_REGISTRY, slugify } from '@platform/shared';
import {
  messRegistrationApplicationSchema,
  ownerBusinessRegistrationSchema,
  pgRegistrationApplicationSchema,
  staffRegistrationSchema,
} from '@platform/validation';
import { AuditService } from '../audit/audit.service';
import { hashWithPepper } from '../common/crypto.util';
import {
  AuthenticatedUser,
  CurrentUser,
  Public,
  RateLimit,
} from '../common/decorators/auth.decorators';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { loadAppConfig } from '../config/env';
import { NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OnboardingService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
    private readonly notifications: NotificationsService,
  ) {}

  private get config() {
    return loadAppConfig();
  }

  getCategories() {
    return { categories: BUSINESS_CATEGORY_REGISTRY };
  }

  async listActiveBusinesses(categoryCode?: BusinessCategoryCode) {
    const businesses = await this.prisma.business.findMany({
      where: {
        status: BusinessStatus.ACTIVE,
        deletedAt: null,
        ...(categoryCode ? { categoryCode } : {}),
      },
      select: {
        id: true,
        categoryCode: true,
        name: true,
        slug: true,
        address: true,
        city: true,
        state: true,
        pinCode: true,
        contactPhone: true,
        contactEmail: true,
        description: true,
        physicalLocationRef: true,
      },
      orderBy: { createdAt: 'asc' },
    });
    return { items: businesses };
  }

  async getPublicBusinessDetails(businessId: string) {
    const business = await this.prisma.business.findFirst({
      where: { id: businessId, status: BusinessStatus.ACTIVE, deletedAt: null },
      select: {
        id: true,
        categoryCode: true,
        name: true,
        slug: true,
        address: true,
        city: true,
        state: true,
        pinCode: true,
        contactPhone: true,
        contactEmail: true,
        description: true,
        physicalLocationRef: true,
        rulesText: true,
      },
    });
    if (!business) {
      throw new NotFoundException('Active verified business not found');
    }

    if (business.categoryCode === BusinessCategoryCode.PG) {
      const properties = await this.prisma.pGProperty.findMany({
        where: { businessId: business.id, deletedAt: null },
        select: {
          id: true,
          name: true,
          address: true,
          facilitiesSummary: true,
          floors: {
            orderBy: { floorNumber: 'asc' },
            select: {
              id: true,
              name: true,
              floorNumber: true,
              isTerrace: true,
              rooms: {
                where: { deletedAt: null, status: 'ACTIVE' },
                orderBy: { roomNumber: 'asc' },
                select: {
                  id: true,
                  roomNumber: true,
                  roomType: true,
                  hasBalcony: true,
                  defaultMonthlyRent: true,
                  beds: {
                    where: { deletedAt: null, status: 'AVAILABLE' },
                    select: { id: true, bedCode: true, monthlyRent: true, status: true },
                  },
                },
              },
            },
          },
          facilities: {
            select: { id: true, name: true, facilityType: true, floorRange: true, description: true },
          },
        },
      });
      return { business, pgProperties: properties };
    }

    if (business.categoryCode === BusinessCategoryCode.MESS) {
      const mealPlans = await this.prisma.messMealPlan.findMany({
        where: { businessId: business.id, isActive: true, deletedAt: null },
        orderBy: { price: 'asc' },
      });
      return { business, mealPlans };
    }

    return { business };
  }

  async registerOwner(
    userId: string,
    input: {
      categoryCode: 'PG' | 'MESS';
      mode: 'CREATE_NEW' | 'REQUEST_ACCESS';
      businessId?: string;
      businessName?: string;
      businessAddress?: string;
      businessContactPhone?: string;
      businessContactEmail?: string;
      notes?: string;
    },
  ) {
    const ownerRoleCode =
      input.categoryCode === 'PG' ? RoleCode.PG_OWNER : RoleCode.MESS_OWNER;
    const ownerRole = await this.prisma.role.findUniqueOrThrow({
      where: { code: ownerRoleCode },
    });

    if (input.mode === 'REQUEST_ACCESS') {
      const business = await this.prisma.business.findFirst({
        where: {
          id: input.businessId,
          categoryCode: input.categoryCode,
          deletedAt: null,
        },
      });
      if (!business) {
        throw new NotFoundException('Target business not found');
      }

      const existingMembership = await this.prisma.businessMembership.findFirst({
        where: { businessId: business.id, userId, roleId: ownerRole.id },
      });
      if (existingMembership?.status === MembershipStatus.ACTIVE) {
        throw new BadRequestException('You already hold active owner access to this business.');
      }

      // IMPORTANT: Never grant owner access immediately on REQUEST_ACCESS!
      const accessRequest = await this.prisma.businessAccessRequest.create({
        data: {
          businessId: business.id,
          userId,
          requestedRoleCode: ownerRoleCode,
          notes: input.notes ?? null,
          status: 'PENDING',
        },
      });

      await this.notifications.notifyBusinessOwners(business.id, {
        title: 'Owner Access Request',
        message: 'A user requested authorized owner access to your business.',
        type: 'OWNER_ACCESS_REQUEST',
      });

      await this.audit.log({
        businessId: business.id,
        actorUserId: userId,
        action: 'OWNER_ACCESS_REQUEST_CREATED',
        entityType: 'BusinessAccessRequest',
        entityId: accessRequest.id,
      });

      return {
        mode: 'REQUEST_ACCESS',
        status: 'PENDING_OWNER_AUTHORIZATION',
        message: 'Access request submitted. An existing owner or platform administrator must authorize it.',
        accessRequest,
      };
    }

    // CREATE_NEW: Creates a new business owned by this verified user
    const baseSlug = slugify(input.businessName!);
    const uniqueSlug = `${baseSlug}-${Date.now().toString(36)}`;

    const created = await this.prisma.$transaction(async (tx) => {
      const business = await tx.business.create({
        data: {
          categoryCode: input.categoryCode,
          name: input.businessName!,
          slug: uniqueSlug,
          status: BusinessStatus.ACTIVE,
          address: input.businessAddress!,
          contactPhone: input.businessContactPhone!,
          contactEmail: input.businessContactEmail || null,
          createdByUserId: userId,
        },
      });

      const membership = await tx.businessMembership.create({
        data: {
          businessId: business.id,
          userId,
          roleId: ownerRole.id,
          status: MembershipStatus.ACTIVE,
          approvedByUserId: userId,
          approvedAt: new Date(),
        },
      });

      return { business, membership };
    });

    await this.audit.log({
      businessId: created.business.id,
      actorUserId: userId,
      action: 'NEW_BUSINESS_CREATED_BY_OWNER',
      entityType: 'Business',
      entityId: created.business.id,
      metadata: { categoryCode: created.business.categoryCode },
    });

    return {
      mode: 'CREATE_NEW',
      status: 'ACTIVE',
      business: created.business,
      membership: created.membership,
    };
  }

  async claimStaffInvitation(
    userId: string,
    input: {
      categoryCode: 'PG' | 'MESS';
      businessId: string;
      invitationCode: string;
    },
  ) {
    const codeHash = hashWithPepper(input.invitationCode.trim(), this.config.qrTokenPepper);
    const invitation = await this.prisma.staffInvitation.findUnique({
      where: { invitationCodeHash: codeHash },
      include: { business: true, role: true },
    });

    if (!invitation || invitation.businessId !== input.businessId) {
      throw new BadRequestException('Invalid invitation code for the selected business.');
    }
    if (invitation.business.categoryCode !== input.categoryCode) {
      throw new BadRequestException('Invitation does not match the selected business category.');
    }
    if (invitation.status !== InvitationStatus.PENDING) {
      throw new BadRequestException(`Invitation is ${invitation.status.toLowerCase()} and cannot be claimed.`);
    }
    if (invitation.expiresAt < new Date()) {
      await this.prisma.staffInvitation.update({
        where: { id: invitation.id },
        data: { status: InvitationStatus.EXPIRED },
      });
      throw new BadRequestException('Invitation code has expired.');
    }

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (invitation.targetEmail && invitation.targetEmail.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('This invitation was issued for a different email address.');
    }
    if (invitation.targetMobile && invitation.targetMobile !== user.mobileNumber) {
      throw new ForbiddenException('This invitation was issued for a different mobile number.');
    }

    // Staff membership ALWAYS stays PENDING until owner explicitly authorizes it!
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.staffInvitation.update({
        where: { id: invitation.id },
        data: {
          status: InvitationStatus.CLAIMED,
          claimedByUserId: userId,
          claimedAt: new Date(),
        },
      });

      const membership = await tx.businessMembership.upsert({
        where: {
          businessId_userId_roleId: {
            businessId: invitation.businessId,
            userId,
            roleId: invitation.roleId,
          },
        },
        update: {
          status: MembershipStatus.PENDING,
          staffTitle: invitation.staffTitle,
          invitedByUserId: invitation.createdByUserId,
        },
        create: {
          businessId: invitation.businessId,
          userId,
          roleId: invitation.roleId,
          status: MembershipStatus.PENDING,
          staffTitle: invitation.staffTitle,
          invitedByUserId: invitation.createdByUserId,
        },
      });

      return membership;
    });

    await this.notifications.notifyBusinessOwners(invitation.businessId, {
      title: 'Staff Invitation Claimed',
      message: `${user.fullName} claimed invitation (${invitation.staffTitle}) and awaits your authorization.`,
      type: 'STAFF_CLAIM_PENDING',
      linkUrl:
        invitation.business.categoryCode === 'PG'
          ? '/dashboard/pg/staff'
          : '/dashboard/mess/staff',
    });

    await this.audit.log({
      businessId: invitation.businessId,
      actorUserId: userId,
      action: 'STAFF_INVITATION_CLAIMED_PENDING_AUTHORIZATION',
      entityType: 'StaffInvitation',
      entityId: invitation.id,
      metadata: { membershipId: result.id },
    });

    return {
      membershipId: result.id,
      status: result.status,
      message: 'Staff invitation claimed. Access remains inactive until the business owner authorizes you.',
    };
  }

  private async resolveBusinessAndTokenForApplication(
    suppliedBusinessId: string,
    expectedCategory: BusinessCategoryCode,
    rawQrToken?: string,
  ) {
    if (rawQrToken) {
      const tokenHash = hashWithPepper(rawQrToken, this.config.qrTokenPepper);
      const token = await this.prisma.registrationToken.findUnique({
        where: { tokenHash },
        include: { business: true },
      });
      if (!token || token.isRevoked || (token.expiresAt && token.expiresAt < new Date())) {
        throw new BadRequestException('Invalid or expired QR registration token.');
      }
      const expectedScope =
        expectedCategory === BusinessCategoryCode.PG
          ? RegistrationTokenScope.PG_REGISTRATION
          : RegistrationTokenScope.MESS_REGISTRATION;
      if (token.scope !== expectedScope) {
        throw new BadRequestException('QR token scope mismatch.');
      }
      if (token.business.status !== BusinessStatus.ACTIVE) {
        throw new BadRequestException('Business is not active.');
      }
      // Security: Never trust frontend-supplied businessId over token-bound businessId!
      return { business: token.business, tokenId: token.id };
    }

    const business = await this.prisma.business.findFirst({
      where: {
        id: suppliedBusinessId,
        categoryCode: expectedCategory,
        status: BusinessStatus.ACTIVE,
        deletedAt: null,
      },
    });
    if (!business) {
      throw new NotFoundException('Active verified business not found.');
    }
    return { business, tokenId: null };
  }

  private async verifyApplicantMobile(
    userId: string | undefined,
    mobileNumber: string,
    mobileVerificationToken?: string,
  ) {
    if (userId) {
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (user?.mobileVerified) {
        return user.id;
      }
    }
    if (mobileVerificationToken) {
      try {
        const decoded = await this.jwtService.verifyAsync<{
          mobileNumber: string;
          scope: string;
        }>(mobileVerificationToken, { secret: this.config.jwtAccessSecret });
        if (decoded.scope === 'QR_REGISTRATION' && decoded.mobileNumber === mobileNumber) {
          return userId ?? null;
        }
      } catch {
        throw new BadRequestException('Mobile OTP verification token is invalid or expired.');
      }
    }
    throw new BadRequestException('Mobile number must be verified via OTP before submitting.');
  }

  async submitPgApplication(
    user: AuthenticatedUser | undefined,
    input: any,
    mobileVerificationToken?: string,
  ) {
    const applicantUserId = await this.verifyApplicantMobile(
      user?.userId,
      input.mobileNumber,
      mobileVerificationToken,
    );

    const { business, tokenId } = await this.resolveBusinessAndTokenForApplication(
      input.businessId,
      BusinessCategoryCode.PG,
      input.qrToken,
    );

    const { qrToken: _qt, documentIds, ...cleanData } = input;

    const app = await this.prisma.$transaction(async (tx) => {
      const created = await tx.registrationApplication.create({
        data: {
          businessId: business.id,
          categoryCode: BusinessCategoryCode.PG,
          applicantUserId,
          registrationTokenId: tokenId,
          status: ApplicationStatus.PENDING,
          applicationData: {
            ...cleanData,
            businessId: business.id,
          } as Prisma.InputJsonValue,
        },
      });

      if (Array.isArray(documentIds) && documentIds.length > 0 && applicantUserId) {
        await tx.documentMetadata.updateMany({
          where: {
            id: { in: documentIds },
            businessId: business.id,
            ownerUserId: applicantUserId,
          },
          data: { applicationId: created.id },
        });
      }

      if (tokenId) {
        await tx.registrationToken.update({
          where: { id: tokenId },
          data: { registrationCount: { increment: 1 } },
        });
      }

      return created;
    });

    await this.notifications.notifyBusinessOwners(business.id, {
      title: 'New PG Resident Application',
      message: `${input.fullName} submitted a PG registration application.`,
      type: 'PG_APPLICATION_PENDING',
      linkUrl: '/dashboard/pg/registrations',
    });

    await this.audit.log({
      businessId: business.id,
      actorUserId: applicantUserId,
      action: 'PG_REGISTRATION_SUBMITTED',
      entityType: 'RegistrationApplication',
      entityId: app.id,
      metadata: { viaQr: Boolean(tokenId) },
    });

    return {
      applicationId: app.id,
      businessId: business.id,
      status: app.status,
      message: 'Application submitted and is PENDING owner review. Room allocation requires owner authorization.',
    };
  }

  async submitMessApplication(
    user: AuthenticatedUser | undefined,
    input: any,
    mobileVerificationToken?: string,
  ) {
    const applicantUserId = await this.verifyApplicantMobile(
      user?.userId,
      input.mobileNumber,
      mobileVerificationToken,
    );

    const { business, tokenId } = await this.resolveBusinessAndTokenForApplication(
      input.businessId,
      BusinessCategoryCode.MESS,
      input.qrToken,
    );

    const mealPlan = await this.prisma.messMealPlan.findFirst({
      where: {
        id: input.mealPlanId,
        businessId: business.id,
        isActive: true,
        deletedAt: null,
      },
    });
    if (!mealPlan) {
      throw new BadRequestException('Selected meal plan is unavailable for this Mess.');
    }

    const { qrToken: _qt, ...cleanData } = input;

    const app = await this.prisma.$transaction(async (tx) => {
      const created = await tx.registrationApplication.create({
        data: {
          businessId: business.id,
          categoryCode: BusinessCategoryCode.MESS,
          applicantUserId,
          registrationTokenId: tokenId,
          status: ApplicationStatus.PENDING,
          applicationData: {
            ...cleanData,
            businessId: business.id,
            mealPlanName: mealPlan.name,
            mealPlanPrice: mealPlan.price.toString(),
          } as Prisma.InputJsonValue,
        },
      });

      if (tokenId) {
        await tx.registrationToken.update({
          where: { id: tokenId },
          data: { registrationCount: { increment: 1 } },
        });
      }

      return created;
    });

    await this.notifications.notifyBusinessOwners(business.id, {
      title: 'New Mess Customer Application',
      message: `${input.fullName} applied for meal plan "${mealPlan.name}".`,
      type: 'MESS_APPLICATION_PENDING',
      linkUrl: '/dashboard/mess/registrations',
    });

    await this.audit.log({
      businessId: business.id,
      actorUserId: applicantUserId,
      action: 'MESS_REGISTRATION_SUBMITTED',
      entityType: 'RegistrationApplication',
      entityId: app.id,
      metadata: { mealPlanId: mealPlan.id, viaQr: Boolean(tokenId) },
    });

    return {
      applicationId: app.id,
      businessId: business.id,
      status: app.status,
      paymentIntegrationStatus:
        this.config.paymentProvider === 'unconfigured'
          ? 'UNCONFIGURED_OWNER_VERIFIED'
          : this.config.paymentProvider,
      message: 'Mess registration submitted as PENDING. Owner approval and payment conditions must be satisfied before activation.',
    };
  }

  async listMyApplications(userId: string) {
    const items = await this.prisma.registrationApplication.findMany({
      where: { applicantUserId: userId },
      include: {
        business: { select: { id: true, name: true, categoryCode: true, address: true } },
      },
      orderBy: { submittedAt: 'desc' },
    });
    return { items };
  }

  async resubmitCorrection(userId: string, applicationId: string, updatedData: Record<string, unknown>) {
    const app = await this.prisma.registrationApplication.findFirst({
      where: { id: applicationId, applicantUserId: userId },
    });
    if (!app) {
      throw new NotFoundException('Application not found');
    }
    if (app.status !== ApplicationStatus.CORRECTION_REQUESTED) {
      throw new BadRequestException('Only applications with CORRECTION_REQUESTED status can be resubmitted.');
    }

    const merged = {
      ...(app.applicationData as Record<string, unknown>),
      ...updatedData,
      businessId: app.businessId,
    };

    const updated = await this.prisma.registrationApplication.update({
      where: { id: app.id },
      data: {
        applicationData: merged as Prisma.InputJsonValue,
        status: ApplicationStatus.PENDING,
        reviewNotes: null,
      },
    });

    await this.notifications.notifyBusinessOwners(app.businessId, {
      title: 'Application Resubmitted',
      message: 'An applicant updated and resubmitted their registration after correction request.',
      type: 'APPLICATION_RESUBMITTED',
    });

    return updated;
  }
}

@Controller('onboarding')
export class OnboardingController {
  constructor(private readonly onboarding: OnboardingService) {}

  @Public()
  @Get('categories')
  getCategories() {
    return this.onboarding.getCategories();
  }

  @Public()
  @Get('businesses')
  listBusinesses(@Query('category') category?: BusinessCategoryCode) {
    return this.onboarding.listActiveBusinesses(category);
  }

  @Public()
  @Get('businesses/:businessId/public')
  publicBusiness(@Param('businessId') businessId: string) {
    return this.onboarding.getPublicBusinessDetails(businessId);
  }

  @Post('owner/register')
  registerOwner(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(ownerBusinessRegistrationSchema)) body: any,
  ) {
    return this.onboarding.registerOwner(user.userId, body);
  }

  @Post('staff/claim')
  claimStaff(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(staffRegistrationSchema)) body: any,
  ) {
    return this.onboarding.claimStaffInvitation(user.userId, body);
  }

  @RateLimit(10, 60)
  @Post('pg/apply')
  applyPg(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(pgRegistrationApplicationSchema)) body: any,
  ) {
    return this.onboarding.submitPgApplication(user, body);
  }

  @Public()
  @RateLimit(10, 60)
  @Post('pg/apply-qr')
  applyPgQr(
    @Body() body: any,
  ) {
    const parsed = new ZodValidationPipe(pgRegistrationApplicationSchema).transform(body.application ?? body);
    return this.onboarding.submitPgApplication(undefined, parsed, body.mobileVerificationToken);
  }

  @RateLimit(10, 60)
  @Post('mess/apply')
  applyMess(
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(messRegistrationApplicationSchema)) body: any,
  ) {
    return this.onboarding.submitMessApplication(user, body);
  }

  @Public()
  @RateLimit(10, 60)
  @Post('mess/apply-qr')
  applyMessQr(@Body() body: any) {
    const parsed = new ZodValidationPipe(messRegistrationApplicationSchema).transform(body.application ?? body);
    return this.onboarding.submitMessApplication(undefined, parsed, body.mobileVerificationToken);
  }

  @Get('my-applications')
  myApplications(@CurrentUser() user: AuthenticatedUser) {
    return this.onboarding.listMyApplications(user.userId);
  }

  @Patch('my-applications/:id')
  resubmit(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() body: Record<string, unknown>,
  ) {
    return this.onboarding.resubmitCorrection(user.userId, id, body);
  }
}

@Module({
  imports: [JwtModule.register({})],
  controllers: [OnboardingController],
  providers: [OnboardingService],
  exports: [OnboardingService],
})
export class OnboardingModule {}

import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Injectable,
  Module,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { BusinessStatus, RegistrationTokenScope } from '@prisma/client';
import * as QRCode from 'qrcode';
import { createQrTokenSchema } from '@platform/validation';
import { AuditService } from '../audit/audit.service';
import { generateRandomToken, hashWithPepper } from '../common/crypto.util';
import {
  AuthenticatedUser,
  BusinessContext,
  CurrentBusiness,
  CurrentUser,
  Public,
  RateLimit,
  RequirePermissions,
} from '../common/decorators/auth.decorators';
import { BusinessAccessGuard } from '../common/guards/business-access.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { loadAppConfig } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class QrService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private get config() {
    return loadAppConfig();
  }

  private hashQrToken(rawToken: string): string {
    return hashWithPepper(rawToken, this.config.qrTokenPepper);
  }

  private buildRegistrationUrl(scope: RegistrationTokenScope, rawToken: string): string {
    const base = this.config.appOrigin.replace(/\/+$/, '');
    if (scope === RegistrationTokenScope.PG_REGISTRATION) {
      return `${base}/register/qr/${encodeURIComponent(rawToken)}`;
    }
    if (scope === RegistrationTokenScope.MESS_REGISTRATION) {
      return `${base}/register/qr/${encodeURIComponent(rawToken)}`;
    }
    return `${base}/attendance/qr/${encodeURIComponent(rawToken)}`;
  }

  async renderQrArtifacts(url: string) {
    const svg = await QRCode.toString(url, { type: 'svg', margin: 2, width: 280 });
    const pngDataUrl = await QRCode.toDataURL(url, { margin: 2, width: 320 });
    return { svg, pngDataUrl };
  }

  async listBusinessTokens(businessId: string) {
    const tokens = await this.prisma.registrationToken.findMany({
      where: { businessId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        scope: true,
        label: true,
        tokenPrefix: true,
        isRevoked: true,
        revokedAt: true,
        expiresAt: true,
        scanCount: true,
        registrationCount: true,
        createdAt: true,
      },
    });
    return { items: tokens };
  }

  async createToken(
    businessCtx: BusinessContext,
    actorUserId: string,
    input: { scope: RegistrationTokenScope; label: string; expiresInDays?: number },
  ) {
    if (
      businessCtx.categoryCode === 'PG' &&
      input.scope !== RegistrationTokenScope.PG_REGISTRATION &&
      input.scope !== RegistrationTokenScope.PG_ATTENDANCE
    ) {
      throw new BadRequestException('PG business can only issue PG-scoped tokens.');
    }
    if (
      businessCtx.categoryCode === 'MESS' &&
      input.scope !== RegistrationTokenScope.MESS_REGISTRATION &&
      input.scope !== RegistrationTokenScope.MESS_ATTENDANCE
    ) {
      throw new BadRequestException('Mess business can only issue Mess-scoped tokens.');
    }

    const rawToken = generateRandomToken(32);
    const expiresAt = input.expiresInDays
      ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
      : null;

    const record = await this.prisma.registrationToken.create({
      data: {
        businessId: businessCtx.businessId,
        scope: input.scope,
        label: input.label,
        tokenHash: this.hashQrToken(rawToken),
        tokenPrefix: rawToken.slice(0, 8),
        expiresAt,
        createdByUserId: actorUserId,
      },
    });

    const registrationUrl = this.buildRegistrationUrl(record.scope, rawToken);
    const artifacts = await this.renderQrArtifacts(registrationUrl);

    await this.audit.log({
      businessId: businessCtx.businessId,
      actorUserId,
      action: 'QR_TOKEN_CREATED',
      entityType: 'RegistrationToken',
      entityId: record.id,
      metadata: { scope: record.scope, label: record.label },
    });

    return {
      token: {
        id: record.id,
        scope: record.scope,
        label: record.label,
        tokenPrefix: record.tokenPrefix,
        expiresAt: record.expiresAt,
        createdAt: record.createdAt,
      },
      rawToken,
      registrationUrl,
      ...artifacts,
    };
  }

  async revokeToken(businessId: string, tokenId: string, actorUserId: string) {
    const token = await this.prisma.registrationToken.findFirst({
      where: { id: tokenId, businessId },
    });
    if (!token) {
      throw new NotFoundException('QR token not found');
    }
    const updated = await this.prisma.registrationToken.update({
      where: { id: tokenId },
      data: { isRevoked: true, revokedAt: new Date() },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'QR_TOKEN_REVOKED',
      entityType: 'RegistrationToken',
      entityId: tokenId,
    });
    return updated;
  }

  async regenerateToken(businessCtx: BusinessContext, tokenId: string, actorUserId: string) {
    const existing = await this.prisma.registrationToken.findFirst({
      where: { id: tokenId, businessId: businessCtx.businessId },
    });
    if (!existing) {
      throw new NotFoundException('QR token not found');
    }

    await this.prisma.registrationToken.update({
      where: { id: tokenId },
      data: { isRevoked: true, revokedAt: new Date() },
    });

    return this.createToken(businessCtx, actorUserId, {
      scope: existing.scope,
      label: existing.label,
      expiresInDays: existing.expiresAt
        ? Math.max(1, Math.ceil((existing.expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000)))
        : undefined,
    });
  }

  async resolvePublicQrToken(rawToken: string) {
    const tokenHash = this.hashQrToken(rawToken);
    const token = await this.prisma.registrationToken.findUnique({
      where: { tokenHash },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            slug: true,
            categoryCode: true,
            status: true,
            address: true,
            city: true,
            state: true,
            contactPhone: true,
            description: true,
            physicalLocationRef: true,
            rulesText: true,
          },
        },
      },
    });

    if (!token || token.isRevoked) {
      throw new NotFoundException('QR registration link is invalid or has been revoked.');
    }
    if (token.expiresAt && token.expiresAt < new Date()) {
      throw new BadRequestException('QR registration link has expired.');
    }
    if (token.business.status !== BusinessStatus.ACTIVE) {
      throw new BadRequestException('Associated business is not active.');
    }
    if (
      token.scope !== RegistrationTokenScope.PG_REGISTRATION &&
      token.scope !== RegistrationTokenScope.MESS_REGISTRATION
    ) {
      throw new BadRequestException('This QR token is scoped for attendance and cannot be used for registration.');
    }

    await this.prisma.registrationToken.update({
      where: { id: token.id },
      data: { scanCount: { increment: 1 } },
    });

    let pgStructure: unknown = undefined;
    let mealPlans: unknown = undefined;

    if (token.business.categoryCode === 'PG') {
      pgStructure = await this.prisma.pGProperty.findMany({
        where: { businessId: token.business.id, deletedAt: null },
        select: {
          id: true,
          name: true,
          address: true,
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
        },
      });
    } else if (token.business.categoryCode === 'MESS') {
      mealPlans = await this.prisma.messMealPlan.findMany({
        where: { businessId: token.business.id, isActive: true, deletedAt: null },
        orderBy: { price: 'asc' },
      });
    }

    return {
      tokenId: token.id,
      scope: token.scope,
      label: token.label,
      business: token.business,
      pgStructure,
      mealPlans,
    };
  }
}

@Controller()
export class QrController {
  constructor(private readonly qrService: QrService) {}

  @Public()
  @RateLimit(30, 60)
  @Get('qr/resolve/:rawToken')
  resolve(@Param('rawToken') rawToken: string) {
    return this.qrService.resolvePublicQrToken(rawToken);
  }

  @UseGuards(BusinessAccessGuard)
  @RequirePermissions('pg.qr.manage')
  @Get('businesses/:businessId/pg/qr')
  listPgQr(@Param('businessId') businessId: string) {
    return this.qrService.listBusinessTokens(businessId);
  }

  @UseGuards(BusinessAccessGuard)
  @RequirePermissions('pg.qr.manage')
  @Post('businesses/:businessId/pg/qr')
  createPgQr(
    @CurrentBusiness() businessCtx: BusinessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createQrTokenSchema)) body: any,
  ) {
    return this.qrService.createToken(businessCtx, user.userId, body);
  }

  @UseGuards(BusinessAccessGuard)
  @RequirePermissions('pg.qr.manage')
  @Post('businesses/:businessId/pg/qr/:tokenId/revoke')
  revokePgQr(
    @Param('businessId') businessId: string,
    @Param('tokenId') tokenId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.qrService.revokeToken(businessId, tokenId, user.userId);
  }

  @UseGuards(BusinessAccessGuard)
  @RequirePermissions('pg.qr.manage')
  @Post('businesses/:businessId/pg/qr/:tokenId/regenerate')
  regeneratePgQr(
    @CurrentBusiness() businessCtx: BusinessContext,
    @Param('tokenId') tokenId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.qrService.regenerateToken(businessCtx, tokenId, user.userId);
  }

  @UseGuards(BusinessAccessGuard)
  @RequirePermissions('mess.qr.manage')
  @Get('businesses/:businessId/mess/qr')
  listMessQr(@Param('businessId') businessId: string) {
    return this.qrService.listBusinessTokens(businessId);
  }

  @UseGuards(BusinessAccessGuard)
  @RequirePermissions('mess.qr.manage')
  @Post('businesses/:businessId/mess/qr')
  createMessQr(
    @CurrentBusiness() businessCtx: BusinessContext,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createQrTokenSchema)) body: any,
  ) {
    return this.qrService.createToken(businessCtx, user.userId, body);
  }

  @UseGuards(BusinessAccessGuard)
  @RequirePermissions('mess.qr.manage')
  @Post('businesses/:businessId/mess/qr/:tokenId/revoke')
  revokeMessQr(
    @Param('businessId') businessId: string,
    @Param('tokenId') tokenId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.qrService.revokeToken(businessId, tokenId, user.userId);
  }

  @UseGuards(BusinessAccessGuard)
  @RequirePermissions('mess.qr.manage')
  @Post('businesses/:businessId/mess/qr/:tokenId/regenerate')
  regenerateMessQr(
    @CurrentBusiness() businessCtx: BusinessContext,
    @Param('tokenId') tokenId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.qrService.regenerateToken(businessCtx, tokenId, user.userId);
  }
}

@Module({
  controllers: [QrController],
  providers: [QrService],
  exports: [QrService],
})
export class QrModule {}

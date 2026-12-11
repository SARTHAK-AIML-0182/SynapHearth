import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { OTPPurpose, UserStatus } from '@prisma/client';
import * as crypto from 'crypto';
import { AuditService } from '../audit/audit.service';
import {
  generateNumericOtp,
  generateRandomToken,
  hashPassword,
  hashWithPepper,
  verifyPassword,
} from '../common/crypto.util';
import { loadAppConfig } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
  ) {}

  private get config() {
    return loadAppConfig();
  }

  private hashOtp(code: string): string {
    return hashWithPepper(code, this.config.qrTokenPepper);
  }

  private hashRefreshToken(token: string): string {
    return hashWithPepper(token, this.config.jwtRefreshSecret);
  }

  private async issueOtpChallenge(
    mobileNumber: string,
    purpose: OTPPurpose,
    userId?: string | null,
  ) {
    const cfg = this.config;
    if (cfg.isProduction && cfg.otpProvider === 'unconfigured') {
      throw new BadRequestException(
        'SMS OTP provider is not configured for production. Configure OTP_PROVIDER credentials.',
      );
    }

    const rawOtp = generateNumericOtp(6);
    const expiresAt = new Date(Date.now() + cfg.otpExpirySeconds * 1000);

    const challenge = await this.prisma.oTPChallenge.create({
      data: {
        userId: userId ?? null,
        mobileNumber,
        purpose,
        codeHash: this.hashOtp(rawOtp),
        maxAttempts: cfg.otpMaxAttempts,
        expiresAt,
      },
    });

    const isDevMock = !cfg.isProduction && cfg.otpProvider === 'dev_mock';
    return {
      challengeId: challenge.id,
      expiresAt: challenge.expiresAt.toISOString(),
      otpMode: isDevMock ? 'DEV_MOCK_NOT_REAL_SMS' : 'SMS_PROVIDER',
      ...(isDevMock ? { devOtpPreview: rawOtp } : {}),
    };
  }

  private async createSessionAndTokens(
    user: { id: string; email: string; mobileNumber: string },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const cfg = this.config;
    const rawRefreshToken = generateRandomToken(48);
    const expiresAt = new Date(Date.now() + cfg.jwtRefreshTtlDays * 24 * 60 * 60 * 1000);

    const session = await this.prisma.userSession.create({
      data: {
        userId: user.id,
        refreshTokenHash: this.hashRefreshToken(rawRefreshToken),
        ipAddress: meta.ipAddress ?? null,
        userAgent: meta.userAgent ?? null,
        expiresAt,
      },
    });

    const accessToken = await this.jwtService.signAsync(
      {
        sub: user.id,
        email: user.email,
        mobileNumber: user.mobileNumber,
        sid: session.id,
      },
      {
        secret: cfg.jwtAccessSecret,
        expiresIn: cfg.jwtAccessTtl as any,
      },
    );

    return {
      sessionId: session.id,
      accessToken,
      refreshToken: rawRefreshToken,
      refreshExpiresAt: expiresAt,
    };
  }

  async register(
    input: {
      fullName: string;
      mobileNumber: string;
      email: string;
      address: string;
      dateOfBirth?: string;
      age?: number;
      gender?: 'MALE' | 'FEMALE' | 'OTHER' | 'PREFER_NOT_TO_SAY';
      password: string;
    },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const emailNormalized = input.email.toLowerCase();
    const existing = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: emailNormalized }, { mobileNumber: input.mobileNumber }],
        deletedAt: null,
      },
    });

    if (existing) {
      if (existing.status === UserStatus.PENDING_OTP && existing.mobileNumber === input.mobileNumber) {
        throw new ConflictException(
          'An unverified account already exists for this mobile number. Please verify OTP.',
        );
      }
      throw new ConflictException('Email or mobile number is already registered.');
    }

    const user = await this.prisma.user.create({
      data: {
        fullName: input.fullName,
        mobileNumber: input.mobileNumber,
        mobileVerified: false,
        email: emailNormalized,
        passwordHash: hashPassword(input.password),
        address: input.address,
        dateOfBirth: input.dateOfBirth ? new Date(input.dateOfBirth) : null,
        age: input.age ?? null,
        gender: input.gender ?? null,
        status: UserStatus.PENDING_OTP,
      },
    });

    const otpResult = await this.issueOtpChallenge(
      user.mobileNumber,
      OTPPurpose.ACCOUNT_VERIFICATION,
      user.id,
    );

    await this.audit.log({
      actorUserId: user.id,
      action: 'USER_REGISTERED_PENDING_OTP',
      entityType: 'User',
      entityId: user.id,
      metadata: { mobileNumber: user.mobileNumber },
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      userId: user.id,
      status: user.status,
      mobileVerified: user.mobileVerified,
      message: 'Account created in PENDING_OTP state. Verify mobile OTP to activate.',
      otp: otpResult,
    };
  }

  async requestOtp(input: { mobileNumber: string; purpose: OTPPurpose }) {
    let userId: string | null = null;
    if (input.purpose === OTPPurpose.ACCOUNT_VERIFICATION || input.purpose === OTPPurpose.LOGIN) {
      const user = await this.prisma.user.findUnique({
        where: { mobileNumber: input.mobileNumber },
        select: { id: true, deletedAt: true },
      });
      if (!user || user.deletedAt) {
        throw new BadRequestException('No registered account found for this mobile number');
      }
      userId = user.id;
    }
    return this.issueOtpChallenge(input.mobileNumber, input.purpose, userId);
  }

  async verifyOtp(
    input: { mobileNumber: string; otpCode: string; purpose: OTPPurpose },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const challenge = await this.prisma.oTPChallenge.findFirst({
      where: {
        mobileNumber: input.mobileNumber,
        purpose: input.purpose,
        verifiedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!challenge) {
      throw new BadRequestException('No active OTP challenge found. Request a new OTP.');
    }
    if (challenge.expiresAt < new Date()) {
      throw new BadRequestException('OTP has expired. Request a new OTP.');
    }
    if (challenge.attempts >= challenge.maxAttempts) {
      throw new ForbiddenException('Maximum OTP verification attempts exceeded. Request a new OTP.');
    }

    const expectedHash = Buffer.from(challenge.codeHash, 'hex');
    const providedHash = Buffer.from(this.hashOtp(input.otpCode), 'hex');
    const isValid =
      expectedHash.length === providedHash.length &&
      crypto.timingSafeEqual(expectedHash, providedHash);

    if (!isValid) {
      await this.prisma.oTPChallenge.update({
        where: { id: challenge.id },
        data: { attempts: { increment: 1 } },
      });
      throw new BadRequestException('Invalid OTP code.');
    }

    await this.prisma.oTPChallenge.update({
      where: { id: challenge.id },
      data: { verifiedAt: new Date() },
    });

    if (input.purpose === OTPPurpose.QR_REGISTRATION) {
      const mobileVerificationToken = await this.jwtService.signAsync(
        { mobileNumber: input.mobileNumber, scope: 'QR_REGISTRATION' },
        { secret: this.config.jwtAccessSecret, expiresIn: '30m' },
      );
      return {
        verified: true,
        purpose: input.purpose,
        mobileVerificationToken,
      };
    }

    const user = await this.prisma.user.findUnique({
      where: { mobileNumber: input.mobileNumber },
    });
    if (!user) {
      throw new BadRequestException('Associated account not found.');
    }

    const updatedUser = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        mobileVerified: true,
        status: user.status === UserStatus.PENDING_OTP ? UserStatus.ACTIVE : user.status,
        lastLoginAt: new Date(),
      },
    });

    if (updatedUser.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is suspended.');
    }

    const tokens = await this.createSessionAndTokens(updatedUser, meta);

    await this.audit.log({
      actorUserId: updatedUser.id,
      action: 'USER_OTP_VERIFIED_AND_ACTIVATED',
      entityType: 'User',
      entityId: updatedUser.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const profile = await this.getUserProfile(updatedUser.id);
    return {
      verified: true,
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      refreshExpiresAt: tokens.refreshExpiresAt,
      user: profile,
    };
  }

  async login(
    input: { identifier: string; password: string },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const normalized = input.identifier.trim();
    const user = await this.prisma.user.findFirst({
      where: {
        OR: [{ email: normalized.toLowerCase() }, { mobileNumber: normalized }],
        deletedAt: null,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new ForbiddenException('Account temporarily locked due to repeated failed login attempts.');
    }

    const validPassword = verifyPassword(input.password, user.passwordHash);
    if (!validPassword) {
      const nextCount = user.failedLoginCount + 1;
      const shouldLock = nextCount >= 5;
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginCount: nextCount,
          lockedUntil: shouldLock ? new Date(Date.now() + 15 * 60 * 1000) : null,
        },
      });
      await this.audit.log({
        actorUserId: user.id,
        action: 'USER_LOGIN_FAILED',
        entityType: 'User',
        entityId: user.id,
        metadata: { failedLoginCount: nextCount, locked: shouldLock },
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (!user.mobileVerified || user.status === UserStatus.PENDING_OTP) {
      throw new ForbiddenException('Mobile OTP verification is required before logging in.');
    }
    if (user.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is suspended.');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        failedLoginCount: 0,
        lockedUntil: null,
        lastLoginAt: new Date(),
      },
    });

    const tokens = await this.createSessionAndTokens(user, meta);
    await this.audit.log({
      actorUserId: user.id,
      action: 'USER_LOGIN_SUCCESS',
      entityType: 'User',
      entityId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const profile = await this.getUserProfile(user.id);
    return {
      accessToken: tokens.accessToken,
      refreshToken: tokens.refreshToken,
      refreshExpiresAt: tokens.refreshExpiresAt,
      user: profile,
    };
  }

  async refreshSession(
    rawRefreshToken: string | undefined,
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    if (!rawRefreshToken) {
      throw new UnauthorizedException('Refresh token missing.');
    }

    const tokenHash = this.hashRefreshToken(rawRefreshToken);
    const existingSession = await this.prisma.userSession.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: { user: true },
    });

    if (!existingSession) {
      throw new UnauthorizedException('Invalid refresh token.');
    }

    // Refresh token reuse detection: revoke ALL active sessions for this user
    if (existingSession.revokedAt) {
      await this.prisma.userSession.updateMany({
        where: { userId: existingSession.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.log({
        actorUserId: existingSession.userId,
        action: 'REFRESH_TOKEN_REUSE_DETECTED',
        entityType: 'UserSession',
        entityId: existingSession.id,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      });
      throw new UnauthorizedException('Refresh token reuse detected; all sessions revoked.');
    }

    if (
      existingSession.expiresAt < new Date() ||
      existingSession.user.status !== UserStatus.ACTIVE ||
      existingSession.user.deletedAt
    ) {
      throw new UnauthorizedException('Session expired or user inactive.');
    }

    const nextTokens = await this.createSessionAndTokens(existingSession.user, meta);

    await this.prisma.userSession.update({
      where: { id: existingSession.id },
      data: {
        revokedAt: new Date(),
        replacedBySessionId: nextTokens.sessionId,
      },
    });
    await this.redis.set(`revoked_session:${existingSession.id}`, '1', 3600);

    return {
      accessToken: nextTokens.accessToken,
      refreshToken: nextTokens.refreshToken,
      refreshExpiresAt: nextTokens.refreshExpiresAt,
    };
  }

  async logout(sessionId: string, userId: string) {
    await this.prisma.userSession.updateMany({
      where: { id: sessionId, userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.redis.set(`revoked_session:${sessionId}`, '1', 3600);
    await this.audit.log({
      actorUserId: userId,
      action: 'USER_LOGOUT',
      entityType: 'UserSession',
      entityId: sessionId,
    });
    return { loggedOut: true };
  }

  async listSessions(userId: string) {
    return this.prisma.userSession.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    const session = await this.prisma.userSession.findFirst({
      where: { id: sessionId, userId },
    });
    if (!session) {
      throw new BadRequestException('Session not found');
    }
    await this.prisma.userSession.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
    await this.redis.set(`revoked_session:${sessionId}`, '1', 3600);
    return { revoked: true };
  }

  async getUserProfile(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        mobileNumber: true,
        mobileVerified: true,
        email: true,
        address: true,
        dateOfBirth: true,
        age: true,
        gender: true,
        status: true,
        memberships: {
          include: {
            business: { select: { id: true, name: true, slug: true, categoryCode: true, status: true } },
            role: {
              include: {
                rolePermissions: { include: { permission: true } },
              },
            },
            permissions: { include: { permission: true } },
          },
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    return {
      id: user.id,
      fullName: user.fullName,
      mobileNumber: user.mobileNumber,
      mobileVerified: user.mobileVerified,
      email: user.email,
      address: user.address,
      dateOfBirth: user.dateOfBirth ? user.dateOfBirth.toISOString() : null,
      age: user.age,
      gender: user.gender,
      status: user.status,
      memberships: user.memberships.map((m) => {
        const permSet = new Set<string>();
        for (const rp of m.role.rolePermissions) permSet.add(rp.permission.code);
        for (const mp of m.permissions) permSet.add(mp.permission.code);
        return {
          id: m.id,
          businessId: m.business.id,
          businessName: m.business.name,
          businessSlug: m.business.slug,
          categoryCode: m.business.categoryCode,
          businessStatus: m.business.status,
          roleCode: m.role.code,
          status: m.status,
          staffTitle: m.staffTitle,
          permissions: Array.from(permSet),
        };
      }),
    };
  }
}

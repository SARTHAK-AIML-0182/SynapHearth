import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY, AuthenticatedUser } from '../decorators/auth.decorators';
import { PrismaService } from '../../prisma/prisma.service';
import { RedisService } from '../../redis/redis.service';
import { loadAppConfig } from '../../config/env';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const authHeader: string | undefined = request.headers.authorization;
    const token =
      authHeader && authHeader.startsWith('Bearer ')
        ? authHeader.slice(7).trim()
        : request.cookies?.access_token;

    if (!token) {
      throw new UnauthorizedException('Authentication required');
    }

    const cfg = loadAppConfig();
    let payload: { sub: string; email: string; mobileNumber: string; sid: string };
    try {
      payload = await this.jwtService.verifyAsync(token, {
        secret: cfg.jwtAccessSecret,
      });
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }

    const revokedFlag = await this.redis.get(`revoked_session:${payload.sid}`);
    if (revokedFlag) {
      throw new UnauthorizedException('Session has been revoked');
    }

    const session = await this.prisma.userSession.findUnique({
      where: { id: payload.sid },
      include: { user: { select: { id: true, status: true, mobileVerified: true, deletedAt: true } } },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt < new Date() ||
      !session.user ||
      session.user.deletedAt ||
      session.user.status !== 'ACTIVE' ||
      !session.user.mobileVerified
    ) {
      throw new UnauthorizedException('Account or session is inactive');
    }

    const authUser: AuthenticatedUser = {
      userId: payload.sub,
      email: payload.email,
      mobileNumber: payload.mobileNumber,
      sessionId: payload.sid,
    };
    request.user = authUser;
    return true;
  }
}

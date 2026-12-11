import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { RoleCode } from '@prisma/client';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const REQUIRED_PERMISSIONS_KEY = 'requiredPermissions';
export const RequirePermissions = (...permissions: string[]) =>
  SetMetadata(REQUIRED_PERMISSIONS_KEY, permissions);

export const REQUIRED_ROLES_KEY = 'requiredRoles';
export const RequireRoles = (...roles: RoleCode[]) =>
  SetMetadata(REQUIRED_ROLES_KEY, roles);

export const RATE_LIMIT_KEY = 'rateLimit';
export interface RateLimitRule {
  max: number;
  windowSeconds: number;
}
export const RateLimit = (max: number, windowSeconds: number) =>
  SetMetadata(RATE_LIMIT_KEY, { max, windowSeconds } satisfies RateLimitRule);

export interface AuthenticatedUser {
  userId: string;
  email: string;
  mobileNumber: string;
  sessionId: string;
}

export interface BusinessContext {
  businessId: string;
  categoryCode: string;
  membershipId: string;
  roleCode: RoleCode;
  permissions: Set<string>;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const req = ctx.switchToHttp().getRequest();
    return req.user;
  },
);

export const CurrentBusiness = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): BusinessContext => {
    const req = ctx.switchToHttp().getRequest();
    return req.businessContext;
  },
);

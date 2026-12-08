import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { MembershipStatus, RoleCode } from '@prisma/client';
import {
  AuthenticatedUser,
  BusinessContext,
  REQUIRED_PERMISSIONS_KEY,
  REQUIRED_ROLES_KEY,
} from '../decorators/auth.decorators';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class BusinessAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user: AuthenticatedUser | undefined = request.user;
    if (!user) {
      throw new ForbiddenException('Authenticated user missing');
    }

    const businessId: string | undefined = request.params?.businessId;
    if (!businessId) {
      return true;
    }

    const business = await this.prisma.business.findFirst({
      where: { id: businessId, deletedAt: null },
      select: { id: true, categoryCode: true, status: true },
    });
    if (!business) {
      throw new NotFoundException('Business not found');
    }

    const memberships = await this.prisma.businessMembership.findMany({
      where: {
        businessId,
        userId: user.userId,
        status: MembershipStatus.ACTIVE,
      },
      include: {
        role: {
          include: {
            rolePermissions: { include: { permission: true } },
          },
        },
        permissions: {
          include: { permission: true },
        },
      },
    });

    if (memberships.length === 0) {
      throw new ForbiddenException('You do not have active access to this business');
    }

    // Prioritize highest-privilege active membership if multiple exist for same user in same business
    const priorityOrder: Record<RoleCode, number> = {
      PLATFORM_ADMIN: 100,
      PG_OWNER: 90,
      MESS_OWNER: 90,
      PG_STAFF: 50,
      MESS_STAFF: 50,
      PG_RESIDENT: 10,
      MESS_CUSTOMER: 10,
    };
    const sorted = [...memberships].sort(
      (a, b) => (priorityOrder[b.role.code] || 0) - (priorityOrder[a.role.code] || 0),
    );
    const activeMembership = sorted[0];

    const permissionSet = new Set<string>();
    for (const m of memberships) {
      for (const rp of m.role.rolePermissions) {
        permissionSet.add(rp.permission.code);
      }
      for (const mp of m.permissions) {
        permissionSet.add(mp.permission.code);
      }
    }

    const requiredRoles = this.reflector.getAllAndOverride<RoleCode[]>(REQUIRED_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (requiredRoles && requiredRoles.length > 0) {
      const hasRole = memberships.some((m) => requiredRoles.includes(m.role.code));
      if (!hasRole) {
        throw new ForbiddenException('Your role does not permit this operation');
      }
    }

    const requiredPermissions = this.reflector.getAllAndOverride<string[]>(
      REQUIRED_PERMISSIONS_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (requiredPermissions && requiredPermissions.length > 0) {
      const isOwnerOfMatchingCategory =
        (business.categoryCode === 'PG' && activeMembership.role.code === RoleCode.PG_OWNER) ||
        (business.categoryCode === 'MESS' && activeMembership.role.code === RoleCode.MESS_OWNER);

      if (!isOwnerOfMatchingCategory) {
        const missing = requiredPermissions.filter((perm) => !permissionSet.has(perm));
        if (missing.length > 0) {
          throw new ForbiddenException(`Missing required permission(s): ${missing.join(', ')}`);
        }
      }
    }

    const businessCtx: BusinessContext = {
      businessId: business.id,
      categoryCode: business.categoryCode,
      membershipId: activeMembership.id,
      roleCode: activeMembership.role.code,
      permissions: permissionSet,
    };
    request.businessContext = businessCtx;
    return true;
  }
}

import { Global, Injectable, Module, Controller, Get, Patch, Param, Query } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedUser, CurrentUser } from '../common/decorators/auth.decorators';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(input: {
    userId: string;
    businessId?: string | null;
    title: string;
    message: string;
    type: string;
    linkUrl?: string | null;
  }) {
    return this.prisma.notification.create({
      data: {
        userId: input.userId,
        businessId: input.businessId ?? null,
        title: input.title,
        message: input.message,
        type: input.type,
        linkUrl: input.linkUrl ?? null,
      },
    });
  }

  async notifyBusinessOwners(
    businessId: string,
    payload: { title: string; message: string; type: string; linkUrl?: string },
  ) {
    const owners = await this.prisma.businessMembership.findMany({
      where: {
        businessId,
        status: 'ACTIVE',
        role: { code: { in: ['PG_OWNER', 'MESS_OWNER'] } },
      },
      select: { userId: true },
    });
    if (owners.length === 0) return;
    await this.prisma.notification.createMany({
      data: owners.map((o) => ({
        userId: o.userId,
        businessId,
        title: payload.title,
        message: payload.message,
        type: payload.type,
        linkUrl: payload.linkUrl ?? null,
      })),
    });
  }

  async listForUser(userId: string, unreadOnly = false) {
    const items = await this.prisma.notification.findMany({
      where: {
        userId,
        ...(unreadOnly ? { isRead: false } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    const unreadCount = await this.prisma.notification.count({
      where: { userId, isRead: false },
    });
    return { items, unreadCount };
  }

  async markRead(userId: string, notificationId: string) {
    await this.prisma.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true, readAt: new Date() },
    });
    return { updated: true };
  }

  async markAllRead(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updated: true };
  }
}

@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser, @Query('unreadOnly') unreadOnly?: string) {
    return this.notifications.listForUser(user.userId, unreadOnly === 'true');
  }

  @Patch(':id/read')
  markRead(@CurrentUser() user: AuthenticatedUser, @Param('id') id: string) {
    return this.notifications.markRead(user.userId, id);
  }

  @Patch('read-all')
  markAllRead(@CurrentUser() user: AuthenticatedUser) {
    return this.notifications.markAllRead(user.userId);
  }
}

@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}

import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { MessFeedbackType, RoleCode } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
  RequireRoles,
} from '../common/decorators/auth.decorators';
import { BusinessAccessGuard } from '../common/guards/business-access.guard';
import { NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';

@UseGuards(BusinessAccessGuard)
@RequireRoles(RoleCode.MESS_CUSTOMER)
@Controller('businesses/:businessId/mess/portal')
export class MessCustomerPortalController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async getOwnCustomer(businessId: string, userId: string) {
    const customer = await this.prisma.messCustomer.findFirst({
      where: { businessId, userId, deletedAt: null },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            address: true,
            physicalLocationRef: true,
            contactPhone: true,
            contactEmail: true,
            rulesText: true,
          },
        },
      },
    });
    if (!customer) {
      throw new NotFoundException('Mess customer profile not found for your account.');
    }
    return customer;
  }

  @Get('overview')
  async overview(@Param('businessId') businessId: string, @CurrentUser() user: AuthenticatedUser) {
    const customer = await this.getOwnCustomer(businessId, user.userId);
    const [subscriptions, payments, attendance, menus, feedbacks] = await Promise.all([
      this.prisma.messSubscription.findMany({
        where: { businessId, customerId: customer.id },
        include: { mealPlan: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.messSubscriptionPayment.findMany({
        where: { businessId, customerId: customer.id },
        orderBy: { paidAt: 'desc' },
      }),
      this.prisma.messMealAttendance.findMany({
        where: { businessId, customerId: customer.id },
        orderBy: { attendanceDate: 'desc' },
        take: 60,
      }),
      this.prisma.messMenu.findMany({
        where: { businessId },
        include: { items: true },
        orderBy: [{ menuDate: 'desc' }, { mealType: 'asc' }],
        take: 28,
      }),
      this.prisma.messFeedback.findMany({
        where: { businessId, customerId: customer.id },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    return {
      customer,
      activeSubscription: subscriptions.find((s) => s.status === 'ACTIVE') ?? subscriptions[0] ?? null,
      subscriptions,
      payments,
      attendance,
      menus,
      feedbacks,
    };
  }

  @Post('feedback')
  async submitFeedback(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body()
    body: {
      type?: MessFeedbackType;
      rating?: number;
      subject: string;
      message: string;
    },
  ) {
    const customer = await this.getOwnCustomer(businessId, user.userId);
    const fb = await this.prisma.messFeedback.create({
      data: {
        businessId,
        customerId: customer.id,
        type: body.type || MessFeedbackType.FEEDBACK,
        rating: body.rating ?? null,
        subject: body.subject,
        message: body.message,
      },
    });
    await this.notifications.notifyBusinessOwners(businessId, {
      title: `New Mess ${fb.type}`,
      message: `${customer.fullName}: ${fb.subject}`,
      type: 'MESS_FEEDBACK',
    });
    return fb;
  }
}

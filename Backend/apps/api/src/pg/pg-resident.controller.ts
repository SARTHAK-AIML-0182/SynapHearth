import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { PriorityLevel, RoleCode } from '@prisma/client';
import {
  AuthenticatedUser,
  CurrentUser,
  RequireRoles,
} from '../common/decorators/auth.decorators';
import { BusinessAccessGuard } from '../common/guards/business-access.guard';
import { NotificationsService } from '../notifications/notifications.module';
import { PrismaService } from '../prisma/prisma.service';

@UseGuards(BusinessAccessGuard)
@RequireRoles(RoleCode.PG_RESIDENT)
@Controller('businesses/:businessId/pg/portal')
export class PgResidentPortalController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  private async getOwnResident(businessId: string, userId: string) {
    const resident = await this.prisma.pGResident.findFirst({
      where: { businessId, userId, deletedAt: null },
      include: {
        business: {
          select: {
            id: true,
            name: true,
            address: true,
            contactPhone: true,
            contactEmail: true,
            rulesText: true,
          },
        },
        allocations: {
          orderBy: { createdAt: 'desc' },
          include: {
            room: {
              select: {
                id: true,
                roomNumber: true,
                roomType: true,
                hasBalcony: true,
                floor: { select: { name: true, floorNumber: true } },
                property: { select: { name: true, address: true } },
              },
            },
            bed: { select: { id: true, bedCode: true, monthlyRent: true } },
          },
        },
      },
    });
    if (!resident) {
      throw new NotFoundException('Resident profile not found for your account in this PG.');
    }
    return resident;
  }

  @Get('overview')
  async overview(@Param('businessId') businessId: string, @CurrentUser() user: AuthenticatedUser) {
    const resident = await this.getOwnResident(businessId, user.userId);
    const activeAllocation = resident.allocations.find((a) => a.isActive) ?? null;

    const [invoices, payments, attendance, leaveRequests, complaints, announcements] =
      await Promise.all([
        this.prisma.pGInvoice.findMany({
          where: { businessId, residentId: resident.id },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.pGPayment.findMany({
          where: { businessId, residentId: resident.id },
          orderBy: { paidAt: 'desc' },
        }),
        this.prisma.pGAttendance.findMany({
          where: { businessId, residentId: resident.id },
          orderBy: { attendanceDate: 'desc' },
          take: 60,
        }),
        this.prisma.pGLeaveRequest.findMany({
          where: { businessId, residentId: resident.id },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.pGComplaint.findMany({
          where: { businessId, residentId: resident.id },
          orderBy: { createdAt: 'desc' },
        }),
        this.prisma.pGAnnouncement.findMany({
          where: { businessId },
          orderBy: [{ isPinned: 'desc' }, { createdAt: 'desc' }],
        }),
      ]);

    return {
      resident,
      activeAllocation,
      invoices,
      payments,
      attendance,
      leaveRequests,
      complaints,
      announcements,
    };
  }

  @Post('leave-requests')
  async submitLeave(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { startDate: string; endDate: string; reason: string; destination?: string },
  ) {
    const resident = await this.getOwnResident(businessId, user.userId);
    const leave = await this.prisma.pGLeaveRequest.create({
      data: {
        businessId,
        residentId: resident.id,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        reason: body.reason,
        destination: body.destination,
      },
    });
    await this.notifications.notifyBusinessOwners(businessId, {
      title: 'New Leave Request',
      message: `${resident.fullName} submitted a leave request.`,
      type: 'PG_LEAVE_REQUEST',
    });
    return leave;
  }

  @Post('complaints')
  async submitComplaint(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { title: string; category: string; description: string; priority?: PriorityLevel },
  ) {
    const resident = await this.getOwnResident(businessId, user.userId);
    const complaint = await this.prisma.pGComplaint.create({
      data: {
        businessId,
        residentId: resident.id,
        title: body.title,
        category: body.category,
        description: body.description,
        priority: body.priority || PriorityLevel.MEDIUM,
      },
    });
    await this.notifications.notifyBusinessOwners(businessId, {
      title: 'New Resident Complaint',
      message: `${resident.fullName} reported: ${body.title}`,
      type: 'PG_COMPLAINT',
    });
    return complaint;
  }
}

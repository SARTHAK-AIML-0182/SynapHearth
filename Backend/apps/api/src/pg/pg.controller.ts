import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  ApplicationStatus,
  ComplaintStatus,
  LeaveRequestStatus,
  MaintenanceTaskStatus,
  PGBedStatus,
  PGFacilityType,
  PGInvoiceStatus,
} from '@prisma/client';
import {
  allocateRoomBedSchema,
  applicationReviewActionSchema,
  createPgBedSchema,
  createPgFloorSchema,
  createPgInvoiceSchema,
  createPgPropertySchema,
  createPgRoomSchema,
  recordPgPaymentSchema,
  staffInviteCreateSchema,
  staffPermissionUpdateSchema,
} from '@platform/validation';
import {
  AuthenticatedUser,
  BusinessContext,
  CurrentBusiness,
  CurrentUser,
  RequirePermissions,
} from '../common/decorators/auth.decorators';
import { BusinessAccessGuard } from '../common/guards/business-access.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { PgOperationsService } from './pg-operations.service';
import { PgStructureService } from './pg-structure.service';

@UseGuards(BusinessAccessGuard)
@Controller('businesses/:businessId/pg')
export class PgController {
  constructor(
    private readonly structure: PgStructureService,
    private readonly ops: PgOperationsService,
  ) {}

  @RequirePermissions('pg.dashboard.view')
  @Get('dashboard')
  dashboard(@Param('businessId') businessId: string) {
    return this.structure.getDashboardStats(businessId);
  }

  @RequirePermissions('pg.dashboard.view')
  @Get('profile')
  profile(@Param('businessId') businessId: string) {
    return this.structure.getBusinessProfile(businessId);
  }

  @RequirePermissions('pg.business.manage')
  @Patch('profile')
  updateProfile(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.structure.updateBusinessProfile(businessId, user.userId, body);
  }

  @RequirePermissions('pg.rooms.view')
  @Get('properties')
  listProperties(@Param('businessId') businessId: string) {
    return this.structure.listProperties(businessId);
  }

  @RequirePermissions('pg.properties.manage')
  @Post('properties')
  createProperty(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPgPropertySchema)) body: any,
  ) {
    return this.structure.createProperty(businessId, user.userId, body);
  }

  @RequirePermissions('pg.properties.manage')
  @Patch('properties/:propertyId')
  updateProperty(
    @Param('businessId') businessId: string,
    @Param('propertyId') propertyId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.structure.updateProperty(businessId, propertyId, user.userId, body);
  }

  @RequirePermissions('pg.rooms.view')
  @Get('floors')
  listFloors(@Param('businessId') businessId: string, @Query('propertyId') propertyId?: string) {
    return this.structure.listFloors(businessId, propertyId);
  }

  @RequirePermissions('pg.floors.manage')
  @Post('floors')
  createFloor(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPgFloorSchema)) body: any,
  ) {
    return this.structure.createFloor(businessId, user.userId, body);
  }

  @RequirePermissions('pg.floors.manage')
  @Post('facilities')
  createFacility(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { propertyId: string; floorId?: string; name: string; facilityType: PGFacilityType; description?: string; floorRange?: string },
  ) {
    return this.structure.createFacility(businessId, user.userId, body);
  }

  @RequirePermissions('pg.rooms.view')
  @Get('rooms')
  listRooms(
    @Param('businessId') businessId: string,
    @Query('floorId') floorId?: string,
    @Query('search') search?: string,
    @Query('balconyOnly') balconyOnly?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.structure.listRooms(businessId, {
      floorId,
      search,
      balconyOnly: balconyOnly === 'true',
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @RequirePermissions('pg.rooms.manage')
  @Post('rooms')
  createRoom(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPgRoomSchema)) body: any,
  ) {
    return this.structure.createRoom(businessId, user.userId, body);
  }

  @RequirePermissions('pg.rooms.manage')
  @Patch('rooms/:roomId')
  updateRoom(
    @Param('businessId') businessId: string,
    @Param('roomId') roomId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.structure.updateRoom(businessId, roomId, user.userId, body);
  }

  @RequirePermissions('pg.rooms.view')
  @Get('beds')
  listBeds(
    @Param('businessId') businessId: string,
    @Query('roomId') roomId?: string,
    @Query('status') status?: PGBedStatus,
  ) {
    return this.structure.listBeds(businessId, { roomId, status });
  }

  @RequirePermissions('pg.beds.manage')
  @Post('beds')
  createBed(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPgBedSchema)) body: any,
  ) {
    return this.structure.createBed(businessId, user.userId, body);
  }

  @RequirePermissions('pg.beds.manage')
  @Patch('beds/:bedId')
  updateBed(
    @Param('businessId') businessId: string,
    @Param('bedId') bedId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.structure.updateBed(businessId, bedId, user.userId, body);
  }

  // Student Registrations
  @RequirePermissions('pg.registrations.view')
  @Get('registrations')
  listApplications(
    @Param('businessId') businessId: string,
    @Query('status') status?: ApplicationStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ops.listApplications(businessId, {
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @RequirePermissions('pg.registrations.review')
  @Post('registrations/:applicationId/review')
  reviewApplication(
    @Param('businessId') businessId: string,
    @Param('applicationId') applicationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(applicationReviewActionSchema)) body: any,
  ) {
    return this.ops.reviewApplication(businessId, applicationId, user.userId, body);
  }

  // Residents & Allocations
  @RequirePermissions('pg.residents.view')
  @Get('residents')
  listResidents(
    @Param('businessId') businessId: string,
    @CurrentBusiness() ctx: BusinessContext,
    @Query('search') search?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const canViewDocs =
      ctx.roleCode === 'PG_OWNER' || ctx.permissions.has('pg.residents.documents.view');
    return this.ops.listResidents(
      businessId,
      {
        search,
        status,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      },
      canViewDocs,
    );
  }

  @RequirePermissions('pg.rooms.view')
  @Get('allocations')
  listAllocations(
    @Param('businessId') businessId: string,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return this.ops.listAllocations(businessId, activeOnly === 'true');
  }

  @RequirePermissions('pg.allocations.manage')
  @Post('allocations')
  allocate(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(allocateRoomBedSchema)) body: any,
  ) {
    return this.ops.allocateRoomBed(businessId, user.userId, body);
  }

  @RequirePermissions('pg.allocations.manage')
  @Post('allocations/:allocationId/vacate')
  vacate(
    @Param('businessId') businessId: string,
    @Param('allocationId') allocationId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.ops.vacateAllocation(businessId, allocationId, user.userId);
  }

  // Attendance & Leave
  @RequirePermissions('pg.attendance.view')
  @Get('attendance')
  listAttendance(@Param('businessId') businessId: string, @Query('date') date?: string) {
    return this.ops.listAttendance(businessId, date);
  }

  @RequirePermissions('pg.attendance.manage')
  @Post('attendance')
  markAttendance(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.ops.markAttendance(businessId, user.userId, body);
  }

  @RequirePermissions('pg.leave.view')
  @Get('leave-requests')
  listLeaveRequests(@Param('businessId') businessId: string, @Query('status') status?: LeaveRequestStatus) {
    return this.ops.listLeaveRequests(businessId, status);
  }

  @RequirePermissions('pg.leave.manage')
  @Patch('leave-requests/:leaveId')
  reviewLeave(
    @Param('businessId') businessId: string,
    @Param('leaveId') leaveId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { status: 'APPROVED' | 'REJECTED'; reviewNotes?: string },
  ) {
    return this.ops.reviewLeaveRequest(businessId, leaveId, user.userId, body);
  }

  // Invoices & Payments
  @RequirePermissions('pg.invoices.view')
  @Get('invoices')
  listInvoices(
    @Param('businessId') businessId: string,
    @Query('status') status?: PGInvoiceStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ops.listInvoices(businessId, {
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @RequirePermissions('pg.invoices.manage')
  @Post('invoices')
  createInvoice(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createPgInvoiceSchema)) body: any,
  ) {
    return this.ops.createInvoice(businessId, user.userId, body);
  }

  @RequirePermissions('pg.payments.view')
  @Get('payments')
  listPayments(
    @Param('businessId') businessId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.ops.listPayments(businessId, {
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @RequirePermissions('pg.payments.manage')
  @Post('payments')
  recordPayment(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(recordPgPaymentSchema)) body: any,
  ) {
    return this.ops.recordPayment(businessId, user.userId, body);
  }

  @RequirePermissions('pg.payments.manage')
  @Post('payments/:paymentId/reversal')
  reversePayment(
    @Param('businessId') businessId: string,
    @Param('paymentId') paymentId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { reason: string; type: 'REFUNDED' | 'CORRECTED' },
  ) {
    return this.ops.createPaymentCorrectionOrRefund(businessId, paymentId, user.userId, body);
  }

  // Complaints & Maintenance
  @RequirePermissions('pg.complaints.view')
  @Get('complaints')
  listComplaints(@Param('businessId') businessId: string, @Query('status') status?: ComplaintStatus) {
    return this.ops.listComplaints(businessId, status);
  }

  @RequirePermissions('pg.complaints.manage')
  @Patch('complaints/:complaintId')
  updateComplaint(
    @Param('businessId') businessId: string,
    @Param('complaintId') complaintId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.ops.updateComplaint(businessId, complaintId, user.userId, body);
  }

  @RequirePermissions('pg.maintenance.view')
  @Get('maintenance')
  listMaintenance(@Param('businessId') businessId: string) {
    return this.ops.listMaintenanceTasks(businessId);
  }

  @RequirePermissions('pg.maintenance.manage')
  @Post('maintenance')
  createMaintenance(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.ops.createMaintenanceTask(businessId, user.userId, body);
  }

  @RequirePermissions('pg.maintenance.manage')
  @Patch('maintenance/:taskId')
  updateMaintenance(
    @Param('businessId') businessId: string,
    @Param('taskId') taskId: string,
    @Body() body: { status: MaintenanceTaskStatus; actualCost?: string },
  ) {
    return this.ops.updateMaintenanceTask(businessId, taskId, body);
  }

  // Vendors & Expenses
  @RequirePermissions('pg.vendors.manage')
  @Get('vendors')
  listVendors(@Param('businessId') businessId: string) {
    return this.ops.listVendors(businessId);
  }

  @RequirePermissions('pg.vendors.manage')
  @Post('vendors')
  createVendor(@Param('businessId') businessId: string, @Body() body: any) {
    return this.ops.createVendor(businessId, body);
  }

  @RequirePermissions('pg.expenses.view')
  @Get('expenses')
  listExpenses(@Param('businessId') businessId: string) {
    return this.ops.listExpenses(businessId);
  }

  @RequirePermissions('pg.expenses.manage')
  @Post('expenses')
  createExpense(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.ops.createExpense(businessId, user.userId, body);
  }

  // Announcements & Rules
  @RequirePermissions('pg.dashboard.view')
  @Get('announcements')
  listAnnouncements(@Param('businessId') businessId: string) {
    return this.ops.listAnnouncements(businessId);
  }

  @RequirePermissions('pg.settings.manage')
  @Post('announcements')
  createAnnouncement(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.ops.createAnnouncement(businessId, user.userId, body);
  }

  // Staff & Owner-Only Administration
  @RequirePermissions('pg.staff.manage')
  @Get('staff')
  listStaff(@Param('businessId') businessId: string) {
    return this.ops.listStaffAndInvitations(businessId);
  }

  @RequirePermissions('pg.staff.manage')
  @Post('staff/invitations')
  createInvite(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(staffInviteCreateSchema)) body: any,
  ) {
    return this.ops.createStaffInvitation(businessId, user.userId, body);
  }

  @RequirePermissions('pg.staff.manage')
  @Patch('staff/:membershipId')
  authorizeStaff(
    @Param('businessId') businessId: string,
    @Param('membershipId') membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(staffPermissionUpdateSchema)) body: any,
  ) {
    return this.ops.authorizeStaffMembership(businessId, membershipId, user.userId, body);
  }

  // Reports & Analytics
  @RequirePermissions('pg.reports.view')
  @Get('reports')
  reports(@Param('businessId') businessId: string) {
    return this.ops.getReportsAndAudit(businessId);
  }
}

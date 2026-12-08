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
  KitchenTaskStatus,
  MessFeedbackStatus,
  MessSubscriptionStatus,
} from '@prisma/client';
import {
  applicationReviewActionSchema,
  createMessMealPlanSchema,
  createMessSubscriptionSchema,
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
import { MessService } from './mess.service';

@UseGuards(BusinessAccessGuard)
@Controller('businesses/:businessId/mess')
export class MessController {
  constructor(private readonly mess: MessService) {}

  @RequirePermissions('mess.dashboard.view')
  @Get('dashboard')
  dashboard(@Param('businessId') businessId: string) {
    return this.mess.getDashboardStats(businessId);
  }

  @RequirePermissions('mess.dashboard.view')
  @Get('profile')
  profile(@Param('businessId') businessId: string) {
    return this.mess.getBusinessProfile(businessId);
  }

  @RequirePermissions('mess.business.manage')
  @Patch('profile')
  updateProfile(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.mess.updateBusinessProfile(businessId, user.userId, body);
  }

  @RequirePermissions('mess.registrations.view')
  @Get('registrations')
  listRegistrations(
    @Param('businessId') businessId: string,
    @Query('status') status?: ApplicationStatus,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.mess.listApplications(businessId, {
      status,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @RequirePermissions('mess.registrations.review')
  @Post('registrations/:applicationId/review')
  reviewRegistration(
    @Param('businessId') businessId: string,
    @Param('applicationId') applicationId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(applicationReviewActionSchema)) body: any,
  ) {
    return this.mess.reviewApplication(businessId, applicationId, user.userId, body);
  }

  @RequirePermissions('mess.customers.view')
  @Get('customers')
  listCustomers(
    @Param('businessId') businessId: string,
    @CurrentBusiness() ctx: BusinessContext,
    @Query('search') search?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    const includeSensitive =
      ctx.roleCode === 'MESS_OWNER' || ctx.permissions.has('mess.customers.manage');
    return this.mess.listCustomers(
      businessId,
      {
        search,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      },
      includeSensitive,
    );
  }

  @RequirePermissions('mess.dashboard.view')
  @Get('meal-plans')
  listMealPlans(@Param('businessId') businessId: string) {
    return this.mess.listMealPlans(businessId);
  }

  @RequirePermissions('mess.meal_plans.manage')
  @Post('meal-plans')
  createMealPlan(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createMessMealPlanSchema)) body: any,
  ) {
    return this.mess.createMealPlan(businessId, user.userId, body);
  }

  @RequirePermissions('mess.meal_plans.manage')
  @Patch('meal-plans/:planId')
  updateMealPlan(
    @Param('businessId') businessId: string,
    @Param('planId') planId: string,
    @Body() body: any,
  ) {
    return this.mess.updateMealPlan(businessId, planId, body);
  }

  @RequirePermissions('mess.subscriptions.view')
  @Get('subscriptions')
  listSubscriptions(
    @Param('businessId') businessId: string,
    @Query('status') status?: MessSubscriptionStatus,
  ) {
    return this.mess.listSubscriptions(businessId, status);
  }

  @RequirePermissions('mess.subscriptions.manage')
  @Post('subscriptions')
  createSubscription(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(createMessSubscriptionSchema)) body: any,
  ) {
    return this.mess.createSubscription(businessId, user.userId, body);
  }

  @RequirePermissions('mess.subscriptions.manage')
  @Post('subscriptions/:subscriptionId/payments')
  recordSubPayment(
    @Param('businessId') businessId: string,
    @Param('subscriptionId') subscriptionId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.mess.recordSubscriptionPayment(businessId, subscriptionId, user.userId, body);
  }

  @RequirePermissions('mess.subscriptions.manage')
  @Patch('subscriptions/:subscriptionId/status')
  updateSubStatus(
    @Param('businessId') businessId: string,
    @Param('subscriptionId') subscriptionId: string,
    @Body() body: { status: MessSubscriptionStatus },
  ) {
    return this.mess.updateSubscriptionStatus(businessId, subscriptionId, body.status);
  }

  @RequirePermissions('mess.menus.view')
  @Get('menus')
  listMenus(@Param('businessId') businessId: string, @Query('fromDate') fromDate?: string) {
    return this.mess.listMenus(businessId, fromDate);
  }

  @RequirePermissions('mess.menus.manage')
  @Post('menus')
  upsertMenu(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.mess.upsertMenu(businessId, user.userId, body);
  }

  @RequirePermissions('mess.attendance.view')
  @Get('attendance')
  listAttendance(@Param('businessId') businessId: string, @Query('date') date?: string) {
    return this.mess.listMealAttendance(businessId, date);
  }

  @RequirePermissions('mess.attendance.manage')
  @Post('attendance')
  markAttendance(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.mess.markMealAttendance(businessId, user.userId, body);
  }

  @RequirePermissions('mess.inventory.view')
  @Get('inventory')
  listInventory(@Param('businessId') businessId: string) {
    return this.mess.listInventory(businessId);
  }

  @RequirePermissions('mess.inventory.manage')
  @Post('inventory')
  createInventoryItem(@Param('businessId') businessId: string, @Body() body: any) {
    return this.mess.createInventoryItem(businessId, body);
  }

  @RequirePermissions('mess.inventory.view')
  @Get('stock-transactions')
  listStockTx(@Param('businessId') businessId: string) {
    return this.mess.listStockTransactions(businessId);
  }

  @RequirePermissions('mess.stock.manage')
  @Post('stock-transactions')
  recordStockTx(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.mess.recordStockTransaction(businessId, user.userId, body);
  }

  @RequirePermissions('mess.vendors.manage')
  @Get('vendors')
  listVendors(@Param('businessId') businessId: string) {
    return this.mess.listVendors(businessId);
  }

  @RequirePermissions('mess.vendors.manage')
  @Post('vendors')
  createVendor(@Param('businessId') businessId: string, @Body() body: any) {
    return this.mess.createVendor(businessId, body);
  }

  @RequirePermissions('mess.purchases.manage')
  @Get('purchases')
  listPurchases(@Param('businessId') businessId: string) {
    return this.mess.listPurchases(businessId);
  }

  @RequirePermissions('mess.purchases.manage')
  @Post('purchases')
  createPurchase(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.mess.createPurchase(businessId, user.userId, body);
  }

  @RequirePermissions('mess.kitchen.manage')
  @Get('kitchen')
  listKitchen(@Param('businessId') businessId: string) {
    return this.mess.listKitchenTasks(businessId);
  }

  @RequirePermissions('mess.kitchen.manage')
  @Post('kitchen')
  createKitchen(@Param('businessId') businessId: string, @Body() body: any) {
    return this.mess.createKitchenTask(businessId, body);
  }

  @RequirePermissions('mess.kitchen.manage')
  @Patch('kitchen/:taskId')
  updateKitchen(
    @Param('businessId') businessId: string,
    @Param('taskId') taskId: string,
    @Body() body: { status: KitchenTaskStatus },
  ) {
    return this.mess.updateKitchenTask(businessId, taskId, body.status);
  }

  @RequirePermissions('mess.wastage.manage')
  @Get('wastage')
  listWastage(@Param('businessId') businessId: string) {
    return this.mess.listFoodWastage(businessId);
  }

  @RequirePermissions('mess.wastage.manage')
  @Post('wastage')
  recordWastage(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.mess.recordFoodWastage(businessId, user.userId, body);
  }

  @RequirePermissions('mess.expenses.view')
  @Get('expenses')
  listExpenses(@Param('businessId') businessId: string) {
    return this.mess.listExpenses(businessId);
  }

  @RequirePermissions('mess.expenses.manage')
  @Post('expenses')
  createExpense(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: any,
  ) {
    return this.mess.createExpense(businessId, user.userId, body);
  }

  @RequirePermissions('mess.customers.view')
  @Get('feedbacks')
  listFeedbacks(@Param('businessId') businessId: string) {
    return this.mess.listFeedbacks(businessId);
  }

  @RequirePermissions('mess.customers.manage')
  @Patch('feedbacks/:feedbackId')
  respondFeedback(
    @Param('businessId') businessId: string,
    @Param('feedbackId') feedbackId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body() body: { status: MessFeedbackStatus; responseNotes?: string },
  ) {
    return this.mess.respondToFeedback(businessId, feedbackId, user.userId, body);
  }

  @RequirePermissions('mess.staff.manage')
  @Get('staff')
  listStaff(@Param('businessId') businessId: string) {
    return this.mess.listStaffAndInvitations(businessId);
  }

  @RequirePermissions('mess.staff.manage')
  @Post('staff/invitations')
  createInvite(
    @Param('businessId') businessId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(staffInviteCreateSchema)) body: any,
  ) {
    return this.mess.createStaffInvitation(businessId, user.userId, body);
  }

  @RequirePermissions('mess.staff.manage')
  @Patch('staff/:membershipId')
  authorizeStaff(
    @Param('businessId') businessId: string,
    @Param('membershipId') membershipId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Body(new ZodValidationPipe(staffPermissionUpdateSchema)) body: any,
  ) {
    return this.mess.authorizeStaffMembership(businessId, membershipId, user.userId, body);
  }

  @RequirePermissions('mess.reports.view')
  @Get('reports')
  reports(@Param('businessId') businessId: string) {
    return this.mess.getReportsAndAudit(businessId);
  }
}

export enum BusinessCategoryCode {
  PG = 'PG',
  MESS = 'MESS',
  HOTEL = 'HOTEL',
  SUPERMARKET = 'SUPERMARKET',
  RETAIL = 'RETAIL',
  RESTAURANT = 'RESTAURANT',
  SERVICE = 'SERVICE',
}

export enum WorkspaceCategory {
  BUSINESS_MANAGEMENT = 'BUSINESS_MANAGEMENT',
  RESIDENT_CUSTOMER_PORTAL = 'RESIDENT_CUSTOMER_PORTAL',
}

export enum RoleCode {
  PLATFORM_ADMIN = 'PLATFORM_ADMIN',
  PG_OWNER = 'PG_OWNER',
  PG_STAFF = 'PG_STAFF',
  PG_RESIDENT = 'PG_RESIDENT',
  MESS_OWNER = 'MESS_OWNER',
  MESS_STAFF = 'MESS_STAFF',
  MESS_CUSTOMER = 'MESS_CUSTOMER',
}

export enum MembershipStatus {
  PENDING = 'PENDING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  REVOKED = 'REVOKED',
}

export enum ApplicationStatus {
  PENDING = 'PENDING',
  CORRECTION_REQUESTED = 'CORRECTION_REQUESTED',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export enum RegistrationTokenScope {
  PG_REGISTRATION = 'PG_REGISTRATION',
  MESS_REGISTRATION = 'MESS_REGISTRATION',
  PG_ATTENDANCE = 'PG_ATTENDANCE',
  MESS_ATTENDANCE = 'MESS_ATTENDANCE',
}

export enum BusinessStatus {
  PENDING_VERIFICATION = 'PENDING_VERIFICATION',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum GenderOption {
  MALE = 'MALE',
  FEMALE = 'FEMALE',
  OTHER = 'OTHER',
  PREFER_NOT_TO_SAY = 'PREFER_NOT_TO_SAY',
}

export const PG_PERMISSIONS = [
  'pg.dashboard.view',
  'pg.business.manage',
  'pg.properties.manage',
  'pg.floors.manage',
  'pg.rooms.view',
  'pg.rooms.manage',
  'pg.beds.manage',
  'pg.registrations.view',
  'pg.registrations.review',
  'pg.residents.view',
  'pg.residents.manage',
  'pg.residents.documents.view',
  'pg.allocations.manage',
  'pg.attendance.view',
  'pg.attendance.manage',
  'pg.leave.view',
  'pg.leave.manage',
  'pg.invoices.view',
  'pg.invoices.manage',
  'pg.payments.view',
  'pg.payments.manage',
  'pg.complaints.view',
  'pg.complaints.manage',
  'pg.maintenance.view',
  'pg.maintenance.manage',
  'pg.staff.manage',
  'pg.expenses.view',
  'pg.expenses.manage',
  'pg.vendors.manage',
  'pg.reports.view',
  'pg.qr.manage',
  'pg.settings.manage',
] as const;

export const MESS_PERMISSIONS = [
  'mess.dashboard.view',
  'mess.business.manage',
  'mess.registrations.view',
  'mess.registrations.review',
  'mess.customers.view',
  'mess.customers.manage',
  'mess.meal_plans.manage',
  'mess.subscriptions.view',
  'mess.subscriptions.manage',
  'mess.menus.view',
  'mess.menus.manage',
  'mess.attendance.view',
  'mess.attendance.manage',
  'mess.inventory.view',
  'mess.inventory.manage',
  'mess.stock.manage',
  'mess.purchases.manage',
  'mess.vendors.manage',
  'mess.kitchen.manage',
  'mess.wastage.manage',
  'mess.staff.manage',
  'mess.expenses.view',
  'mess.expenses.manage',
  'mess.reports.view',
  'mess.qr.manage',
  'mess.settings.manage',
] as const;

export type PgPermission = (typeof PG_PERMISSIONS)[number];
export type MessPermission = (typeof MESS_PERMISSIONS)[number];
export type AnyPermission = PgPermission | MessPermission;

export const PG_STAFF_ASSIGNABLE_PERMISSIONS: {
  code: PgPermission;
  label: string;
  group: 'Operational' | 'Financial (Restricted)' | 'Sensitive (Restricted)';
  description: string;
}[] = [
  { code: 'pg.dashboard.view', label: 'View PG Dashboard', group: 'Operational', description: 'View operational summary counts' },
  { code: 'pg.rooms.view', label: 'View Room & Bed Info', group: 'Operational', description: 'View floors, rooms, and bed availability' },
  { code: 'pg.residents.view', label: 'View Resident Directory', group: 'Operational', description: 'View basic resident profiles' },
  { code: 'pg.residents.manage', label: 'Manage Residents', group: 'Operational', description: 'Update resident operational records' },
  { code: 'pg.attendance.view', label: 'View Attendance', group: 'Operational', description: 'View resident attendance logs' },
  { code: 'pg.attendance.manage', label: 'Mark Attendance', group: 'Operational', description: 'Record daily resident attendance' },
  { code: 'pg.leave.view', label: 'View Leave Requests', group: 'Operational', description: 'View resident leave applications' },
  { code: 'pg.leave.manage', label: 'Process Leave Requests', group: 'Operational', description: 'Approve or reject leave requests' },
  { code: 'pg.complaints.view', label: 'View Complaints', group: 'Operational', description: 'View resident complaints' },
  { code: 'pg.complaints.manage', label: 'Manage Complaints', group: 'Operational', description: 'Update and resolve complaints' },
  { code: 'pg.maintenance.view', label: 'View Maintenance', group: 'Operational', description: 'View maintenance tasks' },
  { code: 'pg.maintenance.manage', label: 'Manage Maintenance', group: 'Operational', description: 'Create and update maintenance tasks' },
  { code: 'pg.registrations.view', label: 'View Applications', group: 'Operational', description: 'View pending resident registrations' },
  { code: 'pg.invoices.view', label: 'View Invoices', group: 'Financial (Restricted)', description: 'View resident rent invoices' },
  { code: 'pg.payments.view', label: 'View Payments', group: 'Financial (Restricted)', description: 'View payment records' },
  { code: 'pg.payments.manage', label: 'Record Payments', group: 'Financial (Restricted)', description: 'Record rent/deposit payments' },
  { code: 'pg.expenses.view', label: 'View Expenses', group: 'Financial (Restricted)', description: 'View operational expenses' },
  { code: 'pg.expenses.manage', label: 'Record Expenses', group: 'Financial (Restricted)', description: 'Log PG expenses' },
  { code: 'pg.reports.view', label: 'View Financial Reports', group: 'Financial (Restricted)', description: 'Access financial analytics' },
  { code: 'pg.residents.documents.view', label: 'View Resident Documents', group: 'Sensitive (Restricted)', description: 'Access resident ID/document files' },
];

export const MESS_STAFF_ASSIGNABLE_PERMISSIONS: {
  code: MessPermission;
  label: string;
  group: 'Operational' | 'Financial (Restricted)';
  description: string;
}[] = [
  { code: 'mess.dashboard.view', label: 'View Mess Dashboard', group: 'Operational', description: 'View operational overview' },
  { code: 'mess.menus.view', label: 'View Menus', group: 'Operational', description: 'View daily and weekly menus' },
  { code: 'mess.menus.manage', label: 'Manage Menus', group: 'Operational', description: 'Create and update meal menus' },
  { code: 'mess.attendance.view', label: 'View Meal Attendance', group: 'Operational', description: 'View daily meal check-ins' },
  { code: 'mess.attendance.manage', label: 'Mark Meal Attendance', group: 'Operational', description: 'Record customer meal check-ins' },
  { code: 'mess.kitchen.manage', label: 'Manage Kitchen Operations', group: 'Operational', description: 'Update kitchen prep and hygiene logs' },
  { code: 'mess.inventory.view', label: 'View Inventory', group: 'Operational', description: 'View stock levels and alerts' },
  { code: 'mess.inventory.manage', label: 'Manage Inventory Items', group: 'Operational', description: 'Add or update inventory items' },
  { code: 'mess.stock.manage', label: 'Record Stock Transactions', group: 'Operational', description: 'Log stock in/out/adjustments' },
  { code: 'mess.wastage.manage', label: 'Record Food Wastage', group: 'Operational', description: 'Log daily food wastage' },
  { code: 'mess.customers.view', label: 'View Customers (Basic)', group: 'Operational', description: 'View basic customer meal plan info' },
  { code: 'mess.subscriptions.view', label: 'View Subscriptions', group: 'Operational', description: 'View active meal subscriptions' },
  { code: 'mess.purchases.manage', label: 'Manage Purchases', group: 'Financial (Restricted)', description: 'Record supplier purchases' },
  { code: 'mess.expenses.view', label: 'View Expenses', group: 'Financial (Restricted)', description: 'View mess expenses' },
  { code: 'mess.expenses.manage', label: 'Record Expenses', group: 'Financial (Restricted)', description: 'Log mess expenses' },
  { code: 'mess.reports.view', label: 'View Financial Reports', group: 'Financial (Restricted)', description: 'Access financial & revenue reports' },
];

export interface AuthUserProfile {
  id: string;
  fullName: string;
  mobileNumber: string;
  mobileVerified: boolean;
  email: string;
  address: string;
  dateOfBirth: string | null;
  gender: GenderOption | null;
  status: 'PENDING_OTP' | 'ACTIVE' | 'SUSPENDED';
  memberships: UserMembershipSummary[];
}

export interface UserMembershipSummary {
  id: string;
  businessId: string;
  businessName: string;
  businessSlug: string;
  categoryCode: BusinessCategoryCode;
  roleCode: RoleCode;
  status: MembershipStatus;
  permissions: string[];
}

export interface ApiPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  meta: ApiPaginationMeta;
}

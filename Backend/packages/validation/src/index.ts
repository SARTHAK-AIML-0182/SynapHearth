import { z } from 'zod';
import {
  BusinessCategoryCode,
  GenderOption,
  RoleCode,
} from '@platform/types';

export const mobileNumberSchema = z
  .string()
  .trim()
  .regex(/^\+?[1-9]\d{9,14}$/, 'Enter a valid mobile number (10-15 digits, optional + country code)');

export const decimalAmountSchema = z
  .union([z.number(), z.string()])
  .transform((val) => (typeof val === 'number' ? val.toFixed(2) : val.trim()))
  .refine((val) => /^\d+(\.\d{1,2})?$/.test(val) && Number(val) >= 0, {
    message: 'Amount must be a valid non-negative decimal with up to 2 decimal places',
  });

export const positiveDecimalAmountSchema = decimalAmountSchema.refine(
  (val) => Number(val) > 0,
  { message: 'Amount must be greater than 0' },
);

export const registerAccountSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  mobileNumber: mobileNumberSchema,
  email: z.string().trim().email('Enter a valid email address').max(160),
  address: z.string().trim().min(5, 'Address must be at least 5 characters').max(300),
  dateOfBirth: z
    .string()
    .trim()
    .refine((v) => !Number.isNaN(Date.parse(v)), 'Enter a valid date of birth')
    .optional(),
  age: z.coerce.number().int().min(13).max(120).optional(),
  gender: z.nativeEnum(GenderOption).optional(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128)
    .regex(/[A-Z]/, 'Password must contain an uppercase letter')
    .regex(/[a-z]/, 'Password must contain a lowercase letter')
    .regex(/[0-9]/, 'Password must contain a digit'),
}).refine((data) => Boolean(data.dateOfBirth || data.age), {
  message: 'Provide either Date of Birth or Age',
  path: ['dateOfBirth'],
});

export const requestOtpSchema = z.object({
  mobileNumber: mobileNumberSchema,
  purpose: z.enum(['ACCOUNT_VERIFICATION', 'LOGIN', 'QR_REGISTRATION']).default('ACCOUNT_VERIFICATION'),
});

export const verifyOtpSchema = z.object({
  mobileNumber: mobileNumberSchema,
  otpCode: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  purpose: z.enum(['ACCOUNT_VERIFICATION', 'LOGIN', 'QR_REGISTRATION']).default('ACCOUNT_VERIFICATION'),
});

export const loginSchema = z.object({
  identifier: z.string().trim().min(3, 'Enter mobile number or email'),
  password: z.string().min(1, 'Password is required'),
});

export const ownerBusinessRegistrationSchema = z.object({
  categoryCode: z.enum([BusinessCategoryCode.PG, BusinessCategoryCode.MESS]),
  mode: z.enum(['CREATE_NEW', 'REQUEST_ACCESS']),
  businessId: z.string().uuid().optional(),
  businessName: z.string().trim().min(2).max(140).optional(),
  businessAddress: z.string().trim().min(5).max(300).optional(),
  businessContactPhone: mobileNumberSchema.optional(),
  businessContactEmail: z.string().trim().email().optional(),
  notes: z.string().trim().max(500).optional(),
}).superRefine((val, ctx) => {
  if (val.mode === 'CREATE_NEW') {
    if (!val.businessName) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Business name is required', path: ['businessName'] });
    }
    if (!val.businessAddress) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Business address is required', path: ['businessAddress'] });
    }
    if (!val.businessContactPhone) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Business contact phone is required', path: ['businessContactPhone'] });
    }
  } else if (!val.businessId) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Select an existing business', path: ['businessId'] });
  }
});

export const staffRegistrationSchema = z.object({
  categoryCode: z.enum([BusinessCategoryCode.PG, BusinessCategoryCode.MESS]),
  businessId: z.string().uuid('Select an assigned business'),
  invitationCode: z.string().trim().min(6, 'Valid invitation code is required').max(64),
});

export const pgRegistrationApplicationSchema = z.object({
  businessId: z.string().uuid(),
  qrToken: z.string().trim().optional(),
  // Step 1: Personal
  fullName: z.string().trim().min(2).max(120),
  dateOfBirth: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid date of birth required'),
  gender: z.nativeEnum(GenderOption).optional(),
  mobileNumber: mobileNumberSchema,
  email: z.string().trim().email().optional().or(z.literal('')),
  // Step 2: Address
  permanentAddress: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(80),
  state: z.string().trim().min(2).max(80),
  pinCode: z.string().trim().regex(/^\d{5,10}$/, 'Valid PIN/postal code required'),
  nativePlace: z.string().trim().max(120).optional(),
  // Step 3: Family & Emergency
  fatherName: z.string().trim().max(120).optional(),
  fatherContact: mobileNumberSchema.optional().or(z.literal('')),
  motherName: z.string().trim().max(120).optional(),
  motherContact: mobileNumberSchema.optional().or(z.literal('')),
  guardianName: z.string().trim().max(120).optional(),
  guardianContact: mobileNumberSchema.optional().or(z.literal('')),
  emergencyContactName: z.string().trim().min(2).max(120),
  emergencyContactNumber: mobileNumberSchema,
  emergencyRelationship: z.string().trim().min(2).max(60),
  // Step 4: Education or Employment
  occupantType: z.enum(['STUDENT', 'WORKING_PROFESSIONAL']),
  collegeName: z.string().trim().max(160).optional(),
  course: z.string().trim().max(120).optional(),
  branch: z.string().trim().max(120).optional(),
  currentYearSemester: z.string().trim().max(60).optional(),
  studentIdNumber: z.string().trim().max(80).optional(),
  collegeAddress: z.string().trim().max(250).optional(),
  companyName: z.string().trim().max(160).optional(),
  designation: z.string().trim().max(120).optional(),
  officeAddress: z.string().trim().max(250).optional(),
  employmentType: z.string().trim().max(80).optional(),
  // Step 5: Identity info (no mandatory Aadhaar/national ID)
  identityConsentGiven: z.boolean().optional(),
  identityDocumentType: z.enum(['NONE', 'COLLEGE_ID', 'PASSPORT', 'DRIVING_LICENSE', 'VOTER_ID', 'OTHER_VERIFIED']).default('NONE'),
  identityVerificationStatus: z.enum(['NOT_PROVIDED', 'PENDING_REVIEW', 'VERIFIED']).default('NOT_PROVIDED'),
  identityNotes: z.string().trim().max(250).optional(),
  // Step 6: Accommodation request (not self-allocated)
  joiningDate: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid joining date required'),
  preferredPropertyId: z.string().uuid().optional(),
  preferredFloorId: z.string().uuid().optional(),
  preferredRoomId: z.string().uuid().optional(),
  preferredBedId: z.string().uuid().optional(),
  agreedRent: decimalAmountSchema.optional(),
  securityDeposit: decimalAmountSchema.optional(),
  expectedDurationMonths: z.coerce.number().int().min(1).max(60).optional(),
  // Step 7: Document metadata IDs uploaded privately
  documentIds: z.array(z.string().uuid()).optional(),
  // Step 8: Declaration
  acceptedPgRules: z.literal(true, { errorMap: () => ({ message: 'You must accept PG rules' }) }),
  acceptedPrivacyPolicy: z.literal(true, { errorMap: () => ({ message: 'You must acknowledge the privacy policy' }) }),
  confirmedAccuracy: z.literal(true, { errorMap: () => ({ message: 'You must confirm accuracy of information' }) }),
}).superRefine((val, ctx) => {
  if (val.occupantType === 'STUDENT' && !val.collegeName) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'College/University name is required for students', path: ['collegeName'] });
  }
  if (val.occupantType === 'WORKING_PROFESSIONAL' && !val.companyName) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Company name is required for working professionals', path: ['companyName'] });
  }
});

export const messRegistrationApplicationSchema = z.object({
  businessId: z.string().uuid(),
  qrToken: z.string().trim().optional(),
  fullName: z.string().trim().min(2).max(120),
  mobileNumber: mobileNumberSchema,
  email: z.string().trim().email().optional().or(z.literal('')),
  address: z.string().trim().max(300).optional(),
  organizationOrCollege: z.string().trim().max(160).optional(),
  mealPlanId: z.string().uuid('Select a meal plan'),
  subscriptionStartDate: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid start date required'),
  dietaryPreferences: z.string().trim().max(250).optional(),
  foodAllergies: z.string().trim().max(300).optional(),
  allergyConsentGiven: z.boolean().optional(),
  emergencyContactName: z.string().trim().max(120).optional(),
  emergencyContactNumber: mobileNumberSchema.optional().or(z.literal('')),
  acceptedSubscriptionTerms: z.literal(true, {
    errorMap: () => ({ message: 'You must accept the subscription terms' }),
  }),
});

export const applicationReviewActionSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT', 'REQUEST_CORRECTION']),
  reasonOrNotes: z.string().trim().max(500).optional(),
  // Optional PG room/bed allocation during approval
  roomId: z.string().uuid().optional(),
  bedId: z.string().uuid().optional(),
  monthlyRent: decimalAmountSchema.optional(),
  securityDeposit: decimalAmountSchema.optional(),
  // Optional Mess payment verified condition
  paymentVerified: z.boolean().optional(),
}).superRefine((val, ctx) => {
  if ((val.action === 'REJECT' || val.action === 'REQUEST_CORRECTION') && (!val.reasonOrNotes || val.reasonOrNotes.length < 3)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Please provide a clear reason or correction instructions',
      path: ['reasonOrNotes'],
    });
  }
});

export const staffInviteCreateSchema = z.object({
  roleCode: z.enum([RoleCode.PG_STAFF, RoleCode.MESS_STAFF]),
  staffTitle: z.string().trim().min(2).max(80),
  targetEmail: z.string().trim().email().optional().or(z.literal('')),
  targetMobile: mobileNumberSchema.optional().or(z.literal('')),
  permissions: z.array(z.string().min(1)).default([]),
  expiresInDays: z.coerce.number().int().min(1).max(30).default(7),
});

export const staffPermissionUpdateSchema = z.object({
  permissions: z.array(z.string().min(1)),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'REVOKED']).optional(),
});

export const createPgPropertySchema = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(5).max(300),
  description: z.string().trim().max(500).optional(),
  facilitiesSummary: z.string().trim().max(500).optional(),
});

export const createPgFloorSchema = z.object({
  propertyId: z.string().uuid(),
  name: z.string().trim().min(2).max(80),
  floorNumber: z.coerce.number().int().min(-2).max(50),
  isTerrace: z.boolean().default(false),
  notes: z.string().trim().max(300).optional(),
});

export const createPgRoomSchema = z.object({
  propertyId: z.string().uuid(),
  floorId: z.string().uuid(),
  roomNumber: z.string().trim().min(1).max(40),
  roomType: z.enum(['STANDARD', 'BALCONY', 'SUITE']).default('STANDARD'),
  hasBalcony: z.boolean().default(false),
  configuredBedCapacity: z.coerce.number().int().min(0).max(20).optional(),
  defaultMonthlyRent: decimalAmountSchema.optional(),
  notes: z.string().trim().max(300).optional(),
});

export const createPgBedSchema = z.object({
  roomId: z.string().uuid(),
  bedCode: z.string().trim().min(1).max(40),
  monthlyRent: decimalAmountSchema.optional(),
  notes: z.string().trim().max(200).optional(),
});

export const allocateRoomBedSchema = z.object({
  residentId: z.string().uuid(),
  roomId: z.string().uuid(),
  bedId: z.string().uuid(),
  monthlyRent: decimalAmountSchema,
  securityDeposit: decimalAmountSchema.default('0.00'),
  startDate: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid start date required'),
  notes: z.string().trim().max(300).optional(),
});

export const createPgInvoiceSchema = z.object({
  residentId: z.string().uuid(),
  billingMonth: z.string().trim().regex(/^\d{4}-\d{2}$/, 'Use YYYY-MM format'),
  dueDate: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid due date required'),
  rentAmount: positiveDecimalAmountSchema,
  utilityAmount: decimalAmountSchema.default('0.00'),
  otherCharges: decimalAmountSchema.default('0.00'),
  discountAmount: decimalAmountSchema.default('0.00'),
  notes: z.string().trim().max(300).optional(),
});

export const recordPgPaymentSchema = z.object({
  invoiceId: z.string().uuid(),
  amount: positiveDecimalAmountSchema,
  method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'GATEWAY_ONLINE']),
  referenceNumber: z.string().trim().min(2).max(120),
  idempotencyKey: z.string().trim().min(6).max(120),
  paidAt: z.string().trim().optional(),
  notes: z.string().trim().max(300).optional(),
});

export const createMessMealPlanSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(400).optional(),
  mealsIncluded: z.array(z.enum(['BREAKFAST', 'LUNCH', 'EVENING_SNACKS', 'DINNER'])).min(1),
  durationDays: z.coerce.number().int().min(1).max(365),
  price: positiveDecimalAmountSchema,
  isActive: z.boolean().default(true),
});

export const createMessSubscriptionSchema = z.object({
  customerId: z.string().uuid(),
  mealPlanId: z.string().uuid(),
  startDate: z.string().trim().refine((v) => !Number.isNaN(Date.parse(v)), 'Valid start date required'),
  amountPaid: decimalAmountSchema.default('0.00'),
  paymentStatus: z.enum(['PENDING', 'PAID', 'PARTIAL', 'WAIVED']).default('PENDING'),
  notes: z.string().trim().max(300).optional(),
});

export const createQrTokenSchema = z.object({
  scope: z.enum(['PG_REGISTRATION', 'MESS_REGISTRATION', 'PG_ATTENDANCE', 'MESS_ATTENDANCE']),
  label: z.string().trim().min(2).max(100).default('Main Registration QR'),
  expiresInDays: z.coerce.number().int().min(1).max(365).optional(),
});

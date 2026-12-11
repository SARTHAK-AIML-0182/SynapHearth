-- CreateEnum
CREATE TYPE "BusinessCategoryCode" AS ENUM ('PG', 'MESS', 'HOTEL', 'SUPERMARKET', 'RETAIL', 'RESTAURANT', 'SERVICE');

-- CreateEnum
CREATE TYPE "BusinessStatus" AS ENUM ('PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('PENDING_OTP', 'ACTIVE', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "GenderOption" AS ENUM ('MALE', 'FEMALE', 'OTHER', 'PREFER_NOT_TO_SAY');

-- CreateEnum
CREATE TYPE "OTPPurpose" AS ENUM ('ACCOUNT_VERIFICATION', 'LOGIN', 'QR_REGISTRATION');

-- CreateEnum
CREATE TYPE "RoleCode" AS ENUM ('PLATFORM_ADMIN', 'PG_OWNER', 'PG_STAFF', 'PG_RESIDENT', 'MESS_OWNER', 'MESS_STAFF', 'MESS_CUSTOMER');

-- CreateEnum
CREATE TYPE "MembershipStatus" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'REVOKED');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'CLAIMED', 'APPROVED', 'REVOKED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "AccessRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "RegistrationTokenScope" AS ENUM ('PG_REGISTRATION', 'MESS_REGISTRATION', 'PG_ATTENDANCE', 'MESS_ATTENDANCE');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('PENDING', 'CORRECTION_REQUESTED', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "PGRoomType" AS ENUM ('STANDARD', 'BALCONY', 'SUITE');

-- CreateEnum
CREATE TYPE "PGRoomStatus" AS ENUM ('ACTIVE', 'MAINTENANCE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "PGBedStatus" AS ENUM ('AVAILABLE', 'OCCUPIED', 'RESERVED', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "PGFacilityType" AS ENUM ('MAIN_OFFICE', 'LIFT', 'WATER_COOLER', 'TERRACE_MESS', 'OPEN_TERRACE', 'OTHER');

-- CreateEnum
CREATE TYPE "PGResidentStatus" AS ENUM ('ACTIVE', 'NOTICE_PERIOD', 'VACATED', 'SUSPENDED');

-- CreateEnum
CREATE TYPE "PGAllocationStatus" AS ENUM ('ACTIVE', 'VACATED', 'TRANSFERRED');

-- CreateEnum
CREATE TYPE "PGInvoiceStatus" AS ENUM ('PENDING', 'PARTIAL', 'PAID', 'OVERDUE', 'VOID');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'UPI', 'BANK_TRANSFER', 'GATEWAY_ONLINE');

-- CreateEnum
CREATE TYPE "PaymentRecordStatus" AS ENUM ('COMPLETED', 'REFUNDED', 'CORRECTED');

-- CreateEnum
CREATE TYPE "PGAttendanceStatus" AS ENUM ('PRESENT', 'ABSENT', 'ON_LEAVE', 'LATE');

-- CreateEnum
CREATE TYPE "LeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "PriorityLevel" AS ENUM ('LOW', 'MEDIUM', 'HIGH', 'URGENT');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "MaintenanceTaskStatus" AS ENUM ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MessCustomerStatus" AS ENUM ('ACTIVE', 'PAUSED', 'INACTIVE');

-- CreateEnum
CREATE TYPE "MealType" AS ENUM ('BREAKFAST', 'LUNCH', 'EVENING_SNACKS', 'DINNER');

-- CreateEnum
CREATE TYPE "MessSubscriptionStatus" AS ENUM ('PENDING', 'ACTIVE', 'EXPIRED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "MessPaymentStatus" AS ENUM ('PENDING', 'PAID', 'PARTIAL', 'WAIVED');

-- CreateEnum
CREATE TYPE "MessMealAttendanceStatus" AS ENUM ('CONSUMED', 'SKIPPED');

-- CreateEnum
CREATE TYPE "StockTransactionType" AS ENUM ('IN', 'OUT', 'WASTAGE', 'ADJUSTMENT');

-- CreateEnum
CREATE TYPE "KitchenShift" AS ENUM ('MORNING', 'AFTERNOON', 'EVENING');

-- CreateEnum
CREATE TYPE "KitchenTaskCategory" AS ENUM ('PREP', 'HYGIENE', 'SAFETY', 'EQUIPMENT');

-- CreateEnum
CREATE TYPE "KitchenTaskStatus" AS ENUM ('PENDING', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "MessFeedbackType" AS ENUM ('FEEDBACK', 'COMPLAINT');

-- CreateEnum
CREATE TYPE "MessFeedbackStatus" AS ENUM ('OPEN', 'REVIEWED', 'RESOLVED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "mobileNumber" TEXT NOT NULL,
    "mobileVerified" BOOLEAN NOT NULL DEFAULT false,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3),
    "age" INTEGER,
    "gender" "GenderOption",
    "status" "UserStatus" NOT NULL DEFAULT 'PENDING_OTP',
    "failedLoginCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMP(3),
    "lastLoginAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OTPChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "mobileNumber" TEXT NOT NULL,
    "purpose" "OTPPurpose" NOT NULL DEFAULT 'ACCOUNT_VERIFICATION',
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OTPChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSession" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "refreshTokenHash" TEXT NOT NULL,
    "userAgent" TEXT,
    "ipAddress" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "replacedBySessionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UserSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Business" (
    "id" TEXT NOT NULL,
    "categoryCode" "BusinessCategoryCode" NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "BusinessStatus" NOT NULL DEFAULT 'PENDING_VERIFICATION',
    "address" TEXT NOT NULL,
    "city" TEXT,
    "state" TEXT,
    "pinCode" TEXT,
    "contactPhone" TEXT NOT NULL,
    "contactEmail" TEXT,
    "description" TEXT,
    "physicalLocationRef" TEXT,
    "rulesText" TEXT,
    "settingsJson" JSONB,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "Business_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Role" (
    "id" TEXT NOT NULL,
    "code" "RoleCode" NOT NULL,
    "name" TEXT NOT NULL,
    "categoryCode" "BusinessCategoryCode",
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Permission" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "categoryCode" "BusinessCategoryCode",
    "groupName" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Permission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RolePermission" (
    "id" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,

    CONSTRAINT "RolePermission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessMembership" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "status" "MembershipStatus" NOT NULL DEFAULT 'PENDING',
    "staffTitle" TEXT,
    "invitedByUserId" TEXT,
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BusinessMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MembershipPermission" (
    "id" TEXT NOT NULL,
    "membershipId" TEXT NOT NULL,
    "permissionId" TEXT NOT NULL,
    "grantedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MembershipPermission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffInvitation" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "roleId" TEXT NOT NULL,
    "invitationCodeHash" TEXT NOT NULL,
    "codePreview" TEXT NOT NULL,
    "staffTitle" TEXT NOT NULL,
    "targetEmail" TEXT,
    "targetMobile" TEXT,
    "permissionsJson" JSONB NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "createdByUserId" TEXT NOT NULL,
    "claimedByUserId" TEXT,
    "claimedAt" TIMESTAMP(3),
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BusinessAccessRequest" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "requestedRoleCode" "RoleCode" NOT NULL,
    "notes" TEXT,
    "status" "AccessRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewedByUserId" TEXT,
    "reviewNotes" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BusinessAccessRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegistrationToken" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "scope" "RegistrationTokenScope" NOT NULL,
    "label" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "tokenPrefix" TEXT NOT NULL,
    "isRevoked" BOOLEAN NOT NULL DEFAULT false,
    "revokedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "scanCount" INTEGER NOT NULL DEFAULT 0,
    "registrationCount" INTEGER NOT NULL DEFAULT 0,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RegistrationToken_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RegistrationApplication" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "categoryCode" "BusinessCategoryCode" NOT NULL,
    "applicantUserId" TEXT,
    "registrationTokenId" TEXT,
    "status" "ApplicationStatus" NOT NULL DEFAULT 'PENDING',
    "applicationData" JSONB NOT NULL,
    "reviewNotes" TEXT,
    "rejectionReason" TEXT,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "submittedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RegistrationApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentMetadata" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "ownerUserId" TEXT,
    "applicationId" TEXT,
    "residentId" TEXT,
    "customerId" TEXT,
    "documentType" TEXT NOT NULL,
    "originalFileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "storageDriver" TEXT NOT NULL,
    "sha256Hash" TEXT NOT NULL,
    "consentGiven" BOOLEAN NOT NULL DEFAULT false,
    "verificationStatus" TEXT NOT NULL DEFAULT 'PENDING_REVIEW',
    "uploadedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "DocumentMetadata_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Notification" (
    "id" TEXT NOT NULL,
    "businessId" TEXT,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "linkUrl" TEXT,
    "isRead" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Notification_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "businessId" TEXT,
    "actorUserId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "metadata" JSONB,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGProperty" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "description" TEXT,
    "facilitiesSummary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PGProperty_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGFloor" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "floorNumber" INTEGER NOT NULL,
    "isTerrace" BOOLEAN NOT NULL DEFAULT false,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGFloor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGFacility" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "floorId" TEXT,
    "name" TEXT NOT NULL,
    "facilityType" "PGFacilityType" NOT NULL,
    "description" TEXT,
    "floorRange" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGFacility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGRoom" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "propertyId" TEXT NOT NULL,
    "floorId" TEXT NOT NULL,
    "roomNumber" TEXT NOT NULL,
    "roomType" "PGRoomType" NOT NULL DEFAULT 'STANDARD',
    "hasBalcony" BOOLEAN NOT NULL DEFAULT false,
    "configuredBedCapacity" INTEGER,
    "defaultMonthlyRent" DECIMAL(12,2),
    "status" "PGRoomStatus" NOT NULL DEFAULT 'ACTIVE',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PGRoom_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGBed" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "bedCode" TEXT NOT NULL,
    "status" "PGBedStatus" NOT NULL DEFAULT 'AVAILABLE',
    "monthlyRent" DECIMAL(12,2),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PGBed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGResident" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "residentCode" TEXT NOT NULL,
    "applicationId" TEXT,
    "fullName" TEXT NOT NULL,
    "dateOfBirth" TIMESTAMP(3),
    "gender" "GenderOption",
    "mobileNumber" TEXT NOT NULL,
    "email" TEXT,
    "permanentAddress" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "state" TEXT NOT NULL,
    "pinCode" TEXT NOT NULL,
    "nativePlace" TEXT,
    "fatherName" TEXT,
    "fatherContact" TEXT,
    "motherName" TEXT,
    "motherContact" TEXT,
    "guardianName" TEXT,
    "guardianContact" TEXT,
    "emergencyContactName" TEXT NOT NULL,
    "emergencyContactNumber" TEXT NOT NULL,
    "emergencyRelationship" TEXT NOT NULL,
    "occupantType" TEXT NOT NULL,
    "occupationDetails" JSONB NOT NULL,
    "identityDocumentType" TEXT NOT NULL DEFAULT 'NONE',
    "identityVerificationStatus" TEXT NOT NULL DEFAULT 'NOT_PROVIDED',
    "status" "PGResidentStatus" NOT NULL DEFAULT 'ACTIVE',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "vacatedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PGResident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGRoomAllocation" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "roomId" TEXT NOT NULL,
    "bedId" TEXT NOT NULL,
    "monthlyRent" DECIMAL(12,2) NOT NULL,
    "securityDeposit" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "startDate" TIMESTAMP(3) NOT NULL,
    "endDate" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "status" "PGAllocationStatus" NOT NULL DEFAULT 'ACTIVE',
    "allocatedByUserId" TEXT,
    "vacatedByUserId" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGRoomAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGInvoice" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "invoiceNumber" TEXT NOT NULL,
    "billingMonth" TEXT NOT NULL,
    "dueDate" TIMESTAMP(3) NOT NULL,
    "rentAmount" DECIMAL(12,2) NOT NULL,
    "utilityAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "otherCharges" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "paidAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "status" "PGInvoiceStatus" NOT NULL DEFAULT 'PENDING',
    "notes" TEXT,
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGInvoice_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGPayment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "referenceNumber" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "PaymentRecordStatus" NOT NULL DEFAULT 'COMPLETED',
    "isCorrectionOfId" TEXT,
    "notes" TEXT,
    "recordedByUserId" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PGPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGAttendance" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "attendanceDate" DATE NOT NULL,
    "status" "PGAttendanceStatus" NOT NULL,
    "checkInTime" TIMESTAMP(3),
    "checkOutTime" TIMESTAMP(3),
    "remarks" TEXT,
    "markedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGLeaveRequest" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "reason" TEXT NOT NULL,
    "destination" TEXT,
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reviewNotes" TEXT,
    "reviewedByUserId" TEXT,
    "reviewedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGLeaveRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGComplaint" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "residentId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priority" "PriorityLevel" NOT NULL DEFAULT 'MEDIUM',
    "status" "ComplaintStatus" NOT NULL DEFAULT 'OPEN',
    "resolutionNotes" TEXT,
    "assignedToUserId" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGComplaint_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGMaintenanceTask" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "propertyId" TEXT,
    "floorId" TEXT,
    "roomId" TEXT,
    "vendorId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "priority" "PriorityLevel" NOT NULL DEFAULT 'MEDIUM',
    "status" "MaintenanceTaskStatus" NOT NULL DEFAULT 'OPEN',
    "assignedToUserId" TEXT,
    "estimatedCost" DECIMAL(12,2),
    "actualCost" DECIMAL(12,2),
    "scheduledDate" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "createdByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGMaintenanceTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGVendor" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "contactPerson" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "gstNumber" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "PGVendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGExpense" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "vendorId" TEXT,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "expenseDate" DATE NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "referenceNumber" TEXT,
    "notes" TEXT,
    "recordedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PGAnnouncement" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "isRule" BOOLEAN NOT NULL DEFAULT false,
    "isPinned" BOOLEAN NOT NULL DEFAULT false,
    "publishedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PGAnnouncement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessCustomer" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "customerCode" TEXT NOT NULL,
    "applicationId" TEXT,
    "fullName" TEXT NOT NULL,
    "mobileNumber" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "organizationOrCollege" TEXT,
    "dietaryPreferences" TEXT,
    "foodAllergies" TEXT,
    "allergyConsentGiven" BOOLEAN NOT NULL DEFAULT false,
    "emergencyContactName" TEXT,
    "emergencyContactNumber" TEXT,
    "status" "MessCustomerStatus" NOT NULL DEFAULT 'ACTIVE',
    "joinedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "MessCustomer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessMealPlan" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "mealsIncluded" "MealType"[],
    "durationDays" INTEGER NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "MessMealPlan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessSubscription" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "mealPlanId" TEXT NOT NULL,
    "subscriptionCode" TEXT NOT NULL,
    "startDate" DATE NOT NULL,
    "endDate" DATE NOT NULL,
    "status" "MessSubscriptionStatus" NOT NULL DEFAULT 'PENDING',
    "totalPrice" DECIMAL(12,2) NOT NULL,
    "amountPaid" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "paymentStatus" "MessPaymentStatus" NOT NULL DEFAULT 'PENDING',
    "paymentProviderRef" TEXT,
    "approvedByUserId" TEXT,
    "approvedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessSubscription_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessSubscriptionPayment" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "subscriptionId" TEXT NOT NULL,
    "receiptNumber" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "referenceNumber" TEXT NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "status" "PaymentRecordStatus" NOT NULL DEFAULT 'COMPLETED',
    "notes" TEXT,
    "recordedByUserId" TEXT,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessSubscriptionPayment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessMenu" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "menuDate" DATE NOT NULL,
    "mealType" "MealType" NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "publishedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessMenu_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessMenuItem" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "menuId" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "category" TEXT,
    "isVegetarian" BOOLEAN NOT NULL DEFAULT true,
    "allergenInfo" TEXT,
    "notes" TEXT,

    CONSTRAINT "MessMenuItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessMealAttendance" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "subscriptionId" TEXT,
    "attendanceDate" DATE NOT NULL,
    "mealType" "MealType" NOT NULL,
    "status" "MessMealAttendanceStatus" NOT NULL DEFAULT 'CONSUMED',
    "markedByUserId" TEXT,
    "markedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessMealAttendance_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessInventoryItem" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "itemName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "currentQuantity" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "reorderThreshold" DECIMAL(12,3) NOT NULL DEFAULT 5,
    "averageUnitCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "storageLocation" TEXT,
    "lastRestockedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "MessInventoryItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessStockTransaction" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "inventoryItemId" TEXT NOT NULL,
    "transactionType" "StockTransactionType" NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,
    "unitCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "totalCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "referenceNote" TEXT,
    "recordedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessStockTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessVendor" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "contactPerson" TEXT,
    "phone" TEXT NOT NULL,
    "email" TEXT,
    "address" TEXT,
    "notes" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "deletedAt" TIMESTAMP(3),

    CONSTRAINT "MessVendor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessPurchase" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "vendorId" TEXT,
    "invoiceNumber" TEXT,
    "purchaseDate" DATE NOT NULL,
    "totalAmount" DECIMAL(12,2) NOT NULL,
    "paymentStatus" "MessPaymentStatus" NOT NULL DEFAULT 'PAID',
    "itemsSummary" JSONB NOT NULL,
    "notes" TEXT,
    "recordedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessPurchase_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessKitchenTask" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "taskDate" DATE NOT NULL,
    "shift" "KitchenShift" NOT NULL,
    "title" TEXT NOT NULL,
    "category" "KitchenTaskCategory" NOT NULL,
    "status" "KitchenTaskStatus" NOT NULL DEFAULT 'PENDING',
    "assignedToUserId" TEXT,
    "notes" TEXT,
    "completedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessKitchenTask_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessFoodWastage" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "wastageDate" DATE NOT NULL,
    "mealType" "MealType" NOT NULL,
    "itemDescription" TEXT NOT NULL,
    "quantityKg" DECIMAL(10,3) NOT NULL,
    "estimatedCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
    "reason" TEXT NOT NULL,
    "recordedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MessFoodWastage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessExpense" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "vendorId" TEXT,
    "title" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "expenseDate" DATE NOT NULL,
    "paymentMethod" "PaymentMethod" NOT NULL DEFAULT 'BANK_TRANSFER',
    "referenceNumber" TEXT,
    "notes" TEXT,
    "recordedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessExpense_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MessFeedback" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "type" "MessFeedbackType" NOT NULL DEFAULT 'FEEDBACK',
    "rating" INTEGER,
    "subject" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "status" "MessFeedbackStatus" NOT NULL DEFAULT 'OPEN',
    "responseNotes" TEXT,
    "respondedByUserId" TEXT,
    "respondedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MessFeedback_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_mobileNumber_key" ON "User"("mobileNumber");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_status_idx" ON "User"("status");

-- CreateIndex
CREATE INDEX "User_mobileNumber_idx" ON "User"("mobileNumber");

-- CreateIndex
CREATE INDEX "User_email_idx" ON "User"("email");

-- CreateIndex
CREATE INDEX "OTPChallenge_mobileNumber_purpose_expiresAt_idx" ON "OTPChallenge"("mobileNumber", "purpose", "expiresAt");

-- CreateIndex
CREATE INDEX "OTPChallenge_userId_idx" ON "OTPChallenge"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "UserSession_refreshTokenHash_key" ON "UserSession"("refreshTokenHash");

-- CreateIndex
CREATE INDEX "UserSession_userId_revokedAt_idx" ON "UserSession"("userId", "revokedAt");

-- CreateIndex
CREATE INDEX "UserSession_expiresAt_idx" ON "UserSession"("expiresAt");

-- CreateIndex
CREATE UNIQUE INDEX "Business_slug_key" ON "Business"("slug");

-- CreateIndex
CREATE INDEX "Business_categoryCode_status_idx" ON "Business"("categoryCode", "status");

-- CreateIndex
CREATE INDEX "Business_slug_idx" ON "Business"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Role_code_key" ON "Role"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Permission_code_key" ON "Permission"("code");

-- CreateIndex
CREATE INDEX "Permission_categoryCode_idx" ON "Permission"("categoryCode");

-- CreateIndex
CREATE UNIQUE INDEX "RolePermission_roleId_permissionId_key" ON "RolePermission"("roleId", "permissionId");

-- CreateIndex
CREATE INDEX "BusinessMembership_userId_status_idx" ON "BusinessMembership"("userId", "status");

-- CreateIndex
CREATE INDEX "BusinessMembership_businessId_status_idx" ON "BusinessMembership"("businessId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "BusinessMembership_businessId_userId_roleId_key" ON "BusinessMembership"("businessId", "userId", "roleId");

-- CreateIndex
CREATE UNIQUE INDEX "MembershipPermission_membershipId_permissionId_key" ON "MembershipPermission"("membershipId", "permissionId");

-- CreateIndex
CREATE UNIQUE INDEX "StaffInvitation_invitationCodeHash_key" ON "StaffInvitation"("invitationCodeHash");

-- CreateIndex
CREATE INDEX "StaffInvitation_businessId_status_idx" ON "StaffInvitation"("businessId", "status");

-- CreateIndex
CREATE INDEX "BusinessAccessRequest_businessId_status_idx" ON "BusinessAccessRequest"("businessId", "status");

-- CreateIndex
CREATE INDEX "BusinessAccessRequest_userId_idx" ON "BusinessAccessRequest"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "RegistrationToken_tokenHash_key" ON "RegistrationToken"("tokenHash");

-- CreateIndex
CREATE INDEX "RegistrationToken_businessId_scope_isRevoked_idx" ON "RegistrationToken"("businessId", "scope", "isRevoked");

-- CreateIndex
CREATE INDEX "RegistrationApplication_businessId_categoryCode_status_idx" ON "RegistrationApplication"("businessId", "categoryCode", "status");

-- CreateIndex
CREATE INDEX "RegistrationApplication_applicantUserId_idx" ON "RegistrationApplication"("applicantUserId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentMetadata_storageKey_key" ON "DocumentMetadata"("storageKey");

-- CreateIndex
CREATE INDEX "DocumentMetadata_businessId_idx" ON "DocumentMetadata"("businessId");

-- CreateIndex
CREATE INDEX "DocumentMetadata_applicationId_idx" ON "DocumentMetadata"("applicationId");

-- CreateIndex
CREATE INDEX "DocumentMetadata_residentId_idx" ON "DocumentMetadata"("residentId");

-- CreateIndex
CREATE INDEX "DocumentMetadata_customerId_idx" ON "DocumentMetadata"("customerId");

-- CreateIndex
CREATE INDEX "Notification_userId_isRead_createdAt_idx" ON "Notification"("userId", "isRead", "createdAt");

-- CreateIndex
CREATE INDEX "Notification_businessId_idx" ON "Notification"("businessId");

-- CreateIndex
CREATE INDEX "AuditLog_businessId_createdAt_idx" ON "AuditLog"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_actorUserId_createdAt_idx" ON "AuditLog"("actorUserId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "PGProperty_businessId_idx" ON "PGProperty"("businessId");

-- CreateIndex
CREATE INDEX "PGFloor_businessId_idx" ON "PGFloor"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "PGFloor_propertyId_floorNumber_key" ON "PGFloor"("propertyId", "floorNumber");

-- CreateIndex
CREATE INDEX "PGFacility_businessId_propertyId_idx" ON "PGFacility"("businessId", "propertyId");

-- CreateIndex
CREATE INDEX "PGRoom_businessId_floorId_idx" ON "PGRoom"("businessId", "floorId");

-- CreateIndex
CREATE UNIQUE INDEX "PGRoom_propertyId_roomNumber_key" ON "PGRoom"("propertyId", "roomNumber");

-- CreateIndex
CREATE INDEX "PGBed_businessId_status_idx" ON "PGBed"("businessId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PGBed_roomId_bedCode_key" ON "PGBed"("roomId", "bedCode");

-- CreateIndex
CREATE UNIQUE INDEX "PGResident_residentCode_key" ON "PGResident"("residentCode");

-- CreateIndex
CREATE UNIQUE INDEX "PGResident_applicationId_key" ON "PGResident"("applicationId");

-- CreateIndex
CREATE INDEX "PGResident_businessId_status_idx" ON "PGResident"("businessId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "PGResident_businessId_userId_key" ON "PGResident"("businessId", "userId");

-- CreateIndex
CREATE INDEX "PGRoomAllocation_businessId_isActive_idx" ON "PGRoomAllocation"("businessId", "isActive");

-- CreateIndex
CREATE INDEX "PGRoomAllocation_residentId_isActive_idx" ON "PGRoomAllocation"("residentId", "isActive");

-- CreateIndex
CREATE INDEX "PGRoomAllocation_bedId_isActive_idx" ON "PGRoomAllocation"("bedId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "PGInvoice_invoiceNumber_key" ON "PGInvoice"("invoiceNumber");

-- CreateIndex
CREATE INDEX "PGInvoice_businessId_status_billingMonth_idx" ON "PGInvoice"("businessId", "status", "billingMonth");

-- CreateIndex
CREATE INDEX "PGInvoice_residentId_idx" ON "PGInvoice"("residentId");

-- CreateIndex
CREATE UNIQUE INDEX "PGPayment_receiptNumber_key" ON "PGPayment"("receiptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "PGPayment_idempotencyKey_key" ON "PGPayment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "PGPayment_businessId_paidAt_idx" ON "PGPayment"("businessId", "paidAt");

-- CreateIndex
CREATE INDEX "PGPayment_residentId_idx" ON "PGPayment"("residentId");

-- CreateIndex
CREATE INDEX "PGPayment_invoiceId_idx" ON "PGPayment"("invoiceId");

-- CreateIndex
CREATE INDEX "PGAttendance_businessId_attendanceDate_idx" ON "PGAttendance"("businessId", "attendanceDate");

-- CreateIndex
CREATE UNIQUE INDEX "PGAttendance_residentId_attendanceDate_key" ON "PGAttendance"("residentId", "attendanceDate");

-- CreateIndex
CREATE INDEX "PGLeaveRequest_businessId_status_idx" ON "PGLeaveRequest"("businessId", "status");

-- CreateIndex
CREATE INDEX "PGLeaveRequest_residentId_idx" ON "PGLeaveRequest"("residentId");

-- CreateIndex
CREATE INDEX "PGComplaint_businessId_status_idx" ON "PGComplaint"("businessId", "status");

-- CreateIndex
CREATE INDEX "PGComplaint_residentId_idx" ON "PGComplaint"("residentId");

-- CreateIndex
CREATE INDEX "PGMaintenanceTask_businessId_status_idx" ON "PGMaintenanceTask"("businessId", "status");

-- CreateIndex
CREATE INDEX "PGVendor_businessId_isActive_idx" ON "PGVendor"("businessId", "isActive");

-- CreateIndex
CREATE INDEX "PGExpense_businessId_expenseDate_idx" ON "PGExpense"("businessId", "expenseDate");

-- CreateIndex
CREATE INDEX "PGAnnouncement_businessId_isRule_idx" ON "PGAnnouncement"("businessId", "isRule");

-- CreateIndex
CREATE UNIQUE INDEX "MessCustomer_customerCode_key" ON "MessCustomer"("customerCode");

-- CreateIndex
CREATE UNIQUE INDEX "MessCustomer_applicationId_key" ON "MessCustomer"("applicationId");

-- CreateIndex
CREATE INDEX "MessCustomer_businessId_status_idx" ON "MessCustomer"("businessId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "MessCustomer_businessId_userId_key" ON "MessCustomer"("businessId", "userId");

-- CreateIndex
CREATE INDEX "MessMealPlan_businessId_isActive_idx" ON "MessMealPlan"("businessId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "MessSubscription_subscriptionCode_key" ON "MessSubscription"("subscriptionCode");

-- CreateIndex
CREATE INDEX "MessSubscription_businessId_status_idx" ON "MessSubscription"("businessId", "status");

-- CreateIndex
CREATE INDEX "MessSubscription_customerId_status_idx" ON "MessSubscription"("customerId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "MessSubscriptionPayment_receiptNumber_key" ON "MessSubscriptionPayment"("receiptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "MessSubscriptionPayment_idempotencyKey_key" ON "MessSubscriptionPayment"("idempotencyKey");

-- CreateIndex
CREATE INDEX "MessSubscriptionPayment_businessId_paidAt_idx" ON "MessSubscriptionPayment"("businessId", "paidAt");

-- CreateIndex
CREATE INDEX "MessSubscriptionPayment_customerId_idx" ON "MessSubscriptionPayment"("customerId");

-- CreateIndex
CREATE INDEX "MessMenu_businessId_menuDate_idx" ON "MessMenu"("businessId", "menuDate");

-- CreateIndex
CREATE UNIQUE INDEX "MessMenu_businessId_menuDate_mealType_key" ON "MessMenu"("businessId", "menuDate", "mealType");

-- CreateIndex
CREATE INDEX "MessMenuItem_businessId_menuId_idx" ON "MessMenuItem"("businessId", "menuId");

-- CreateIndex
CREATE INDEX "MessMealAttendance_businessId_attendanceDate_mealType_idx" ON "MessMealAttendance"("businessId", "attendanceDate", "mealType");

-- CreateIndex
CREATE UNIQUE INDEX "MessMealAttendance_customerId_attendanceDate_mealType_key" ON "MessMealAttendance"("customerId", "attendanceDate", "mealType");

-- CreateIndex
CREATE INDEX "MessInventoryItem_businessId_idx" ON "MessInventoryItem"("businessId");

-- CreateIndex
CREATE UNIQUE INDEX "MessInventoryItem_businessId_itemName_key" ON "MessInventoryItem"("businessId", "itemName");

-- CreateIndex
CREATE INDEX "MessStockTransaction_businessId_createdAt_idx" ON "MessStockTransaction"("businessId", "createdAt");

-- CreateIndex
CREATE INDEX "MessStockTransaction_inventoryItemId_idx" ON "MessStockTransaction"("inventoryItemId");

-- CreateIndex
CREATE INDEX "MessVendor_businessId_isActive_idx" ON "MessVendor"("businessId", "isActive");

-- CreateIndex
CREATE INDEX "MessPurchase_businessId_purchaseDate_idx" ON "MessPurchase"("businessId", "purchaseDate");

-- CreateIndex
CREATE INDEX "MessKitchenTask_businessId_taskDate_status_idx" ON "MessKitchenTask"("businessId", "taskDate", "status");

-- CreateIndex
CREATE INDEX "MessFoodWastage_businessId_wastageDate_idx" ON "MessFoodWastage"("businessId", "wastageDate");

-- CreateIndex
CREATE INDEX "MessExpense_businessId_expenseDate_idx" ON "MessExpense"("businessId", "expenseDate");

-- CreateIndex
CREATE INDEX "MessFeedback_businessId_status_idx" ON "MessFeedback"("businessId", "status");

-- CreateIndex
CREATE INDEX "MessFeedback_customerId_idx" ON "MessFeedback"("customerId");

-- AddForeignKey
ALTER TABLE "OTPChallenge" ADD CONSTRAINT "OTPChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSession" ADD CONSTRAINT "UserSession_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Business" ADD CONSTRAINT "Business_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RolePermission" ADD CONSTRAINT "RolePermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessMembership" ADD CONSTRAINT "BusinessMembership_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessMembership" ADD CONSTRAINT "BusinessMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessMembership" ADD CONSTRAINT "BusinessMembership_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessMembership" ADD CONSTRAINT "BusinessMembership_invitedByUserId_fkey" FOREIGN KEY ("invitedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessMembership" ADD CONSTRAINT "BusinessMembership_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipPermission" ADD CONSTRAINT "MembershipPermission_membershipId_fkey" FOREIGN KEY ("membershipId") REFERENCES "BusinessMembership"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipPermission" ADD CONSTRAINT "MembershipPermission_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES "Permission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipPermission" ADD CONSTRAINT "MembershipPermission_grantedByUserId_fkey" FOREIGN KEY ("grantedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffInvitation" ADD CONSTRAINT "StaffInvitation_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffInvitation" ADD CONSTRAINT "StaffInvitation_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffInvitation" ADD CONSTRAINT "StaffInvitation_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffInvitation" ADD CONSTRAINT "StaffInvitation_claimedByUserId_fkey" FOREIGN KEY ("claimedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffInvitation" ADD CONSTRAINT "StaffInvitation_approvedByUserId_fkey" FOREIGN KEY ("approvedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessAccessRequest" ADD CONSTRAINT "BusinessAccessRequest_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessAccessRequest" ADD CONSTRAINT "BusinessAccessRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BusinessAccessRequest" ADD CONSTRAINT "BusinessAccessRequest_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistrationToken" ADD CONSTRAINT "RegistrationToken_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistrationToken" ADD CONSTRAINT "RegistrationToken_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistrationApplication" ADD CONSTRAINT "RegistrationApplication_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistrationApplication" ADD CONSTRAINT "RegistrationApplication_applicantUserId_fkey" FOREIGN KEY ("applicantUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistrationApplication" ADD CONSTRAINT "RegistrationApplication_registrationTokenId_fkey" FOREIGN KEY ("registrationTokenId") REFERENCES "RegistrationToken"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RegistrationApplication" ADD CONSTRAINT "RegistrationApplication_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentMetadata" ADD CONSTRAINT "DocumentMetadata_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentMetadata" ADD CONSTRAINT "DocumentMetadata_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentMetadata" ADD CONSTRAINT "DocumentMetadata_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "RegistrationApplication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentMetadata" ADD CONSTRAINT "DocumentMetadata_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "PGResident"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentMetadata" ADD CONSTRAINT "DocumentMetadata_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "MessCustomer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Notification" ADD CONSTRAINT "Notification_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGProperty" ADD CONSTRAINT "PGProperty_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGFloor" ADD CONSTRAINT "PGFloor_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGFloor" ADD CONSTRAINT "PGFloor_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "PGProperty"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGFacility" ADD CONSTRAINT "PGFacility_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGFacility" ADD CONSTRAINT "PGFacility_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "PGProperty"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGFacility" ADD CONSTRAINT "PGFacility_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "PGFloor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGRoom" ADD CONSTRAINT "PGRoom_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGRoom" ADD CONSTRAINT "PGRoom_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "PGProperty"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGRoom" ADD CONSTRAINT "PGRoom_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "PGFloor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGBed" ADD CONSTRAINT "PGBed_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGBed" ADD CONSTRAINT "PGBed_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "PGRoom"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGResident" ADD CONSTRAINT "PGResident_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGResident" ADD CONSTRAINT "PGResident_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGResident" ADD CONSTRAINT "PGResident_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "RegistrationApplication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGRoomAllocation" ADD CONSTRAINT "PGRoomAllocation_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGRoomAllocation" ADD CONSTRAINT "PGRoomAllocation_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "PGResident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGRoomAllocation" ADD CONSTRAINT "PGRoomAllocation_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "PGRoom"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGRoomAllocation" ADD CONSTRAINT "PGRoomAllocation_bedId_fkey" FOREIGN KEY ("bedId") REFERENCES "PGBed"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGInvoice" ADD CONSTRAINT "PGInvoice_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGInvoice" ADD CONSTRAINT "PGInvoice_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "PGResident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGPayment" ADD CONSTRAINT "PGPayment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGPayment" ADD CONSTRAINT "PGPayment_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "PGResident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGPayment" ADD CONSTRAINT "PGPayment_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES "PGInvoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGAttendance" ADD CONSTRAINT "PGAttendance_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGAttendance" ADD CONSTRAINT "PGAttendance_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "PGResident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGLeaveRequest" ADD CONSTRAINT "PGLeaveRequest_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGLeaveRequest" ADD CONSTRAINT "PGLeaveRequest_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "PGResident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGComplaint" ADD CONSTRAINT "PGComplaint_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGComplaint" ADD CONSTRAINT "PGComplaint_residentId_fkey" FOREIGN KEY ("residentId") REFERENCES "PGResident"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGMaintenanceTask" ADD CONSTRAINT "PGMaintenanceTask_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGMaintenanceTask" ADD CONSTRAINT "PGMaintenanceTask_propertyId_fkey" FOREIGN KEY ("propertyId") REFERENCES "PGProperty"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGMaintenanceTask" ADD CONSTRAINT "PGMaintenanceTask_floorId_fkey" FOREIGN KEY ("floorId") REFERENCES "PGFloor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGMaintenanceTask" ADD CONSTRAINT "PGMaintenanceTask_roomId_fkey" FOREIGN KEY ("roomId") REFERENCES "PGRoom"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGMaintenanceTask" ADD CONSTRAINT "PGMaintenanceTask_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "PGVendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGVendor" ADD CONSTRAINT "PGVendor_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGExpense" ADD CONSTRAINT "PGExpense_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGExpense" ADD CONSTRAINT "PGExpense_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "PGVendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PGAnnouncement" ADD CONSTRAINT "PGAnnouncement_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessCustomer" ADD CONSTRAINT "MessCustomer_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessCustomer" ADD CONSTRAINT "MessCustomer_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessCustomer" ADD CONSTRAINT "MessCustomer_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "RegistrationApplication"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessMealPlan" ADD CONSTRAINT "MessMealPlan_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessSubscription" ADD CONSTRAINT "MessSubscription_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessSubscription" ADD CONSTRAINT "MessSubscription_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "MessCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessSubscription" ADD CONSTRAINT "MessSubscription_mealPlanId_fkey" FOREIGN KEY ("mealPlanId") REFERENCES "MessMealPlan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessSubscriptionPayment" ADD CONSTRAINT "MessSubscriptionPayment_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessSubscriptionPayment" ADD CONSTRAINT "MessSubscriptionPayment_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "MessCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessSubscriptionPayment" ADD CONSTRAINT "MessSubscriptionPayment_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "MessSubscription"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessMenu" ADD CONSTRAINT "MessMenu_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessMenuItem" ADD CONSTRAINT "MessMenuItem_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessMenuItem" ADD CONSTRAINT "MessMenuItem_menuId_fkey" FOREIGN KEY ("menuId") REFERENCES "MessMenu"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessMealAttendance" ADD CONSTRAINT "MessMealAttendance_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessMealAttendance" ADD CONSTRAINT "MessMealAttendance_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "MessCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessMealAttendance" ADD CONSTRAINT "MessMealAttendance_subscriptionId_fkey" FOREIGN KEY ("subscriptionId") REFERENCES "MessSubscription"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessInventoryItem" ADD CONSTRAINT "MessInventoryItem_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessStockTransaction" ADD CONSTRAINT "MessStockTransaction_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessStockTransaction" ADD CONSTRAINT "MessStockTransaction_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "MessInventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessVendor" ADD CONSTRAINT "MessVendor_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessPurchase" ADD CONSTRAINT "MessPurchase_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessPurchase" ADD CONSTRAINT "MessPurchase_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "MessVendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessKitchenTask" ADD CONSTRAINT "MessKitchenTask_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessFoodWastage" ADD CONSTRAINT "MessFoodWastage_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessExpense" ADD CONSTRAINT "MessExpense_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessExpense" ADD CONSTRAINT "MessExpense_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "MessVendor"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessFeedback" ADD CONSTRAINT "MessFeedback_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MessFeedback" ADD CONSTRAINT "MessFeedback_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "MessCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

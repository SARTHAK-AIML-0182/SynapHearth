# Platform Architecture & Security Design

## 1. Multi-Business Modular Architecture

The platform is organized as a TypeScript monorepo:

- `apps/web`: Next.js App Router frontend with Tailwind CSS, React Hook Form, and Zod validation.
- `apps/api`: NestJS REST API with JWT access tokens, rotating HttpOnly refresh tokens, server-side RBAC, and business-level isolation.
- `packages/types`: Shared domain enums, RBAC permission catalogs, and DTO interfaces.
- `packages/validation`: Shared Zod validation schemas used by both frontend forms and backend `ZodValidationPipe`.
- `packages/shared`: Extensible `BUSINESS_CATEGORY_REGISTRY`, decimal-safe minor-unit currency arithmetic, and pagination utilities.
- `prisma`: Normalized PostgreSQL schema, migrations, and idempotent seed script.

## 2. Business Isolation & Access Control

Every business-scoped record carries a non-null `businessId` foreign key. Protected endpoints under `/api/v1/businesses/:businessId/...` pass through:

1. `JwtAuthGuard`: Verifies Bearer access token signature, checks session revocation in Redis and PostgreSQL (`UserSession`), and verifies `User.status === 'ACTIVE'` and `mobileVerified === true`.
2. `BusinessAccessGuard`: Loads the authenticated user's `ACTIVE` `BusinessMembership` for the requested `:businessId`, resolves role permissions + membership-specific permissions, enforces `@RequireRoles(...)` and `@RequirePermissions(...)`, and attaches `BusinessContext`.

## 3. Extensibility for Future Business Categories

Adding Hotels, Supermarkets, Retail Shops, or Restaurants requires:
1. Adding the category metadata to `BUSINESS_CATEGORY_REGISTRY` in `packages/shared`.
2. Defining category-specific `RoleCode` / `Permission` entries in `prisma/seed.ts`.
3. Adding domain tables tied to `businessId` without modifying core `User`, `Business`, `BusinessMembership`, `OTPChallenge`, `UserSession`, `RegistrationToken`, `DocumentMetadata`, `Notification`, or `AuditLog` models.

## 4. Security Controls

- **Passwords & OTPs**: Scrypt password hashing with per-user 16-byte random salt; HMAC-SHA256 hashed OTP challenges with attempt limits and TTL. OTPs are never logged.
- **Session Rotation**: Refresh tokens stored in HttpOnly cookies, hashed in `UserSession`. Reuse of a rotated refresh token triggers automatic revocation of the user's active sessions and records an `AuditLog` security event.
- **QR Onboarding**: Registration QR codes embed only cryptographically random opaque tokens (hashed with HMAC-SHA256 in `RegistrationToken`). Separate token scopes (`PG_REGISTRATION`, `MESS_REGISTRATION`, `PG_ATTENDANCE`, `MESS_ATTENDANCE`) prevent token cross-use.
- **Private Documents**: Uploaded files are validated for MIME type and size, hashed with SHA-256, stored outside public web roots, and served only via 2-minute HMAC-signed download URLs after verifying business/owner authorization.
- **Financial & Allocation Integrity**: Currency calculations operate in integer minor units (paise). Completed payments are immutable (corrections/refunds create explicit reversal records), duplicate payments are blocked by `idempotencyKey`, and room/bed allocations run inside database transactions with active-allocation uniqueness guards.

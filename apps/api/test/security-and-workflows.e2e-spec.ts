import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

describe('Multi-Business Security & Operational E2E Workflows', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  let pgBusinessId: string;
  let messBusinessId: string;
  let pgOwnerToken: string;
  let messOwnerToken: string;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.use(cookieParser());
    app.setGlobalPrefix('api/v1');
    await app.init();

    prisma = app.get(PrismaService);

    const pgBiz = await prisma.business.findUniqueOrThrow({
      where: { slug: 'ashiyana-space-premium-pg' },
    });
    const messBiz = await prisma.business.findUniqueOrThrow({
      where: { slug: 'suhani-kitchen' },
    });
    pgBusinessId = pgBiz.id;
    messBusinessId = messBiz.id;

    // Sign in seeded dev owners
    const devPw = process.env.DEV_SEED_PASSWORD || 'DevOnly!Pass2026';
    const pgLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'dev.pg.owner@ashiyana.local', password: devPw })
      .expect(200);
    pgOwnerToken = pgLogin.body.accessToken;

    const messLogin = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: 'dev.mess.owner@suhani.local', password: devPw })
      .expect(200);
    messOwnerToken = messLogin.body.accessToken;
  });

  afterAll(async () => {
    await app.close();
  });

  it('verifies seeded PG property has exact rooms, balcony designations, Main Office facility, and Terrace Mess location', async () => {
    const roomsRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/rooms?limit=100`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .expect(200);

    const rooms = roomsRes.body.items;
    expect(rooms.length).toBe(32); // 001-004 + 101-107 + 201-207 + 301-307 + 401-407
    const roomNumbers = rooms.map((r: any) => r.roomNumber);
    expect(roomNumbers).toContain('001');
    expect(roomNumbers).toContain('103');
    expect(roomNumbers).toContain('407');
    expect(roomNumbers).not.toContain('Main Office');

    const balconyRooms = rooms.filter((r: any) => r.hasBalcony).map((r: any) => r.roomNumber);
    expect(balconyRooms).toEqual([
      '103', '104', '105', '106', '107',
      '203', '204', '205', '206', '207',
      '303', '304', '305', '306', '307',
      '403', '404', '405', '406', '407',
    ]);

    const floorsRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/floors`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .expect(200);

    expect(floorsRes.body.floors.length).toBe(6);
    const terrace = floorsRes.body.floors.find((f: any) => f.isTerrace);
    expect(terrace.name).toContain('Fifth Floor');
    expect(terrace._count.rooms).toBe(0);

    const facilityTypes = floorsRes.body.facilities.map((f: any) => f.facilityType);
    expect(facilityTypes).toContain('MAIN_OFFICE');
    expect(facilityTypes).toContain('LIFT');
    expect(facilityTypes).toContain('WATER_COOLER');
    expect(facilityTypes).toContain('TERRACE_MESS');
    expect(facilityTypes).toContain('OPEN_TERRACE');
  });

  it('rejects cross-business access (PG owner cannot access Mess, Mess owner cannot access PG)', async () => {
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${messBusinessId}/mess/dashboard`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/dashboard`)
      .set('Authorization', `Bearer ${messOwnerToken}`)
      .expect(403);
  });

  it('enforces OTP activation, owner request approval, staff restrictions, QR onboarding, double-allocation prevention, and resident/customer isolation', async () => {
    const suffix = Date.now().toString().slice(-6);
    const res1Mobile = `+919811${suffix}`;
    const res2Mobile = `+919822${suffix}`;
    const staffMobile = `+919833${suffix}`;

    // 1. Register Resident 1 -> stays PENDING_OTP, cannot login before OTP
    const reg1 = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Resident One',
        mobileNumber: res1Mobile,
        email: `res1.${suffix}@example.test`,
        address: 'Pune Street 1',
        dateOfBirth: '2002-01-10',
        password: 'Password123',
      })
      .expect(201);

    expect(reg1.body.status).toBe('PENDING_OTP');
    expect(reg1.body.otp.otpMode).toBe('DEV_MOCK_NOT_REAL_SMS');

    await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: res1Mobile, password: 'Password123' })
      .expect(403);

    const otp1Verify = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({
        mobileNumber: res1Mobile,
        otpCode: reg1.body.otp.devOtpPreview,
        purpose: 'ACCOUNT_VERIFICATION',
      })
      .expect(200);
    const res1Token = otp1Verify.body.accessToken;
    expect(res1Token).toBeTruthy();

    // 2. Owner access request on existing business stays PENDING (never instant owner!)
    const ownerReq = await request(app.getHttpServer())
      .post('/api/v1/onboarding/owner/register')
      .set('Authorization', `Bearer ${res1Token}`)
      .send({
        categoryCode: 'PG',
        mode: 'REQUEST_ACCESS',
        businessId: pgBusinessId,
        notes: 'Testing unauthorized instant owner prevention',
      })
      .expect(201);
    expect(ownerReq.body.status).toBe('PENDING_OWNER_AUTHORIZATION');

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/dashboard`)
      .set('Authorization', `Bearer ${res1Token}`)
      .expect(403);

    // 3. Configure a bed in Room 103
    const roomsRes = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/rooms?search=103`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .expect(200);
    const room103 = roomsRes.body.items[0];

    const bedRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/beds`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({ roomId: room103.id, bedCode: `103-A-${suffix}`, monthlyRent: '9500.00' })
      .expect(201);
    const bedId = bedRes.body.id;

    // 4. Generate PG QR token & submit PG registration as Resident 1
    const qrCreate = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/qr`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({ scope: 'PG_REGISTRATION', label: `Test QR ${suffix}` })
      .expect(201);

    const qrResolve = await request(app.getHttpServer())
      .get(`/api/v1/qr/resolve/${encodeURIComponent(qrCreate.body.rawToken)}`)
      .expect(200);
    expect(qrResolve.body.business.id).toBe(pgBusinessId);

    const pgApply = await request(app.getHttpServer())
      .post('/api/v1/onboarding/pg/apply')
      .set('Authorization', `Bearer ${res1Token}`)
      .send({
        businessId: pgBusinessId,
        qrToken: qrCreate.body.rawToken,
        fullName: 'Resident One',
        dateOfBirth: '2002-01-10',
        mobileNumber: res1Mobile,
        permanentAddress: 'Pune Street 1',
        city: 'Pune',
        state: 'Maharashtra',
        pinCode: '411001',
        emergencyContactName: 'Parent One',
        emergencyContactNumber: '+919800000001',
        emergencyRelationship: 'Parent',
        occupantType: 'STUDENT',
        collegeName: 'COEP',
        joiningDate: '2026-08-01',
        acceptedPgRules: true,
        acceptedPrivacyPolicy: true,
        confirmedAccuracy: true,
      })
      .expect(201);
    expect(pgApply.body.status).toBe('PENDING');

    // Approve Resident 1 and allocate bed 103-A
    const approveRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/registrations/${pgApply.body.applicationId}/review`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({
        action: 'APPROVE',
        roomId: room103.id,
        bedId,
        monthlyRent: '9500.00',
        securityDeposit: '10000.00',
      })
      .expect(201);
    const resident1Id = approveRes.body.resident.id;

    // 5. Register & approve Resident 2, verify double allocation of SAME bed fails with 409!
    const reg2 = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Resident Two',
        mobileNumber: res2Mobile,
        email: `res2.${suffix}@example.test`,
        address: 'Pune Street 2',
        age: 22,
        password: 'Password123',
      })
      .expect(201);

    const otp2Verify = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({
        mobileNumber: res2Mobile,
        otpCode: reg2.body.otp.devOtpPreview,
        purpose: 'ACCOUNT_VERIFICATION',
      })
      .expect(200);
    const res2Token = otp2Verify.body.accessToken;

    const pgApply2 = await request(app.getHttpServer())
      .post('/api/v1/onboarding/pg/apply')
      .set('Authorization', `Bearer ${res2Token}`)
      .send({
        businessId: pgBusinessId,
        fullName: 'Resident Two',
        dateOfBirth: '2003-01-10',
        mobileNumber: res2Mobile,
        permanentAddress: 'Pune Street 2',
        city: 'Pune',
        state: 'Maharashtra',
        pinCode: '411001',
        emergencyContactName: 'Parent Two',
        emergencyContactNumber: '+919800000002',
        emergencyRelationship: 'Parent',
        occupantType: 'WORKING_PROFESSIONAL',
        companyName: 'Tech Corp',
        joiningDate: '2026-08-01',
        acceptedPgRules: true,
        acceptedPrivacyPolicy: true,
        confirmedAccuracy: true,
      })
      .expect(201);

    const approveRes2 = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/registrations/${pgApply2.body.applicationId}/review`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({ action: 'APPROVE' })
      .expect(201);

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/allocations`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({
        residentId: approveRes2.body.resident.id,
        roomId: room103.id,
        bedId, // already occupied by Resident 1!
        monthlyRent: '9500.00',
        securityDeposit: '10000.00',
        startDate: '2026-08-01',
      })
      .expect(409);

    // 6. Resident-to-resident & Resident-to-admin isolation checks
    const portal1 = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/portal/overview`)
      .set('Authorization', `Bearer ${res1Token}`)
      .expect(200);
    expect(portal1.body.resident.id).toBe(resident1Id);

    // Resident cannot access PG Owner dashboard endpoints
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/residents`)
      .set('Authorization', `Bearer ${res1Token}`)
      .expect(403);

    // 7. Invoices & Payments persistence + duplicate idempotency protection
    const invRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/invoices`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({
        residentId: resident1Id,
        billingMonth: '2026-08',
        dueDate: '2026-08-05',
        rentAmount: '9500.00',
      })
      .expect(201);

    const idemKey = `test-idem-${suffix}`;
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/payments`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({
        invoiceId: invRes.body.id,
        amount: '9500.00',
        method: 'UPI',
        referenceNumber: `UPI-${suffix}`,
        idempotencyKey: idemKey,
      })
      .expect(201);

    // Duplicate idempotencyKey rejected
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/payments`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({
        invoiceId: invRes.body.id,
        amount: '9500.00',
        method: 'UPI',
        referenceNumber: `UPI-${suffix}`,
        idempotencyKey: idemKey,
      })
      .expect(409);

    // 8. Staff invitation, pending status, and strict permission restriction
    const staffReg = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'PG Staff User',
        mobileNumber: staffMobile,
        email: `staff.${suffix}@example.test`,
        address: 'Staff Quarters',
        age: 28,
        password: 'Password123',
      })
      .expect(201);

    const staffOtp = await request(app.getHttpServer())
      .post('/api/v1/auth/otp/verify')
      .send({
        mobileNumber: staffMobile,
        otpCode: staffReg.body.otp.devOtpPreview,
        purpose: 'ACCOUNT_VERIFICATION',
      })
      .expect(200);
    const staffToken = staffOtp.body.accessToken;

    const inviteRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/staff/invitations`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({
        roleCode: 'PG_STAFF',
        staffTitle: 'Warden',
        permissions: ['pg.dashboard.view', 'pg.attendance.manage'],
        expiresInDays: 7,
      })
      .expect(201);

    const claimRes = await request(app.getHttpServer())
      .post('/api/v1/onboarding/staff/claim')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        categoryCode: 'PG',
        businessId: pgBusinessId,
        invitationCode: inviteRes.body.invitationCode,
      })
      .expect(201);
    expect(claimRes.body.status).toBe('PENDING');

    // Inactive staff cannot access PG dashboard before owner authorization
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/dashboard`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    // Owner authorizes staff with ONLY operational permissions (no financial reports, no staff admin)
    await request(app.getHttpServer())
      .patch(`/api/v1/businesses/${pgBusinessId}/pg/staff/${claimRes.body.membershipId}`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .send({
        status: 'ACTIVE',
        permissions: ['pg.dashboard.view', 'pg.attendance.view', 'pg.attendance.manage'],
      })
      .expect(200);

    // Authorized staff CAN view dashboard, CANNOT view financial reports or manage staff!
    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/dashboard`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(200);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/reports`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${pgBusinessId}/pg/staff`)
      .set('Authorization', `Bearer ${staffToken}`)
      .expect(403);

    // 9. Mess Meal Plan + Mess Registration + Approval + Customer isolation
    const planRes = await request(app.getHttpServer())
      .post(`/api/v1/businesses/${messBusinessId}/mess/meal-plans`)
      .set('Authorization', `Bearer ${messOwnerToken}`)
      .send({
        name: `Monthly Plan ${suffix}`,
        mealsIncluded: ['BREAKFAST', 'LUNCH', 'DINNER'],
        durationDays: 30,
        price: '3600.00',
      })
      .expect(201);

    const messApply = await request(app.getHttpServer())
      .post('/api/v1/onboarding/mess/apply')
      .set('Authorization', `Bearer ${res1Token}`)
      .send({
        businessId: messBusinessId,
        fullName: 'Resident One',
        mobileNumber: res1Mobile,
        mealPlanId: planRes.body.id,
        subscriptionStartDate: '2026-08-01',
        foodAllergies: 'Peanuts',
        allergyConsentGiven: true,
        acceptedSubscriptionTerms: true,
      })
      .expect(201);
    expect(messApply.body.status).toBe('PENDING');

    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${messBusinessId}/mess/registrations/${messApply.body.applicationId}/review`)
      .set('Authorization', `Bearer ${messOwnerToken}`)
      .send({ action: 'APPROVE', paymentVerified: true })
      .expect(201);

    // Customer 1 CAN access own mess portal; Resident 2 CANNOT access Mess portal!
    const messPortal1 = await request(app.getHttpServer())
      .get(`/api/v1/businesses/${messBusinessId}/mess/portal/overview`)
      .set('Authorization', `Bearer ${res1Token}`)
      .expect(200);
    expect(messPortal1.body.activeSubscription.status).toBe('ACTIVE');

    await request(app.getHttpServer())
      .get(`/api/v1/businesses/${messBusinessId}/mess/portal/overview`)
      .set('Authorization', `Bearer ${res2Token}`)
      .expect(403);

    // 10. QR Revocation blocks subsequent resolution
    await request(app.getHttpServer())
      .post(`/api/v1/businesses/${pgBusinessId}/pg/qr/${qrCreate.body.token.id}/revoke`)
      .set('Authorization', `Bearer ${pgOwnerToken}`)
      .expect(201);

    await request(app.getHttpServer())
      .get(`/api/v1/qr/resolve/${encodeURIComponent(qrCreate.body.rawToken)}`)
      .expect(404);

    // 11. Refresh token reuse detection revokes session
    const loginForRefresh = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ identifier: res2Mobile, password: 'Password123' })
      .expect(200);
    const initialCookies = loginForRefresh.headers['set-cookie'];

    const rotated = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookies)
      .expect(200);
    expect(rotated.body.accessToken).toBeTruthy();

    // Replaying the OLD refresh token must be rejected!
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Cookie', initialCookies)
      .expect(401);
  });
});

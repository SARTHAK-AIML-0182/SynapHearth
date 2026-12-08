import {
  BusinessCategoryCode,
  BusinessStatus,
  MembershipStatus,
  PGFacilityType,
  PGRoomType,
  RoleCode,
  UserStatus,
} from '@prisma/client';
import { PrismaClient } from '@prisma/client';
import * as crypto from 'crypto';

const prisma = new PrismaClient();

const PG_PERMISSION_DEFS: Array<{ code: string; groupName: string; name: string; description: string }> = [
  { code: 'pg.dashboard.view', groupName: 'Operational', name: 'View PG Dashboard', description: 'View PG dashboard summary' },
  { code: 'pg.business.manage', groupName: 'Administration', name: 'Manage PG Business', description: 'Update PG business profile' },
  { code: 'pg.properties.manage', groupName: 'Property', name: 'Manage Properties', description: 'Create and edit PG properties' },
  { code: 'pg.floors.manage', groupName: 'Property', name: 'Manage Floors & Facilities', description: 'Manage floors and building facilities' },
  { code: 'pg.rooms.view', groupName: 'Operational', name: 'View Rooms & Beds', description: 'View room and bed availability' },
  { code: 'pg.rooms.manage', groupName: 'Property', name: 'Manage Rooms', description: 'Create, update, and archive rooms' },
  { code: 'pg.beds.manage', groupName: 'Property', name: 'Manage Beds', description: 'Configure room bed capacity and individual beds' },
  { code: 'pg.registrations.view', groupName: 'Operational', name: 'View Student Registrations', description: 'View pending resident applications' },
  { code: 'pg.registrations.review', groupName: 'Administration', name: 'Review Student Registrations', description: 'Approve, reject, or request corrections' },
  { code: 'pg.residents.view', groupName: 'Operational', name: 'View Residents', description: 'View resident directory' },
  { code: 'pg.residents.manage', groupName: 'Operational', name: 'Manage Residents', description: 'Edit resident operational status' },
  { code: 'pg.residents.documents.view', groupName: 'Sensitive', name: 'View Resident Documents', description: 'Download private resident documents' },
  { code: 'pg.allocations.manage', groupName: 'Administration', name: 'Manage Room Allocations', description: 'Allocate and vacate rooms and beds' },
  { code: 'pg.attendance.view', groupName: 'Operational', name: 'View Attendance', description: 'View resident attendance logs' },
  { code: 'pg.attendance.manage', groupName: 'Operational', name: 'Manage Attendance', description: 'Mark resident attendance' },
  { code: 'pg.leave.view', groupName: 'Operational', name: 'View Leave Requests', description: 'View resident leave requests' },
  { code: 'pg.leave.manage', groupName: 'Operational', name: 'Process Leave Requests', description: 'Approve or reject leave requests' },
  { code: 'pg.invoices.view', groupName: 'Financial', name: 'View Invoices', description: 'View resident rent invoices' },
  { code: 'pg.invoices.manage', groupName: 'Financial', name: 'Manage Invoices', description: 'Create and manage rent invoices' },
  { code: 'pg.payments.view', groupName: 'Financial', name: 'View Payments', description: 'View rent payment history' },
  { code: 'pg.payments.manage', groupName: 'Financial', name: 'Record Payments', description: 'Record payments and corrections' },
  { code: 'pg.complaints.view', groupName: 'Operational', name: 'View Complaints', description: 'View resident complaints' },
  { code: 'pg.complaints.manage', groupName: 'Operational', name: 'Manage Complaints', description: 'Assign and resolve complaints' },
  { code: 'pg.maintenance.view', groupName: 'Operational', name: 'View Maintenance', description: 'View maintenance tasks' },
  { code: 'pg.maintenance.manage', groupName: 'Operational', name: 'Manage Maintenance', description: 'Assign and complete maintenance tasks' },
  { code: 'pg.staff.manage', groupName: 'Administration', name: 'Manage Staff', description: 'Invite, authorize, and configure staff permissions' },
  { code: 'pg.expenses.view', groupName: 'Financial', name: 'View Expenses', description: 'View PG operational expenses' },
  { code: 'pg.expenses.manage', groupName: 'Financial', name: 'Manage Expenses', description: 'Record PG operational expenses' },
  { code: 'pg.vendors.manage', groupName: 'Administration', name: 'Manage Vendors', description: 'Manage PG vendors' },
  { code: 'pg.reports.view', groupName: 'Financial', name: 'View Reports & Analytics', description: 'Access PG occupancy and financial reports' },
  { code: 'pg.qr.manage', groupName: 'Administration', name: 'Manage Registration QR', description: 'Generate, revoke, and print PG QR tokens' },
  { code: 'pg.settings.manage', groupName: 'Administration', name: 'Manage Settings', description: 'Configure PG business settings and rules' },
];

const MESS_PERMISSION_DEFS: Array<{ code: string; groupName: string; name: string; description: string }> = [
  { code: 'mess.dashboard.view', groupName: 'Operational', name: 'View Mess Dashboard', description: 'View mess operational summary' },
  { code: 'mess.business.manage', groupName: 'Administration', name: 'Manage Mess Business', description: 'Update mess business profile' },
  { code: 'mess.registrations.view', groupName: 'Operational', name: 'View Customer Registrations', description: 'View pending mess customer registrations' },
  { code: 'mess.registrations.review', groupName: 'Administration', name: 'Review Customer Registrations', description: 'Approve, reject, or request corrections' },
  { code: 'mess.customers.view', groupName: 'Operational', name: 'View Customers', description: 'View mess customer list' },
  { code: 'mess.customers.manage', groupName: 'Administration', name: 'Manage Customers', description: 'Update customer records and status' },
  { code: 'mess.meal_plans.manage', groupName: 'Administration', name: 'Manage Meal Plans', description: 'Create and update meal plans' },
  { code: 'mess.subscriptions.view', groupName: 'Operational', name: 'View Subscriptions', description: 'View customer subscriptions' },
  { code: 'mess.subscriptions.manage', groupName: 'Administration', name: 'Manage Subscriptions', description: 'Create, activate, and cancel subscriptions' },
  { code: 'mess.menus.view', groupName: 'Operational', name: 'View Menus', description: 'View daily and weekly menus' },
  { code: 'mess.menus.manage', groupName: 'Operational', name: 'Manage Menus', description: 'Create and update meal menus' },
  { code: 'mess.attendance.view', groupName: 'Operational', name: 'View Meal Attendance', description: 'View customer meal attendance' },
  { code: 'mess.attendance.manage', groupName: 'Operational', name: 'Mark Meal Attendance', description: 'Record daily meal attendance' },
  { code: 'mess.inventory.view', groupName: 'Operational', name: 'View Inventory', description: 'View kitchen stock levels' },
  { code: 'mess.inventory.manage', groupName: 'Operational', name: 'Manage Inventory', description: 'Create and update inventory items' },
  { code: 'mess.stock.manage', groupName: 'Operational', name: 'Manage Stock Transactions', description: 'Record stock IN/OUT/ADJUSTMENT' },
  { code: 'mess.purchases.manage', groupName: 'Financial', name: 'Manage Purchases', description: 'Record supplier purchases' },
  { code: 'mess.vendors.manage', groupName: 'Administration', name: 'Manage Vendors', description: 'Manage mess vendors' },
  { code: 'mess.kitchen.manage', groupName: 'Operational', name: 'Manage Kitchen Operations', description: 'Manage kitchen prep & hygiene tasks' },
  { code: 'mess.wastage.manage', groupName: 'Operational', name: 'Manage Food Wastage', description: 'Record and monitor food wastage' },
  { code: 'mess.staff.manage', groupName: 'Administration', name: 'Manage Staff', description: 'Invite, authorize, and configure mess staff permissions' },
  { code: 'mess.expenses.view', groupName: 'Financial', name: 'View Expenses', description: 'View mess expenses' },
  { code: 'mess.expenses.manage', groupName: 'Financial', name: 'Manage Expenses', description: 'Record mess expenses' },
  { code: 'mess.reports.view', groupName: 'Financial', name: 'View Reports & Analytics', description: 'Access mess financial and wastage reports' },
  { code: 'mess.qr.manage', groupName: 'Administration', name: 'Manage Registration QR', description: 'Generate, revoke, and print Mess QR tokens' },
  { code: 'mess.settings.manage', groupName: 'Administration', name: 'Manage Settings', description: 'Configure mess settings' },
];

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

function hashToken(rawToken: string, pepper: string): string {
  return crypto.createHmac('sha256', pepper).update(rawToken).digest('hex');
}

async function seedRolesAndPermissions() {
  const roles = [
    { code: RoleCode.PLATFORM_ADMIN, name: 'Platform Administrator', categoryCode: null, description: 'Verifies new business ownership requests' },
    { code: RoleCode.PG_OWNER, name: 'PG Owner', categoryCode: BusinessCategoryCode.PG, description: 'Full control over owned PG business' },
    { code: RoleCode.PG_STAFF, name: 'PG Staff', categoryCode: BusinessCategoryCode.PG, description: 'Permission-restricted PG staff member' },
    { code: RoleCode.PG_RESIDENT, name: 'PG Resident', categoryCode: BusinessCategoryCode.PG, description: 'PG resident portal access to own records' },
    { code: RoleCode.MESS_OWNER, name: 'Mess Owner', categoryCode: BusinessCategoryCode.MESS, description: 'Full control over owned Mess business' },
    { code: RoleCode.MESS_STAFF, name: 'Mess Staff', categoryCode: BusinessCategoryCode.MESS, description: 'Permission-restricted Mess staff member' },
    { code: RoleCode.MESS_CUSTOMER, name: 'Mess Customer', categoryCode: BusinessCategoryCode.MESS, description: 'Mess customer portal access to own records' },
  ];

  for (const r of roles) {
    await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, categoryCode: r.categoryCode, description: r.description },
      create: r,
    });
  }

  for (const p of PG_PERMISSION_DEFS) {
    await prisma.permission.upsert({
      where: { code: p.code },
      update: { categoryCode: BusinessCategoryCode.PG, groupName: p.groupName, name: p.name, description: p.description },
      create: { ...p, categoryCode: BusinessCategoryCode.PG },
    });
  }

  for (const p of MESS_PERMISSION_DEFS) {
    await prisma.permission.upsert({
      where: { code: p.code },
      update: { categoryCode: BusinessCategoryCode.MESS, groupName: p.groupName, name: p.name, description: p.description },
      create: { ...p, categoryCode: BusinessCategoryCode.MESS },
    });
  }

  const pgOwnerRole = await prisma.role.findUniqueOrThrow({ where: { code: RoleCode.PG_OWNER } });
  const messOwnerRole = await prisma.role.findUniqueOrThrow({ where: { code: RoleCode.MESS_OWNER } });
  const allPgPerms = await prisma.permission.findMany({ where: { categoryCode: BusinessCategoryCode.PG } });
  const allMessPerms = await prisma.permission.findMany({ where: { categoryCode: BusinessCategoryCode.MESS } });

  for (const perm of allPgPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: pgOwnerRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: pgOwnerRole.id, permissionId: perm.id },
    });
  }

  for (const perm of allMessPerms) {
    await prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId: messOwnerRole.id, permissionId: perm.id } },
      update: {},
      create: { roleId: messOwnerRole.id, permissionId: perm.id },
    });
  }
}

async function seedBusinessesAndPropertyStructure() {
  // 1. Business 1: Ashiyana Space – Premium PG
  const pgBusiness = await prisma.business.upsert({
    where: { slug: 'ashiyana-space-premium-pg' },
    update: {
      name: 'Ashiyana Space – Premium PG',
      status: BusinessStatus.ACTIVE,
      categoryCode: BusinessCategoryCode.PG,
    },
    create: {
      categoryCode: BusinessCategoryCode.PG,
      name: 'Ashiyana Space – Premium PG',
      slug: 'ashiyana-space-premium-pg',
      status: BusinessStatus.ACTIVE,
      address: 'Ashiyana Space Building, Main Campus Road',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411001',
      contactPhone: '+910000000001',
      contactEmail: 'contact@ashiyanaspace.local',
      description: 'Premium residential PG accommodation with Ground to Fourth Floor residential wings and Fifth Floor terrace facilities.',
      rulesText: '1. Maintain quiet hours after 10:30 PM.\n2. Visitors require prior registration at Main Office.\n3. Keep rooms and common water cooler areas clean.\n4. Rent invoices are due by the 5th of every month.',
      settingsJson: {
        currency: 'INR',
        attendanceTrackingEnabled: true,
        qrRegistrationEnabled: true,
      },
    },
  });

  // 2. Business 2: Suhani Kitchen (Independent Mess entity located at Fifth Floor / Terrace)
  const messBusiness = await prisma.business.upsert({
    where: { slug: 'suhani-kitchen' },
    update: {
      name: 'Suhani Kitchen',
      status: BusinessStatus.ACTIVE,
      categoryCode: BusinessCategoryCode.MESS,
      physicalLocationRef: 'Fifth Floor / Terrace, Ashiyana Space – Premium PG',
    },
    create: {
      categoryCode: BusinessCategoryCode.MESS,
      name: 'Suhani Kitchen',
      slug: 'suhani-kitchen',
      status: BusinessStatus.ACTIVE,
      address: 'Fifth Floor / Terrace, Ashiyana Space Building, Main Campus Road',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411001',
      contactPhone: '+910000000002',
      contactEmail: 'contact@suhanikitchen.local',
      physicalLocationRef: 'Fifth Floor / Terrace, Ashiyana Space – Premium PG',
      description: 'Independent hygienic mess & dining service operating from the Fifth Floor / Terrace of Ashiyana Space.',
      rulesText: '1. Meal timings must be respected.\n2. Disclose food allergies during registration.\n3. Active subscription is required for daily meal check-in.',
      settingsJson: {
        currency: 'INR',
        mealTypes: ['BREAKFAST', 'LUNCH', 'EVENING_SNACKS', 'DINNER'],
        qrRegistrationEnabled: true,
      },
    },
  });

  // 3. Seed PG Property & Floors/Rooms/Facilities for Ashiyana Space – Premium PG
  let property = await prisma.pGProperty.findFirst({
    where: { businessId: pgBusiness.id, name: 'Ashiyana Space Main Building' },
  });

  if (!property) {
    property = await prisma.pGProperty.create({
      data: {
        businessId: pgBusiness.id,
        name: 'Ashiyana Space Main Building',
        address: pgBusiness.address,
        description: '5-level residential PG building with Ground Floor Main Office, Lift (Ground to Fourth Floor), Water Coolers (Ground & Second Floor), and Fifth Floor Terrace with Suhani Kitchen Mess.',
        facilitiesSummary: 'Lift (Ground–4th), Main Office (Ground), Water Coolers (Ground & 2nd), Terrace Mess (5th), Open Terrace (5th)',
      },
    });
  }

  const floorSpecs = [
    { floorNumber: 0, name: 'Ground Floor', isTerrace: false, notes: 'Rooms 001–004, Main Office, Water Cooler, Lift Access' },
    { floorNumber: 1, name: 'First Floor', isTerrace: false, notes: 'Rooms 101–107 (103–107 Balcony Rooms)' },
    { floorNumber: 2, name: 'Second Floor', isTerrace: false, notes: 'Rooms 201–207 (203–207 Balcony Rooms), Water Cooler' },
    { floorNumber: 3, name: 'Third Floor', isTerrace: false, notes: 'Rooms 301–307 (303–307 Balcony Rooms)' },
    { floorNumber: 4, name: 'Fourth Floor', isTerrace: false, notes: 'Rooms 401–407 (403–407 Balcony Rooms)' },
    { floorNumber: 5, name: 'Fifth Floor / Terrace', isTerrace: true, notes: 'Suhani Kitchen Mess & Open Terrace Area (No residential rooms)' },
  ];

  const floorsByNumber = new Map<number, string>();
  for (const f of floorSpecs) {
    const floor = await prisma.pGFloor.upsert({
      where: { propertyId_floorNumber: { propertyId: property.id, floorNumber: f.floorNumber } },
      update: { name: f.name, isTerrace: f.isTerrace, notes: f.notes },
      create: {
        businessId: pgBusiness.id,
        propertyId: property.id,
        floorNumber: f.floorNumber,
        name: f.name,
        isTerrace: f.isTerrace,
        notes: f.notes,
      },
    });
    floorsByNumber.set(f.floorNumber, floor.id);
  }

  // Residential rooms (32 residential rooms; Main Office is a facility, Terrace has 0 rooms)
  // Capacities and rents are intentionally NULL so the owner configures them explicitly.
  const roomDefs: Array<{ floorNumber: number; roomNumber: string; hasBalcony: boolean }> = [
    // Ground Floor
    { floorNumber: 0, roomNumber: '001', hasBalcony: false },
    { floorNumber: 0, roomNumber: '002', hasBalcony: false },
    { floorNumber: 0, roomNumber: '003', hasBalcony: false },
    { floorNumber: 0, roomNumber: '004', hasBalcony: false },
    // First Floor
    { floorNumber: 1, roomNumber: '101', hasBalcony: false },
    { floorNumber: 1, roomNumber: '102', hasBalcony: false },
    { floorNumber: 1, roomNumber: '103', hasBalcony: true },
    { floorNumber: 1, roomNumber: '104', hasBalcony: true },
    { floorNumber: 1, roomNumber: '105', hasBalcony: true },
    { floorNumber: 1, roomNumber: '106', hasBalcony: true },
    { floorNumber: 1, roomNumber: '107', hasBalcony: true },
    // Second Floor
    { floorNumber: 2, roomNumber: '201', hasBalcony: false },
    { floorNumber: 2, roomNumber: '202', hasBalcony: false },
    { floorNumber: 2, roomNumber: '203', hasBalcony: true },
    { floorNumber: 2, roomNumber: '204', hasBalcony: true },
    { floorNumber: 2, roomNumber: '205', hasBalcony: true },
    { floorNumber: 2, roomNumber: '206', hasBalcony: true },
    { floorNumber: 2, roomNumber: '207', hasBalcony: true },
    // Third Floor
    { floorNumber: 3, roomNumber: '301', hasBalcony: false },
    { floorNumber: 3, roomNumber: '302', hasBalcony: false },
    { floorNumber: 3, roomNumber: '303', hasBalcony: true },
    { floorNumber: 3, roomNumber: '304', hasBalcony: true },
    { floorNumber: 3, roomNumber: '305', hasBalcony: true },
    { floorNumber: 3, roomNumber: '306', hasBalcony: true },
    { floorNumber: 3, roomNumber: '307', hasBalcony: true },
    // Fourth Floor
    { floorNumber: 4, roomNumber: '401', hasBalcony: false },
    { floorNumber: 4, roomNumber: '402', hasBalcony: false },
    { floorNumber: 4, roomNumber: '403', hasBalcony: true },
    { floorNumber: 4, roomNumber: '404', hasBalcony: true },
    { floorNumber: 4, roomNumber: '405', hasBalcony: true },
    { floorNumber: 4, roomNumber: '406', hasBalcony: true },
    { floorNumber: 4, roomNumber: '407', hasBalcony: true },
  ];

  for (const r of roomDefs) {
    const floorId = floorsByNumber.get(r.floorNumber)!;
    await prisma.pGRoom.upsert({
      where: { propertyId_roomNumber: { propertyId: property.id, roomNumber: r.roomNumber } },
      update: {
        floorId,
        hasBalcony: r.hasBalcony,
        roomType: r.hasBalcony ? PGRoomType.BALCONY : PGRoomType.STANDARD,
      },
      create: {
        businessId: pgBusiness.id,
        propertyId: property.id,
        floorId,
        roomNumber: r.roomNumber,
        roomType: r.hasBalcony ? PGRoomType.BALCONY : PGRoomType.STANDARD,
        hasBalcony: r.hasBalcony,
        configuredBedCapacity: null,
        defaultMonthlyRent: null,
        notes: r.hasBalcony ? 'Balcony Room (capacity & rent configured by owner)' : 'Standard Room (capacity & rent configured by owner)',
      },
    });
  }

  // Structured building facilities (NOT residential rooms!)
  const existingFacilities = await prisma.pGFacility.count({ where: { propertyId: property.id } });
  if (existingFacilities === 0) {
    await prisma.pGFacility.createMany({
      data: [
        {
          businessId: pgBusiness.id,
          propertyId: property.id,
          floorId: floorsByNumber.get(0)!,
          name: 'Main Office',
          facilityType: PGFacilityType.MAIN_OFFICE,
          description: 'Administrative reception and management office on the Ground Floor.',
          floorRange: 'Ground Floor',
        },
        {
          businessId: pgBusiness.id,
          propertyId: property.id,
          floorId: floorsByNumber.get(0)!,
          name: 'Water Cooler (Ground Floor)',
          facilityType: PGFacilityType.WATER_COOLER,
          description: 'Purified drinking water cooler located on Ground Floor.',
          floorRange: 'Ground Floor',
        },
        {
          businessId: pgBusiness.id,
          propertyId: property.id,
          floorId: floorsByNumber.get(2)!,
          name: 'Water Cooler (Second Floor)',
          facilityType: PGFacilityType.WATER_COOLER,
          description: 'Purified drinking water cooler located on Second Floor.',
          floorRange: 'Second Floor',
        },
        {
          businessId: pgBusiness.id,
          propertyId: property.id,
          floorId: null,
          name: 'Passenger Lift',
          facilityType: PGFacilityType.LIFT,
          description: 'Building elevator connecting Ground Floor to Fourth Floor.',
          floorRange: 'Ground Floor to Fourth Floor',
        },
        {
          businessId: pgBusiness.id,
          propertyId: property.id,
          floorId: floorsByNumber.get(5)!,
          name: 'Suhani Kitchen Mess',
          facilityType: PGFacilityType.TERRACE_MESS,
          description: 'Independent mess facility operated by Suhani Kitchen on the Fifth Floor / Terrace.',
          floorRange: 'Fifth Floor / Terrace',
        },
        {
          businessId: pgBusiness.id,
          propertyId: property.id,
          floorId: floorsByNumber.get(5)!,
          name: 'Open Terrace Area',
          facilityType: PGFacilityType.OPEN_TERRACE,
          description: 'Common open terrace recreation and drying area.',
          floorRange: 'Fifth Floor / Terrace',
        },
      ],
    });
  }

  return { pgBusiness, messBusiness };
}

async function seedDevOnlyAccounts(pgBusinessId: string, messBusinessId: string) {
  const allowDevSeed = process.env.ALLOW_DEV_SEED === 'true' && process.env.NODE_ENV !== 'production';
  if (!allowDevSeed) {
    console.log('Skipping dev-only demo accounts (ALLOW_DEV_SEED != true or NODE_ENV == production).');
    return;
  }

  const devPassword = process.env.DEV_SEED_PASSWORD || 'DevOnly!Pass2026';
  const passwordHash = hashPasswordScrypt(devPassword);

  const demoUsers = [
    {
      email: 'dev.admin@platform.local',
      mobileNumber: '+919000000000',
      fullName: 'Dev Platform Admin',
      address: 'Platform Administration Office',
      roleCode: RoleCode.PLATFORM_ADMIN,
      businessId: pgBusinessId,
    },
    {
      email: 'dev.pg.owner@ashiyana.local',
      mobileNumber: '+919000000001',
      fullName: 'Dev PG Owner (Ashiyana)',
      address: 'Ashiyana Space Main Office',
      roleCode: RoleCode.PG_OWNER,
      businessId: pgBusinessId,
    },
    {
      email: 'dev.mess.owner@suhani.local',
      mobileNumber: '+919000000002',
      fullName: 'Dev Mess Owner (Suhani Kitchen)',
      address: 'Fifth Floor Terrace, Ashiyana Space',
      roleCode: RoleCode.MESS_OWNER,
      businessId: messBusinessId,
    },
  ];

  for (const acct of demoUsers) {
    const user = await prisma.user.upsert({
      where: { email: acct.email },
      update: { status: UserStatus.ACTIVE, mobileVerified: true },
      create: {
        fullName: acct.fullName,
        email: acct.email,
        mobileNumber: acct.mobileNumber,
        mobileVerified: true,
        passwordHash,
        address: acct.address,
        age: 32,
        status: UserStatus.ACTIVE,
      },
    });

    const role = await prisma.role.findUniqueOrThrow({ where: { code: acct.roleCode } });

    await prisma.businessMembership.upsert({
      where: {
        businessId_userId_roleId: {
          businessId: acct.businessId,
          userId: user.id,
          roleId: role.id,
        },
      },
      update: { status: MembershipStatus.ACTIVE },
      create: {
        businessId: acct.businessId,
        userId: user.id,
        roleId: role.id,
        status: MembershipStatus.ACTIVE,
        approvedAt: new Date(),
      },
    });
  }

  // Ensure initial active QR tokens exist for dev testing (hashed, never plaintext in DB)
  const pepper = process.env.QR_TOKEN_PEPPER || 'change-me-in-production-qr-token-pepper-32-chars';
  const devPgRawQr = 'dev-ashiyana-pg-qr-token-2026';
  const devMessRawQr = 'dev-suhani-mess-qr-token-2026';

  await prisma.registrationToken.upsert({
    where: { tokenHash: hashToken(devPgRawQr, pepper) },
    update: {},
    create: {
      businessId: pgBusinessId,
      scope: 'PG_REGISTRATION',
      label: 'Ashiyana Space Main Reception QR (Dev Seed)',
      tokenHash: hashToken(devPgRawQr, pepper),
      tokenPrefix: devPgRawQr.slice(0, 8),
    },
  });

  await prisma.registrationToken.upsert({
    where: { tokenHash: hashToken(devMessRawQr, pepper) },
    update: {},
    create: {
      businessId: messBusinessId,
      scope: 'MESS_REGISTRATION',
      label: 'Suhani Kitchen Counter QR (Dev Seed)',
      tokenHash: hashToken(devMessRawQr, pepper),
      tokenPrefix: devMessRawQr.slice(0, 8),
    },
  });

  console.log('Seeded development-only accounts and registration QR tokens.');
}

async function main() {
  await seedRolesAndPermissions();
  const { pgBusiness, messBusiness } = await seedBusinessesAndPropertyStructure();
  await seedDevOnlyAccounts(pgBusiness.id, messBusiness.id);
  console.log('Database seed completed successfully.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PGBedStatus, PGFacilityType, PGRoomStatus, PGRoomType } from '@prisma/client';
import { normalizePagination } from '@platform/shared';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PgStructureService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async getDashboardStats(businessId: string) {
    const [
      totalRooms,
      totalBeds,
      occupiedBeds,
      availableBeds,
      pendingRegistrations,
      currentResidents,
      pendingLeaveRequests,
      pendingComplaints,
      invoices,
      recentPayments,
      recentActivity,
    ] = await Promise.all([
      this.prisma.pGRoom.count({ where: { businessId, deletedAt: null } }),
      this.prisma.pGBed.count({ where: { businessId, deletedAt: null } }),
      this.prisma.pGBed.count({ where: { businessId, deletedAt: null, status: PGBedStatus.OCCUPIED } }),
      this.prisma.pGBed.count({ where: { businessId, deletedAt: null, status: PGBedStatus.AVAILABLE } }),
      this.prisma.registrationApplication.count({
        where: { businessId, categoryCode: 'PG', status: { in: ['PENDING', 'CORRECTION_REQUESTED'] } },
      }),
      this.prisma.pGResident.count({
        where: { businessId, deletedAt: null, status: { in: ['ACTIVE', 'NOTICE_PERIOD'] } },
      }),
      this.prisma.pGLeaveRequest.count({ where: { businessId, status: 'PENDING' } }),
      this.prisma.pGComplaint.count({ where: { businessId, status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      this.prisma.pGInvoice.findMany({
        where: { businessId, status: { in: ['PENDING', 'PARTIAL', 'OVERDUE'] } },
        select: { totalAmount: true, paidAmount: true },
      }),
      this.prisma.pGPayment.findMany({
        where: { businessId },
        orderBy: { paidAt: 'desc' },
        take: 5,
        include: { resident: { select: { fullName: true, residentCode: true } } },
      }),
      this.prisma.auditLog.findMany({
        where: { businessId },
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { actorUser: { select: { fullName: true } } },
      }),
    ]);

    const outstandingRentPaise = invoices.reduce((sum, inv) => {
      const total = Math.round(Number(inv.totalAmount) * 100);
      const paid = Math.round(Number(inv.paidAmount) * 100);
      return sum + Math.max(0, total - paid);
    }, 0);

    return {
      stats: {
        totalRooms,
        totalConfiguredBeds: totalBeds,
        occupiedBeds,
        availableBeds,
        pendingRegistrations,
        currentResidents,
        pendingLeaveRequests,
        pendingComplaints,
        outstandingRent: (outstandingRentPaise / 100).toFixed(2),
      },
      recentPayments,
      recentActivity,
    };
  }

  async getBusinessProfile(businessId: string) {
    return this.prisma.business.findFirstOrThrow({
      where: { id: businessId, deletedAt: null },
    });
  }

  async updateBusinessProfile(
    businessId: string,
    actorUserId: string,
    data: {
      name?: string;
      address?: string;
      city?: string;
      state?: string;
      pinCode?: string;
      contactPhone?: string;
      contactEmail?: string;
      description?: string;
      rulesText?: string;
      settingsJson?: Record<string, unknown>;
    },
  ) {
    const updated = await this.prisma.business.update({
      where: { id: businessId },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(data.address ? { address: data.address } : {}),
        ...(data.city !== undefined ? { city: data.city } : {}),
        ...(data.state !== undefined ? { state: data.state } : {}),
        ...(data.pinCode !== undefined ? { pinCode: data.pinCode } : {}),
        ...(data.contactPhone ? { contactPhone: data.contactPhone } : {}),
        ...(data.contactEmail !== undefined ? { contactEmail: data.contactEmail } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.rulesText !== undefined ? { rulesText: data.rulesText } : {}),
        ...(data.settingsJson !== undefined ? { settingsJson: data.settingsJson as any } : {}),
      },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_BUSINESS_UPDATED',
      entityType: 'Business',
      entityId: businessId,
    });
    return updated;
  }

  // Properties
  async listProperties(businessId: string) {
    const items = await this.prisma.pGProperty.findMany({
      where: { businessId, deletedAt: null },
      include: {
        _count: { select: { floors: true, rooms: true, facilities: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    return { items };
  }

  async createProperty(
    businessId: string,
    actorUserId: string,
    data: { name: string; address: string; description?: string; facilitiesSummary?: string },
  ) {
    const prop = await this.prisma.pGProperty.create({
      data: { businessId, ...data },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_PROPERTY_CREATED',
      entityType: 'PGProperty',
      entityId: prop.id,
    });
    return prop;
  }

  async updateProperty(
    businessId: string,
    propertyId: string,
    actorUserId: string,
    data: { name?: string; address?: string; description?: string; facilitiesSummary?: string },
  ) {
    const existing = await this.prisma.pGProperty.findFirst({
      where: { id: propertyId, businessId, deletedAt: null },
    });
    if (!existing) throw new NotFoundException('Property not found');
    const updated = await this.prisma.pGProperty.update({
      where: { id: propertyId },
      data,
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_PROPERTY_UPDATED',
      entityType: 'PGProperty',
      entityId: propertyId,
    });
    return updated;
  }

  // Floors & Facilities
  async listFloors(businessId: string, propertyId?: string) {
    const floors = await this.prisma.pGFloor.findMany({
      where: { businessId, ...(propertyId ? { propertyId } : {}) },
      include: {
        property: { select: { id: true, name: true } },
        facilities: true,
        _count: { select: { rooms: true } },
      },
      orderBy: { floorNumber: 'asc' },
    });
    const facilities = await this.prisma.pGFacility.findMany({
      where: { businessId, ...(propertyId ? { propertyId } : {}) },
      include: { floor: { select: { id: true, name: true, floorNumber: true } } },
      orderBy: { createdAt: 'asc' },
    });
    return { floors, facilities };
  }

  async createFloor(
    businessId: string,
    actorUserId: string,
    data: { propertyId: string; name: string; floorNumber: number; isTerrace: boolean; notes?: string },
  ) {
    const property = await this.prisma.pGProperty.findFirst({
      where: { id: data.propertyId, businessId, deletedAt: null },
    });
    if (!property) throw new NotFoundException('Property not found');

    const floor = await this.prisma.pGFloor.create({
      data: { businessId, ...data },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_FLOOR_CREATED',
      entityType: 'PGFloor',
      entityId: floor.id,
    });
    return floor;
  }

  async createFacility(
    businessId: string,
    actorUserId: string,
    data: {
      propertyId: string;
      floorId?: string;
      name: string;
      facilityType: PGFacilityType;
      description?: string;
      floorRange?: string;
    },
  ) {
    const property = await this.prisma.pGProperty.findFirst({
      where: { id: data.propertyId, businessId, deletedAt: null },
    });
    if (!property) throw new NotFoundException('Property not found');

    const facility = await this.prisma.pGFacility.create({
      data: {
        businessId,
        propertyId: data.propertyId,
        floorId: data.floorId || null,
        name: data.name,
        facilityType: data.facilityType,
        description: data.description,
        floorRange: data.floorRange,
      },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_FACILITY_CREATED',
      entityType: 'PGFacility',
      entityId: facility.id,
    });
    return facility;
  }

  // Rooms
  async listRooms(
    businessId: string,
    query: { floorId?: string; search?: string; balconyOnly?: boolean; page?: number; limit?: number },
  ) {
    const { page, limit, skip } = normalizePagination(query.page, query.limit ?? 50);
    const where: any = {
      businessId,
      deletedAt: null,
      ...(query.floorId ? { floorId: query.floorId } : {}),
      ...(query.balconyOnly ? { hasBalcony: true } : {}),
      ...(query.search
        ? { roomNumber: { contains: query.search, mode: 'insensitive' } }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.pGRoom.findMany({
        where,
        include: {
          floor: { select: { id: true, name: true, floorNumber: true } },
          property: { select: { id: true, name: true } },
          beds: {
            where: { deletedAt: null },
            orderBy: { bedCode: 'asc' },
          },
        },
        orderBy: [{ floor: { floorNumber: 'asc' } }, { roomNumber: 'asc' }],
        skip,
        take: limit,
      }),
      this.prisma.pGRoom.count({ where }),
    ]);

    return {
      items,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async createRoom(
    businessId: string,
    actorUserId: string,
    data: {
      propertyId: string;
      floorId: string;
      roomNumber: string;
      roomType: PGRoomType;
      hasBalcony: boolean;
      configuredBedCapacity?: number;
      defaultMonthlyRent?: string;
      notes?: string;
    },
  ) {
    const floor = await this.prisma.pGFloor.findFirst({
      where: { id: data.floorId, propertyId: data.propertyId, businessId },
    });
    if (!floor) throw new NotFoundException('Floor not found for this property');
    if (floor.isTerrace) {
      throw new BadRequestException('Residential rooms cannot be created on the terrace floor.');
    }

    const room = await this.prisma.pGRoom.create({
      data: {
        businessId,
        propertyId: data.propertyId,
        floorId: data.floorId,
        roomNumber: data.roomNumber,
        roomType: data.roomType,
        hasBalcony: data.hasBalcony,
        configuredBedCapacity: data.configuredBedCapacity ?? null,
        defaultMonthlyRent: data.defaultMonthlyRent ?? null,
        notes: data.notes,
      },
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_ROOM_CREATED',
      entityType: 'PGRoom',
      entityId: room.id,
    });
    return room;
  }

  async updateRoom(
    businessId: string,
    roomId: string,
    actorUserId: string,
    data: {
      roomType?: PGRoomType;
      hasBalcony?: boolean;
      configuredBedCapacity?: number | null;
      defaultMonthlyRent?: string | null;
      status?: PGRoomStatus;
      notes?: string;
    },
  ) {
    const room = await this.prisma.pGRoom.findFirst({
      where: { id: roomId, businessId, deletedAt: null },
    });
    if (!room) throw new NotFoundException('Room not found');
    const updated = await this.prisma.pGRoom.update({
      where: { id: roomId },
      data,
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_ROOM_UPDATED',
      entityType: 'PGRoom',
      entityId: roomId,
    });
    return updated;
  }

  // Beds
  async listBeds(businessId: string, query: { roomId?: string; status?: PGBedStatus }) {
    const items = await this.prisma.pGBed.findMany({
      where: {
        businessId,
        deletedAt: null,
        ...(query.roomId ? { roomId: query.roomId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      include: {
        room: {
          select: {
            id: true,
            roomNumber: true,
            hasBalcony: true,
            floor: { select: { name: true, floorNumber: true } },
          },
        },
        allocations: {
          where: { isActive: true },
          include: { resident: { select: { id: true, fullName: true, residentCode: true } } },
        },
      },
      orderBy: [{ room: { roomNumber: 'asc' } }, { bedCode: 'asc' }],
    });
    return { items };
  }

  async createBed(
    businessId: string,
    actorUserId: string,
    data: { roomId: string; bedCode: string; monthlyRent?: string; notes?: string },
  ) {
    const room = await this.prisma.pGRoom.findFirst({
      where: { id: data.roomId, businessId, deletedAt: null },
      include: { _count: { select: { beds: { where: { deletedAt: null } } } } },
    });
    if (!room) throw new NotFoundException('Room not found');

    const duplicate = await this.prisma.pGBed.findFirst({
      where: { roomId: room.id, bedCode: data.bedCode, deletedAt: null },
    });
    if (duplicate) {
      throw new ConflictException(`Bed ${data.bedCode} already exists in Room ${room.roomNumber}`);
    }

    const bed = await this.prisma.$transaction(async (tx) => {
      const created = await tx.pGBed.create({
        data: {
          businessId,
          roomId: room.id,
          bedCode: data.bedCode,
          monthlyRent: data.monthlyRent ?? room.defaultMonthlyRent ?? null,
          notes: data.notes,
        },
      });
      if (room.configuredBedCapacity === null || room._count.beds + 1 > room.configuredBedCapacity) {
        await tx.pGRoom.update({
          where: { id: room.id },
          data: { configuredBedCapacity: room._count.beds + 1 },
        });
      }
      return created;
    });

    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_BED_CREATED',
      entityType: 'PGBed',
      entityId: bed.id,
      metadata: { roomNumber: room.roomNumber, bedCode: bed.bedCode },
    });
    return bed;
  }

  async updateBed(
    businessId: string,
    bedId: string,
    actorUserId: string,
    data: { status?: PGBedStatus; monthlyRent?: string | null; notes?: string },
  ) {
    const bed = await this.prisma.pGBed.findFirst({
      where: { id: bedId, businessId, deletedAt: null },
    });
    if (!bed) throw new NotFoundException('Bed not found');

    if (data.status && data.status !== bed.status && bed.status === PGBedStatus.OCCUPIED) {
      const activeAlloc = await this.prisma.pGRoomAllocation.findFirst({
        where: { bedId, isActive: true },
      });
      if (activeAlloc) {
        throw new BadRequestException('Cannot change status of an occupied bed. Vacate the resident allocation first.');
      }
    }

    const updated = await this.prisma.pGBed.update({
      where: { id: bedId },
      data,
    });
    await this.audit.log({
      businessId,
      actorUserId,
      action: 'PG_BED_UPDATED',
      entityType: 'PGBed',
      entityId: bedId,
    });
    return updated;
  }
}

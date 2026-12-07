import { prisma } from '@config/database';
import { ApiError } from '@utils/apiError';
import { Decimal } from '@prisma/client/runtime/library';
import { RoomType } from '@prisma/client';

interface RoomFilters {
  search?: string;
  roomType?: RoomType;
  minCapacity?: number;
  maxCapacity?: number;
  isActive?: boolean;
  floor?: number;
}

interface PaginationParams {
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

export const roomService = {
  async create(tenantId: string, data: {
    name: string;
    description?: string;
    capacity: number;
    floor?: number;
    roomType: RoomType;
    amenities: string[];
    basePrice: number;
  }) {
    return prisma.room.create({
      data: {
        tenantId,
        name: data.name,
        description: data.description,
        capacity: data.capacity,
        floor: data.floor,
        roomType: data.roomType,
        amenities: data.amenities,
        basePrice: new Decimal(data.basePrice),
      },
    });
  },

  async list(tenantId: string, filters: RoomFilters, pagination: PaginationParams) {
    const where: any = { tenantId };
    
    if (filters.search) {
      where.OR = [
        { name: { contains: filters.search, mode: 'insensitive' } },
        { description: { contains: filters.search, mode: 'insensitive' } },
      ];
    }
    if (filters.roomType) where.roomType = filters.roomType;
    if (filters.minCapacity) where.capacity = { ...where.capacity, gte: filters.minCapacity };
    if (filters.maxCapacity) where.capacity = { ...where.capacity, lte: filters.maxCapacity };
    if (filters.isActive !== undefined) where.isActive = filters.isActive;
    if (filters.floor) where.floor = filters.floor;

    const [rooms, total] = await Promise.all([
      prisma.room.findMany({
        where,
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      prisma.room.count({ where }),
    ]);

    return { rooms, total };
  },

  async getById(tenantId: string, id: string) {
    const room = await prisma.room.findFirst({
      where: { id, tenantId },
    });
    if (!room) throw ApiError.notFound('ROOM_NOT_FOUND', 'Room not found');
    return room;
  },

  async update(tenantId: string, id: string, data: Partial<{
    name: string;
    description: string;
    capacity: number;
    floor: number;
    roomType: RoomType;
    amenities: string[];
    basePrice: number;
    isActive: boolean;
  }>) {
    await this.getById(tenantId, id);
    const updateData: any = { ...data };
    if (data.basePrice !== undefined) updateData.basePrice = new Decimal(data.basePrice);
    return prisma.room.update({ where: { id }, data: updateData });
  },

  async delete(tenantId: string, id: string) {
    await this.getById(tenantId, id);
    
    const activeBookings = await prisma.booking.count({
      where: { roomId: id, status: { in: ['PENDING', 'CONFIRMED'] } },
    });
    if (activeBookings > 0) {
      throw ApiError.conflict('ROOM_HAS_ACTIVE_BOOKINGS', 'Cannot delete room with active bookings');
    }
    
    return prisma.room.delete({ where: { id } });
  },

  async checkAvailability(tenantId: string, roomId: string, startTime: Date, endTime: Date) {
    await this.getById(tenantId, roomId);
    
    const conflictingBookings = await prisma.booking.findMany({
      where: {
        roomId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        OR: [
          { startTime: { lt: endTime }, endTime: { gt: startTime } },
        ],
      },
      select: { id: true, title: true, startTime: true, endTime: true, status: true },
    });

    return {
      available: conflictingBookings.length === 0,
      conflicts: conflictingBookings,
    };
  },

  async getAvailabilitySlots(tenantId: string, roomId: string, startDate: Date, endDate: Date) {
    await this.getById(tenantId, roomId);
    
    const bookings = await prisma.booking.findMany({
      where: {
        roomId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        startTime: { lt: endDate },
        endTime: { gt: startDate },
      },
      orderBy: { startTime: 'asc' },
      select: { startTime: true, endTime: true },
    });

    const slots: Array<{ start: Date; end: Date }> = [];
    let current = new Date(startDate);
    const dayEnd = new Date(endDate);
    dayEnd.setHours(23, 59, 59, 999);

    while (current < dayEnd) {
      const slotEnd = new Date(current.getTime() + 60 * 60 * 1000); // 1-hour slots
      if (slotEnd > dayEnd) break;
      
      const hasConflict = bookings.some(b => 
        b.startTime < slotEnd && b.endTime > current
      );
      
      if (!hasConflict) {
        slots.push({ start: new Date(current), end: new Date(slotEnd) });
      }
      current = slotEnd;
    }

    return slots;
  },
};
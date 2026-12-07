import { prisma } from '@config/database';
import { ApiError } from '@utils/apiError';
import { getSocketEmitters } from '@services/socketService';
import { Decimal } from '@prisma/client/runtime/library';
import { BookingEventPayload } from '@services/socketEvents';

interface BookingFilters {
  status?: string;
  roomId?: string;
  userId?: string;
  startDate?: Date;
  endDate?: Date;
}

interface PaginationParams {
  page: number;
  limit: number;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
}

function calculatePrice(room: { basePrice: Decimal }, startTime: Date, endTime: Date): Decimal {
  const hours = (endTime.getTime() - startTime.getTime()) / (1000 * 60 * 60);
  return room.basePrice.mul(hours);
}

export const bookingService = {
  async create(tenantId: string, userId: string, data: {
    roomId: string;
    title: string;
    description?: string;
    startTime: Date;
    endTime: Date;
  }) {
    const room = await prisma.room.findFirst({
      where: { id: data.roomId, tenantId, isActive: true },
    });
    if (!room) throw ApiError.notFound('ROOM_NOT_FOUND', 'Room not found or inactive');

    const conflict = await prisma.booking.findFirst({
      where: {
        roomId: data.roomId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        OR: [
          { startTime: { lt: data.endTime }, endTime: { gt: data.startTime } },
        ],
      },
    });
    if (conflict) {
      throw ApiError.conflict('BOOKING_CONFLICT', 'Room is already booked for this time slot', {
        conflictingBookingId: conflict.id,
        conflictingBookingTitle: conflict.title,
      });
    }

    const totalAmount = calculatePrice(room, data.startTime, data.endTime);

    const booking = await prisma.booking.create({
      data: {
        tenantId,
        userId,
        roomId: data.roomId,
        title: data.title,
        description: data.description,
        startTime: data.startTime,
        endTime: data.endTime,
        status: 'PENDING',
        totalAmount,
      },
      include: { room: true, user: true },
    });

    // Emit real-time event
    const emitters = getSocketEmitters();
    emitters.bookingCreated(tenantId, {
      bookingId: booking.id,
      roomId: booking.roomId,
      startTime: booking.startTime.toISOString(),
      endTime: booking.endTime.toISOString(),
      status: booking.status,
      userId: booking.userId,
    });

    return booking;
  },

  async list(tenantId: string, filters: BookingFilters, pagination: PaginationParams) {
    const where: any = { tenantId };
    
    if (filters.status) where.status = filters.status;
    if (filters.roomId) where.roomId = filters.roomId;
    if (filters.userId) where.userId = filters.userId;
    if (filters.startDate || filters.endDate) {
      where.startTime = {};
      if (filters.startDate) where.startTime.gte = filters.startDate;
      if (filters.endDate) where.startTime.lte = filters.endDate;
    }

    const [bookings, total] = await Promise.all([
      prisma.booking.findMany({
        where,
        include: { room: true, user: { select: { id: true, name: true, email: true } } },
        orderBy: { [pagination.sortBy]: pagination.sortOrder },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      prisma.booking.count({ where }),
    ]);

    return { bookings, total };
  },

  async getById(tenantId: string, id: string) {
    const booking = await prisma.booking.findFirst({
      where: { id, tenantId },
      include: { 
        room: true, 
        user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        resources: { include: { resource: true } },
        event: true,
        invoice: true,
      },
    });
    if (!booking) throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
    return booking;
  },

  async update(tenantId: string, id: string, userId: string, userRole: string, data: Partial<{
    title: string;
    description: string;
    startTime: Date;
    endTime: Date;
    roomId: string;
  }>) {
    const booking = await this.getById(tenantId, id);
    
    if (booking.userId !== userId && userRole !== 'ADMIN' && userRole !== 'MANAGER') {
      throw ApiError.forbidden('NOT_BOOKING_OWNER', 'You can only modify your own bookings');
    }
    
    if (booking.status === 'CANCELLED' || booking.status === 'COMPLETED') {
      throw ApiError.badRequest('BOOKING_NOT_MODIFIABLE', 'Cannot modify cancelled or completed bookings');
    }

    let newStartTime = booking.startTime;
    let newEndTime = booking.endTime;
    let newRoomId = booking.roomId;
    let room = await prisma.room.findUnique({ where: { id: booking.roomId } });

    if (data.startTime) newStartTime = new Date(data.startTime);
    if (data.endTime) newEndTime = new Date(data.endTime);
    if (data.roomId) {
      newRoomId = data.roomId;
      room = await prisma.room.findFirst({ where: { id: newRoomId, tenantId, isActive: true } });
      if (!room) throw ApiError.notFound('ROOM_NOT_FOUND', 'Room not found or inactive');
    }

    if (newStartTime >= newEndTime) {
      throw ApiError.badRequest('INVALID_TIME_RANGE', 'Start time must be before end time');
    }

    const conflict = await prisma.booking.findFirst({
      where: {
        id: { not: id },
        roomId: newRoomId,
        status: { in: ['PENDING', 'CONFIRMED'] },
        OR: [
          { startTime: { lt: newEndTime }, endTime: { gt: newStartTime } },
        ],
      },
    });
    if (conflict) {
      throw ApiError.conflict('BOOKING_CONFLICT', 'Room is already booked for this time slot', {
        conflictingBookingId: conflict.id,
      });
    }

    const totalAmount = room ? calculatePrice(room, newStartTime, newEndTime) : booking.totalAmount;

    const updated = await prisma.booking.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        startTime: newStartTime,
        endTime: newEndTime,
        roomId: newRoomId,
        totalAmount,
      },
      include: { room: true, user: { select: { id: true, name: true, email: true } } },
    });

    const emitters = getSocketEmitters();
    emitters.bookingUpdated(tenantId, {
      bookingId: updated.id,
      roomId: updated.roomId,
      startTime: updated.startTime.toISOString(),
      endTime: updated.endTime.toISOString(),
      status: updated.status,
      userId: updated.userId,
    });

    return updated;
  },

  async confirm(tenantId: string, id: string, userId: string, userRole: string) {
    const booking = await this.getById(tenantId, id);
    
    if (booking.userId !== userId && userRole !== 'ADMIN' && userRole !== 'MANAGER') {
      throw ApiError.forbidden('NOT_BOOKING_OWNER', 'You can only confirm your own bookings');
    }
    
    if (booking.status !== 'PENDING') {
      throw ApiError.badRequest('INVALID_STATUS', 'Only pending bookings can be confirmed');
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: { status: 'CONFIRMED' },
      include: { room: true, user: { select: { id: true, name: true, email: true } } },
    });

    const emitters = getSocketEmitters();
    emitters.bookingConfirmed(tenantId, {
      bookingId: updated.id,
      roomId: updated.roomId,
      startTime: updated.startTime.toISOString(),
      endTime: updated.endTime.toISOString(),
      status: updated.status,
      userId: updated.userId,
    });

    return updated;
  },

  async cancel(tenantId: string, id: string, userId: string, userRole: string, reason?: string) {
    const booking = await this.getById(tenantId, id);
    
    if (booking.userId !== userId && userRole !== 'ADMIN' && userRole !== 'MANAGER') {
      throw ApiError.forbidden('NOT_BOOKING_OWNER', 'You can only cancel your own bookings');
    }
    
    if (booking.status === 'CANCELLED') {
      throw ApiError.badRequest('ALREADY_CANCELLED', 'Booking is already cancelled');
    }
    
    if (booking.status === 'COMPLETED') {
      throw ApiError.badRequest('CANNOT_CANCEL_COMPLETED', 'Cannot cancel completed bookings');
    }

    const updated = await prisma.booking.update({
      where: { id },
      data: { status: 'CANCELLED' },
      include: { room: true, user: { select: { id: true, name: true, email: true } } },
    });

    const emitters = getSocketEmitters();
    emitters.bookingCancelled(tenantId, {
      bookingId: updated.id,
      roomId: updated.roomId,
      startTime: updated.startTime.toISOString(),
      endTime: updated.endTime.toISOString(),
      status: updated.status,
      userId: updated.userId,
    });

    return updated;
  },

  async getCalendarData(tenantId: string, startDate: Date, endDate: Date, roomIds?: string[]) {
    const where: any = {
      tenantId,
      status: { in: ['PENDING', 'CONFIRMED'] },
      OR: [
        { startTime: { lt: endDate }, endTime: { gt: startDate } },
      ],
    };
    if (roomIds && roomIds.length > 0) {
      where.roomId = { in: roomIds };
    }

    const bookings = await prisma.booking.findMany({
      where,
      include: { 
        room: { select: { id: true, name: true } },
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { startTime: 'asc' },
    });

    return bookings.map((b: any) => ({
      id: b.id,
      title: b.title,
      start: b.startTime.toISOString(),
      end: b.endTime.toISOString(),
      status: b.status,
      roomId: b.roomId,
      roomName: b.room.name,
      userId: b.userId,
      userName: b.user.name,
      backgroundColor: b.status === 'CONFIRMED' ? '#22c55e' : '#f59e0b',
      borderColor: b.status === 'CONFIRMED' ? '#16a34a' : '#d97706',
      extendedProps: {
        description: b.description,
        userEmail: b.user.email,
      },
    }));
  },
};
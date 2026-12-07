# Task 2.2: Backend - Booking CRUD with Conflict Detection

## Task Context
This is Task 2.2 of the Convention Center Booking & Management SaaS implementation. It creates the Booking module with CRUD operations, conflict detection, and calendar data endpoint.

## Requirements (verbatim from plan)

### Files to Create:
- `backend/src/modules/bookings/bookingSchema.ts`
- `backend/src/modules/bookings/bookingService.ts`
- `backend/src/modules/bookings/bookingRoutes.ts`
- `backend/src/routes/bookingRoutes.ts`

### backend/src/modules/bookings/bookingSchema.ts:
```typescript
import { z } from 'zod';

export const createBookingSchema = z.object({
  body: z.object({
    roomId: z.string().cuid(),
    title: z.string().min(1).max(200),
    description: z.string().max(2000).optional(),
    startTime: z.string().datetime(),
    endTime: z.string().datetime(),
  }).refine(data => new Date(data.startTime) < new Date(data.endTime), {
    message: 'Start time must be before end time',
    path: ['startTime'],
  }),
});

export const updateBookingSchema = z.object({
  params: z.object({ id: z.string().cuid() }),
  body: z.object({
    title: z.string().min(1).max(200).optional(),
    description: z.string().max(2000).optional(),
    startTime: z.string().datetime().optional(),
    endTime: z.string().datetime().optional(),
    roomId: z.string().cuid().optional(),
  }),
});

export const bookingParamsSchema = z.object({
  params: z.object({ id: z.string().cuid() }),
});

export const listBookingsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    status: z.enum(['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED']).optional(),
    roomId: z.string().cuid().optional(),
    userId: z.string().cuid().optional(),
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    sortBy: z.enum(['startTime', 'endTime', 'createdAt', 'title']).default('startTime'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  }),
});

export const calendarQuerySchema = z.object({
  query: z.object({
    startDate: z.string().datetime(),
    endDate: z.string().datetime(),
    roomIds: z.string().optional(), // comma-separated
  }),
});

export const confirmBookingSchema = z.object({
  params: z.object({ id: z.string().cuid() }),
});

export const cancelBookingSchema = z.object({
  params: z.object({ id: z.string().cuid() }),
  body: z.object({
    reason: z.string().max(500).optional(),
  }),
});
```

### backend/src/modules/bookings/bookingService.ts:
```typescript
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
        room: { select: { id: true, name: true, color: true } },
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { startTime: 'asc' },
    });

    return bookings.map(b => ({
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
```

### backend/src/modules/bookings/bookingRoutes.ts:
```typescript
import { Router } from 'express';
import { validate } from '@middleware/validation';
import { authMiddleware, requireRole } from '@middleware/authMiddleware';
import { bookingService } from './bookingService';
import { 
  createBookingSchema, 
  updateBookingSchema, 
  bookingParamsSchema, 
  listBookingsQuerySchema,
  calendarQuerySchema,
  confirmBookingSchema,
  cancelBookingSchema 
} from './bookingSchema';
import { success, paginated } from '@utils/apiResponse';

export const bookingRouter = Router();

bookingRouter.use(authMiddleware);

bookingRouter.get('/', validate(listBookingsQuerySchema), async (req, res) => {
  const { page, limit, sortBy, sortOrder, ...filters } = req.query as any;
  const processedFilters: any = { ...filters };
  if (filters.startDate) processedFilters.startDate = new Date(filters.startDate);
  if (filters.endDate) processedFilters.endDate = new Date(filters.endDate);
  
  const result = await bookingService.list(req.tenant!.id, processedFilters, { page, limit, sortBy, sortOrder });
  res.json(paginated(result.bookings, page, limit, result.total));
});

bookingRouter.get('/calendar', validate(calendarQuerySchema), async (req, res) => {
  const { startDate, endDate, roomIds } = req.query as any;
  const bookings = await bookingService.getCalendarData(
    req.tenant!.id,
    new Date(startDate),
    new Date(endDate),
    roomIds?.split(',')
  );
  res.json(success(bookings));
});

bookingRouter.post('/', validate(createBookingSchema), async (req, res) => {
  const { startTime, endTime, ...data } = req.body;
  const booking = await bookingService.create(req.tenant!.id, req.user!.id, {
    ...data,
    startTime: new Date(startTime),
    endTime: new Date(endTime),
  });
  res.status(201).json(success(booking));
});

bookingRouter.get('/:id', validate(bookingParamsSchema), async (req, res) => {
  const booking = await bookingService.getById(req.tenant!.id, req.params.id);
  res.json(success(booking));
});

bookingRouter.patch('/:id', validate(updateBookingSchema), async (req, res) => {
  const { startTime, endTime, ...data } = req.body;
  const updateData: any = { ...data };
  if (startTime) updateData.startTime = new Date(startTime);
  if (endTime) updateData.endTime = new Date(endTime);
  
  const booking = await bookingService.update(
    req.tenant!.id, 
    req.params.id, 
    req.user!.id, 
    req.user!.role, 
    updateData
  );
  res.json(success(booking));
});

bookingRouter.post('/:id/confirm', validate(confirmBookingSchema), async (req, res) => {
  const booking = await bookingService.confirm(req.tenant!.id, req.params.id, req.user!.id, req.user!.role);
  res.json(success(booking));
});

bookingRouter.post('/:id/cancel', validate(cancelBookingSchema), async (req, res) => {
  const booking = await bookingService.cancel(req.tenant!.id, req.params.id, req.user!.id, req.user!.role, req.body.reason);
  res.json(success(booking));
});
```

### backend/src/routes/bookingRoutes.ts (re-export):
```typescript
export { bookingRouter } from '@modules/bookings/bookingRoutes';
```

## Steps to Execute

1. Create all 4 files with exact content above
2. Update `backend/src/app.ts` to include booking routes
3. Run `cd backend && npm run build` to verify TypeScript compilation
4. Commit changes

## Success Criteria
- All files created with exact content
- `npm run build` succeeds (TypeScript compiles without errors)
- Booking CRUD API with conflict detection and calendar endpoint ready

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-2.2-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- Multi-tenant isolation enforced at query level via tenant middleware
- RESTful API design with consistent error responses
- Zod schemas for all request/response validation
- Real-time via Socket.io with JWT auth handshake

## Interfaces from Earlier Tasks
- Task 1.2-1.6: Backend structure with @config/, @middleware/, @utils/, @services/ path aliases
- Task 1.3: validate middleware, ApiError, success/paginated helpers
- Task 1.4: tenantMiddleware (req.tenant), authMiddleware, requireRole
- Task 1.5: Better Auth configured
- Task 1.6: getSocketEmitters from @services/socketService
- Task 2.1: Room model and roomService
- Prisma schema includes Booking model
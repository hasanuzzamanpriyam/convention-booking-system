# Task 2.1: Backend - Room/venue CRUD API

## Task Context
This is Task 2.1 of the Convention Center Booking & Management SaaS implementation. It creates the Room module with CRUD operations and availability checking.

## Requirements (verbatim from plan)

### Files to Create:
- `backend/src/modules/rooms/roomSchema.ts`
- `backend/src/modules/rooms/roomService.ts`
- `backend/src/modules/rooms/roomRoutes.ts`
- `backend/src/routes/roomRoutes.ts` (main export)

### backend/src/modules/rooms/roomSchema.ts:
```typescript
import { z } from 'zod';

export const createRoomSchema = z.object({
  body: z.object({
    name: z.string().min(1).max(100),
    description: z.string().max(1000).optional(),
    capacity: z.number().int().positive(),
    floor: z.number().int().optional(),
    roomType: z.enum(['MEETING_ROOM', 'BALLROOM', 'CONFERENCE_HALL', 'BREAKOUT_ROOM', 'EXHIBITION_HALL', 'OTHER']).default('MEETING_ROOM'),
    amenities: z.array(z.string()).default([]),
    basePrice: z.number().nonnegative().default(0),
  }),
});

export const updateRoomSchema = z.object({
  params: z.object({ id: z.string().cuid() }),
  body: z.object({
    name: z.string().min(1).max(100).optional(),
    description: z.string().max(1000).optional(),
    capacity: z.number().int().positive().optional(),
    floor: z.number().int().optional(),
    roomType: z.enum(['MEETING_ROOM', 'BALLROOM', 'CONFERENCE_HALL', 'BREAKOUT_ROOM', 'EXHIBITION_HALL', 'OTHER']).optional(),
    amenities: z.array(z.string()).optional(),
    basePrice: z.number().nonnegative().optional(),
    isActive: z.boolean().optional(),
  }),
});

export const roomParamsSchema = z.object({
  params: z.object({ id: z.string().cuid() }),
});

export const availabilityQuerySchema = z.object({
  params: z.object({ id: z.string().cuid() }),
  query: z.object({
    startDate: z.string().datetime(),
    endDate: z.string().datetime(),
  }),
});

export const listRoomsQuerySchema = z.object({
  query: z.object({
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    search: z.string().optional(),
    roomType: z.enum(['MEETING_ROOM', 'BALLROOM', 'CONFERENCE_HALL', 'BREAKOUT_ROOM', 'EXHIBITION_HALL', 'OTHER']).optional(),
    minCapacity: z.coerce.number().int().positive().optional(),
    maxCapacity: z.coerce.number().int().positive().optional(),
    isActive: z.coerce.boolean().optional(),
    floor: z.coerce.number().int().optional(),
    sortBy: z.enum(['name', 'capacity', 'basePrice', 'createdAt']).default('name'),
    sortOrder: z.enum(['asc', 'desc']).default('asc'),
  }),
});
```

### backend/src/modules/rooms/roomService.ts:
```typescript
import { prisma } from '@config/database';
import { ApiError } from '@utils/apiError';
import { Decimal } from '@prisma/client/runtime/library';

interface RoomFilters {
  search?: string;
  roomType?: string;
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
    roomType: string;
    amenities: string[];
    basePrice: number;
  }) {
    return prisma.room.create({
      data: {
        tenantId,
        ...data,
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
    roomType: string;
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
```

### backend/src/modules/rooms/roomRoutes.ts:
```typescript
import { Router } from 'express';
import { validate } from '@middleware/validation';
import { authMiddleware, requireRole } from '@middleware/authMiddleware';
import { roomService } from './roomService';
import { 
  createRoomSchema, 
  updateRoomSchema, 
  roomParamsSchema, 
  availabilityQuerySchema,
  listRoomsQuerySchema 
} from './roomSchema';
import { success, paginated } from '@utils/apiResponse';

export const roomRouter = Router();

roomRouter.use(authMiddleware);

roomRouter.get('/', validate(listRoomsQuerySchema), async (req, res) => {
  const { page, limit, sortBy, sortOrder, ...filters } = req.query as any;
  const result = await roomService.list(req.tenant!.id, filters, { page, limit, sortBy, sortOrder });
  res.json(paginated(result.rooms, page, limit, result.total));
});

roomRouter.post('/', validate(createRoomSchema), requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const room = await roomService.create(req.tenant!.id, req.body);
  res.status(201).json(success(room));
});

roomRouter.get('/:id', validate(roomParamsSchema), async (req, res) => {
  const room = await roomService.getById(req.tenant!.id, req.params.id);
  res.json(success(room));
});

roomRouter.patch('/:id', validate(updateRoomSchema), requireRole('ADMIN', 'MANAGER'), async (req, res) => {
  const room = await roomService.update(req.tenant!.id, req.params.id, req.body);
  res.json(success(room));
});

roomRouter.delete('/:id', validate(roomParamsSchema), requireRole('ADMIN'), async (req, res) => {
  await roomService.delete(req.tenant!.id, req.params.id);
  res.json(success({ message: 'Room deleted' }));
});

roomRouter.get('/:id/availability', validate(availabilityQuerySchema), async (req, res) => {
  const { startDate, endDate } = req.query as any;
  const availability = await roomService.checkAvailability(
    req.tenant!.id, 
    req.params.id, 
    new Date(startDate), 
    new Date(endDate)
  );
  res.json(success(availability));
});

roomRouter.get('/:id/availability-slots', validate(availabilityQuerySchema), async (req, res) => {
  const { startDate, endDate } = req.query as any;
  const slots = await roomService.getAvailabilitySlots(
    req.tenant!.id, 
    req.params.id, 
    new Date(startDate), 
    new Date(endDate)
  );
  res.json(success(slots));
});
```

### backend/src/routes/roomRoutes.ts (re-export):
```typescript
export { roomRouter } from '@modules/rooms/roomRoutes';
```

## Steps to Execute

1. Create all 4 files with exact content above
2. Update `backend/src/app.ts` to include room routes
3. Run `cd backend && npm run build` to verify TypeScript compilation
4. Commit changes

## Success Criteria
- All files created with exact content
- `npm run build` succeeds (TypeScript compiles without errors)
- Room CRUD API with availability checking ready

## Report File
Write your full report to: `.superpowers/sdd/convention-booking-system/task-2.1-report.md`

## Global Constraints (from plan)
- All code must pass TypeScript strict mode
- Multi-tenant isolation enforced at query level via tenant middleware
- RESTful API design with consistent error responses
- Zod schemas for all request/response validation

## Interfaces from Earlier Tasks
- Task 1.2-1.6: Backend structure with @config/, @middleware/, @utils/, @services/ path aliases
- Task 1.3: validate middleware, ApiError, success/paginated helpers
- Task 1.4: tenantMiddleware (req.tenant), authMiddleware, requireRole
- Task 1.5: Better Auth configured
- Prisma schema includes Room model
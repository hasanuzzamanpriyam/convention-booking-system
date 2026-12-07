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
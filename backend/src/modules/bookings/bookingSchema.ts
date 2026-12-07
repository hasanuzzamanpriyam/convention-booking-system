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
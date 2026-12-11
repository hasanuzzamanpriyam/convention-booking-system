import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AuditAction, BookingStatus, Shift, SubscriptionStatus } from '@prisma/client';
import { prisma } from '@config/database';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';
import { notificationService } from '@services/notification.service';
import { findSlotConflict } from '@utils/hallConflicts';
import { logAudit } from '@services/audit.service';

export const publicRouter = Router();

function parseDateOnly(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) {
    throw ApiError.badRequest('INVALID_DATE', 'Date must be in YYYY-MM-DD format');
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function buildSlotKey(hallId: string, eventDate: Date, shift: Shift): string {
  return `${hallId}_${eventDate.toISOString().slice(0, 10)}_${shift}`;
}

// GET /api/public/search-availability?date=YYYY-MM-DD&shift=DAY|NIGHT&city=&minCapacity=
publicRouter.get('/search-availability', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dateStr = typeof req.query.date === 'string' ? req.query.date.trim() : '';
    if (!dateStr) {
      throw ApiError.badRequest('DATE_REQUIRED', 'Query parameter date (YYYY-MM-DD) is required');
    }
    const eventDate = parseDateOnly(dateStr);
    const shiftParam =
      typeof req.query.shift === 'string' && req.query.shift.trim() !== ''
        ? z.nativeEnum(Shift).parse(req.query.shift.trim().toUpperCase())
        : undefined;
    const city = typeof req.query.city === 'string' ? req.query.city.trim().toLowerCase() : '';
    const minCapacity = Number(req.query.minCapacity || 0);

    const now = new Date();
    const organizations = await prisma.organization.findMany({
      where: {
        isActive: true,
        subscriptionStatus: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] },
        OR: [{ subscriptionExpiresAt: null }, { subscriptionExpiresAt: { gte: now } }],
      },
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        city: true,
        phone: true,
        description: true,
        logo: true,
        halls: {
          where: minCapacity > 0 ? { capacity: { gte: minCapacity } } : undefined,
          select: {
            id: true,
            parentHallId: true,
            name: true,
            capacity: true,
            basePrice: true,
            description: true,
            photos: true,
            childHalls: { select: { id: true } },
          },
          orderBy: { basePrice: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Ensure photos is always an array (handle NULL from DB)
    const orgsWithSafePhotos = organizations.map(org => ({
      ...org,
      halls: org.halls.map(h => ({
        ...h,
        basePrice: Number(h.basePrice),
        photos: Array.isArray(h.photos) ? h.photos : [],
      })),
    }));

    const filteredOrgs = city
      ? orgsWithSafePhotos.filter((o) => (o.address || '').toLowerCase().includes(city))
      : orgsWithSafePhotos;

    const bookingsOnDate = await prisma.booking.findMany({
      where: {
        eventDate,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
        ...(shiftParam ? { shift: shiftParam } : {}),
      },
      select: {
        hallId: true,
        shift: true,
        hall: { select: { name: true } },
      },
    });

    const occupiedMap = new Map<string, string>();
    for (const b of bookingsOnDate) {
      occupiedMap.set(`${b.hallId}_${b.shift}`, b.hall.name);
    }

    const results = filteredOrgs
      .filter((org) => org.halls.length > 0)
      .map((org) => ({
        ...org,
        halls: org.halls.map((h) => {
          const relatedIds = [h.id, ...(h.parentHallId ? [h.parentHallId] : []), ...h.childHalls.map((c) => c.id)];

          const dayConflictHall = relatedIds.map((id) => occupiedMap.get(`${id}_DAY`)).find(Boolean) || null;
          const nightConflictHall = relatedIds.map((id) => occupiedMap.get(`${id}_NIGHT`)).find(Boolean) || null;

          const dayAvailable = !dayConflictHall;
          const nightAvailable = !nightConflictHall;
          const isAvailable =
            shiftParam === Shift.DAY
              ? dayAvailable
              : shiftParam === Shift.NIGHT
              ? nightAvailable
              : dayAvailable || nightAvailable;

          const conflictReason =
            shiftParam === Shift.DAY && dayConflictHall
              ? `Blocked because ${dayConflictHall} is booked`
              : shiftParam === Shift.NIGHT && nightConflictHall
              ? `Blocked because ${nightConflictHall} is booked`
              : null;

          return {
            id: h.id,
            name: h.name,
            capacity: h.capacity,
            basePrice: Number(h.basePrice),
            description: h.description,
            dayAvailable,
            nightAvailable,
            isAvailable,
            conflictReason,
          };
        }),
      }));

    res.json(
      success({
        date: dateStr,
        shift: shiftParam || null,
        venues: results,
      })
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/public/venues?date=YYYY-MM-DD&shift=DAY|NIGHT
publicRouter.get('/venues', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const dateParam = typeof req.query.date === 'string' && req.query.date.trim() !== ''
      ? parseDateOnly(req.query.date)
      : undefined;
    const shiftParam = typeof req.query.shift === 'string' && req.query.shift.trim() !== ''
      ? z.nativeEnum(Shift).parse(req.query.shift.trim().toUpperCase())
      : undefined;

    const organizations = await prisma.organization.findMany({
      where: {
        subscriptionStatus: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        city: true,
        phone: true,
        description: true,
        logo: true,
        halls: {
          select: {
            id: true,
            name: true,
            capacity: true,
            basePrice: true,
            description: true,
            photos: true,
          },
          orderBy: { basePrice: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    // Ensure photos is always an array (handle NULL from DB)
    const orgsWithSafePhotos = organizations.map(org => ({
      ...org,
      halls: org.halls.map(h => ({
        ...h,
        basePrice: Number(h.basePrice),
        photos: Array.isArray(h.photos) ? h.photos : [],
      })),
    }));

    if (!dateParam) {
      res.json(success(orgsWithSafePhotos));
      return;
    }

    // Filter / annotate availability for requested date & optional shift (zero PII)
    const bookingsOnDate = await prisma.booking.findMany({
      where: {
        eventDate: dateParam,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
        ...(shiftParam ? { shift: shiftParam } : {}),
      },
      select: {
        hallId: true,
        shift: true,
      },
    });

    const occupiedSet = new Set(bookingsOnDate.map((b) => `${b.hallId}_${b.shift}`));

    const filtered = organizations
      .map((org) => {
        const hallsWithAvailability = org.halls.map((h) => {
          const dayAvailable = !occupiedSet.has(`${h.id}_DAY`);
          const nightAvailable = !occupiedSet.has(`${h.id}_NIGHT`);
          return {
            ...h,
            basePrice: Number(h.basePrice),
            dayAvailable,
            nightAvailable,
          };
        });

        const hasMatchingFreeHall = hallsWithAvailability.some((h) =>
          shiftParam === Shift.DAY
            ? h.dayAvailable
            : shiftParam === Shift.NIGHT
            ? h.nightAvailable
            : h.dayAvailable || h.nightAvailable
        );

        return {
          ...org,
          halls: hallsWithAvailability,
          hasMatchingFreeHall,
        };
      })
      .filter((org) => org.hasMatchingFreeHall);

    res.json(success(filtered));
  } catch (err) {
    next(err);
  }
});

// GET /api/public/venues/:slug/availability?month=YYYY-MM
publicRouter.get('/venues/:slug/availability', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { slug } = req.params;
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth() + 1;

    if (typeof req.query.month === 'string' && /^\d{4}-\d{2}$/.test(req.query.month.trim())) {
      const [y, m] = req.query.month.trim().split('-').map(Number);
      if (m >= 1 && m <= 12) {
        year = y;
        month = m;
      }
    }

    const org = await prisma.organization.findFirst({
      where: {
        slug,
        subscriptionStatus: { in: [SubscriptionStatus.ACTIVE, SubscriptionStatus.TRIAL] },
      },
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        city: true,
        phone: true,
        description: true,
        logo: true,
        halls: {
          select: {
            id: true,
            name: true,
            capacity: true,
            basePrice: true,
            description: true,
            photos: true,
          },
          orderBy: { basePrice: 'asc' },
        },
      },
    });

    if (!org) {
      throw ApiError.notFound('VENUE_NOT_FOUND', 'Convention center not found');
    }

    // Ensure photos is always an array (handle NULL from DB)
    const safeHalls = org.halls.map(h => ({
      ...h,
      basePrice: Number(h.basePrice),
      photos: Array.isArray(h.photos) ? h.photos : [],
    }));

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 1));

    // Strictly select only non-PII slot fields
    const bookings = await prisma.booking.findMany({
      where: {
        organizationId: org.id,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
        eventDate: {
          gte: startDate,
          lt: endDate,
        },
      },
      select: {
        hallId: true,
        eventDate: true,
        shift: true,
        status: true,
      },
      orderBy: [{ eventDate: 'asc' }, { shift: 'asc' }],
    });

    res.json(
      success({
        venue: {
          ...org,
          halls: safeHalls,
        },
        month: `${year}-${String(month).padStart(2, '0')}`,
        availability: bookings.map((b) => ({
          hallId: b.hallId,
          date: b.eventDate.toISOString().slice(0, 10),
          shift: b.shift,
          status: b.status,
        })),
      })
    );
  } catch (err) {
    next(err);
  }
});

const publicBookingSchema = z.object({
  hallId: z.string().min(1, 'Hall is required'),
  customerName: z.string().min(2, 'Your name is required'),
  customerPhone: z.string().min(5, 'Phone number is required'),
  customerEmail: z.string().email('Valid email is required').optional().or(z.literal('')),
  customerAddress: z.string().optional().nullable(),
  eventType: z.string().min(2, 'Event type is required'),
  eventDate: z.string().min(10, 'Event date is required'),
  shift: z.nativeEnum(Shift),
  guestCount: z.coerce.number().int().min(1, 'Guest count must be at least 1'),
  notes: z.string().optional().nullable(),
});

// POST /api/public/bookings
publicRouter.post('/bookings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = publicBookingSchema.parse(req.body);
    const eventDate = parseDateOnly(body.eventDate);

    const result = await prisma.$transaction(async (tx) => {
      const hall = await tx.hall.findUnique({
        where: { id: body.hallId },
        include: { organization: true },
      });

      if (
        !hall ||
        (hall.organization.subscriptionStatus !== SubscriptionStatus.ACTIVE &&
          hall.organization.subscriptionStatus !== SubscriptionStatus.TRIAL)
      ) {
        throw ApiError.notFound('HALL_NOT_FOUND', 'Selected hall is not available');
      }

      // Check for slot conflict within the same transaction to prevent race conditions
      const conflict = await findSlotConflict(tx, {
        hallId: hall.id,
        eventDate,
        shift: body.shift,
      });

      if (conflict) {
        throw ApiError.conflict('SLOT_ALREADY_BOOKED', conflict.reason);
      }

      const holdExpiresAt = new Date();
      holdExpiresAt.setHours(holdExpiresAt.getHours() + 48);

      const slotKey = buildSlotKey(hall.id, eventDate, body.shift);

      // Use activeSlotKey unique constraint to enforce slot uniqueness at DB level
      const booking = await tx.booking.create({
        data: {
          organizationId: hall.organizationId,
          hallId: hall.id,
          customerName: body.customerName.trim(),
          customerPhone: body.customerPhone.trim(),
          customerEmail: body.customerEmail?.trim() || null,
          customerAddress: body.customerAddress?.trim() || null,
          eventType: body.eventType.trim(),
          eventDate,
          shift: body.shift,
          guestCount: body.guestCount,
          totalAmount: hall.basePrice,
          discount: 0,
          status: BookingStatus.HOLD,
          holdExpiresAt,
          notes: body.notes?.trim() || null,
          activeSlotKey: slotKey,
        },
      });

      await logAudit(tx, {
        organizationId: hall.organizationId,
        userId: null,
        action: AuditAction.CREATE,
        entityType: 'Booking',
        entityId: booking.id,
        afterJson: {
          hallId: booking.hallId,
          eventDate: booking.eventDate.toISOString().slice(0, 10),
          shift: booking.shift,
          status: booking.status,
          source: 'PUBLIC_BOOKING',
        },
      });

      const staffRecipients = await tx.user.findMany({
        where: {
          organizationId: hall.organizationId,
          role: { in: ['OWNER', 'MANAGER'] },
        },
        select: { name: true, email: true, role: true },
      });

      return { booking, hall, organization: hall.organization, staffRecipients };
    });

    const referenceCode = `HS-${result.booking.id.slice(-8).toUpperCase()}`;

    // Trigger non-blocking Email & SMS notifications (Step 10)
    notificationService
      .notifyPublicBookingRequest(
        {
          bookingId: result.booking.id,
          customerName: result.booking.customerName,
          customerPhone: result.booking.customerPhone,
          customerEmail: result.booking.customerEmail,
          eventType: result.booking.eventType,
          eventDate: result.booking.eventDate,
          shift: result.booking.shift,
          status: result.booking.status,
          totalAmount: Number(result.booking.totalAmount),
          discount: 0,
          paidAmount: 0,
          dueAmount: Number(result.booking.totalAmount),
          hallName: result.hall.name,
          organizationName: result.organization.name,
          organizationPhone: result.organization.phone,
        },
        result.staffRecipients
      )
      .catch((err) => console.error('[Notification Error]', err));

    res.status(201).json(
      success({
        referenceCode,
        bookingId: result.booking.id,
        status: result.booking.status,
        hallName: result.hall.name,
        organizationName: result.organization.name,
        eventDate: result.booking.eventDate.toISOString().slice(0, 10),
        shift: result.booking.shift,
        estimatedTotal: Number(result.booking.totalAmount),
      })
    );
  } catch (err) {
    // Handle Prisma unique constraint violation on activeSlotKey
    if (err instanceof Error && 'code' in err && err.code === 'P2002' && 'meta' in err && err.meta && typeof err.meta === 'object' && 'target' in err.meta) {
      const target = (err.meta as { target?: string[] }).target;
      if (target?.includes('activeSlotKey')) {
        return next(ApiError.conflict('SLOT_ALREADY_BOOKED', 'This slot was just booked by another customer. Please refresh and try another.'));
      }
    }
    next(err);
  }
});
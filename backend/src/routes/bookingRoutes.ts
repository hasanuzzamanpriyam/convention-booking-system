import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  AdjustmentType,
  AuditAction,
  BookingStatus,
  ExpenseCategory,
  PaymentMethod,
  Shift,
} from '@prisma/client';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { subscriptionGuard } from '@middleware/subscriptionGuard';
import { notificationService } from '@services/notification.service';
import { findSlotConflict } from '@utils/hallConflicts';
import { logAudit } from '@services/audit.service';
import { expireStaleHolds } from '@services/holdExpiry.service';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';

export const bookingRouter = Router();

bookingRouter.use(requireRole('OWNER', 'MANAGER'));

function parseDateOnly(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr.trim());
  if (!match) {
    throw ApiError.badRequest('INVALID_DATE', 'Date must be in YYYY-MM-DD format');
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month, day));
}

function formatDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function buildSlotKey(hallId: string, eventDate: Date, shift: Shift): string {
  return `${hallId}_${formatDateOnly(eventDate)}_${shift}`;
}

function enrichBooking<
  T extends {
    totalAmount: unknown;
    discount: unknown;
    status?: BookingStatus;
    hallFee?: unknown;
    pricePerPlate?: unknown;
    otherCharges?: unknown;
    payments?: Array<{ amount: unknown }>;
    expenses?: Array<{ amount: unknown }>;
    adjustments?: Array<{ type: AdjustmentType; amount: unknown }>;
  }
>(booking: T) {
  const totalAmount = Number(booking.totalAmount || 0);
  const discount = Number(booking.discount || 0);
  const netAmount = Math.max(0, totalAmount - discount);
  const paidAmount = (booking.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const dueAmount = Math.max(0, netAmount - paidAmount);
  const totalExpenses = (booking.expenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const netProfit = netAmount - totalExpenses;

  const adjustments = booking.adjustments || [];
  const refundedAmount = adjustments
    .filter((a) => a.type === AdjustmentType.REFUND)
    .reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const forfeitedAmount = adjustments
    .filter((a) => a.type === AdjustmentType.FORFEITURE)
    .reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const refundableBalance =
    booking.status === BookingStatus.CANCELLED
      ? Math.max(0, paidAmount - forfeitedAmount - refundedAmount)
      : 0;

  return {
    ...booking,
    hallFee: Number(booking.hallFee || 0),
    pricePerPlate: Number(booking.pricePerPlate || 0),
    otherCharges: Number(booking.otherCharges || 0),
    totalAmount,
    discount,
    netAmount,
    paidAmount,
    dueAmount,
    totalExpenses,
    netProfit,
    refundedAmount,
    forfeitedAmount,
    refundableBalance,
  };
}

const createBookingSchema = z.object({
  hallId: z.string().min(1, 'Hall is required'),
  packageId: z.string().optional().nullable(),
  customerName: z.string().min(2, 'Customer name is required'),
  customerPhone: z.string().min(5, 'Customer phone is required'),
  customerEmail: z.string().email().optional().or(z.literal('')).nullable(),
  customerAddress: z.string().optional().nullable(),
  eventType: z.string().min(2, 'Event type is required'),
  eventDate: z.string().min(10, 'Event date is required'),
  shift: z.nativeEnum(Shift),
  guestCount: z.coerce.number().int().min(0).default(0),
  hallFee: z.coerce.number().min(0).optional(),
  pricePerPlate: z.coerce.number().min(0).optional(),
  otherCharges: z.coerce.number().min(0).optional().default(0),
  totalAmount: z.coerce.number().min(0, 'Total amount must be non-negative').optional(),
  discount: z.coerce.number().min(0).default(0),
  status: z.enum(['CONFIRMED', 'HOLD']).default('HOLD'),
  notes: z.string().optional().nullable(),
  advanceAmount: z.coerce.number().min(0).optional().default(0),
  paymentMethod: z.nativeEnum(PaymentMethod).optional().default(PaymentMethod.CASH),
  transactionId: z.string().optional().nullable(),
});

const expenseSchema = z.object({
  category: z.nativeEnum(ExpenseCategory),
  amount: z.coerce.number().positive('Expense amount must be greater than 0'),
  note: z.string().optional().nullable(),
  expenseDate: z.string().optional(),
});

const statusUpdateSchema = z.object({
  status: z.nativeEnum(BookingStatus),
});

const createPaymentSchema = z.object({
  amount: z.coerce.number().positive('Payment amount must be greater than 0'),
  paymentMethod: z.nativeEnum(PaymentMethod).default(PaymentMethod.CASH),
  transactionId: z.string().optional().nullable(),
  paymentDate: z.string().optional(),
  receivedBy: z.string().optional(),
});

const rescheduleSchema = z.object({
  eventDate: z.string().min(10, 'New event date is required'),
  shift: z.nativeEnum(Shift),
  hallId: z.string().optional(),
  rescheduleFee: z.coerce.number().min(0).optional().default(0),
  note: z.string().optional().nullable(),
});

const cancelBookingSchema = z.object({
  cancellationReason: z.string().min(2, 'Cancellation reason is required'),
  forfeitedAmount: z.coerce.number().min(0).optional().default(0),
  refundAmount: z.coerce.number().min(0).optional().default(0),
  note: z.string().optional().nullable(),
});

const adjustmentSchema = z.object({
  type: z.nativeEnum(AdjustmentType),
  amount: z.coerce.number().positive('Adjustment amount must be greater than 0'),
  note: z.string().optional().nullable(),
});

const BOOKING_DETAIL_INCLUDE = {
  hall: true,
  eventPackage: true,
  payments: { orderBy: { paymentDate: 'desc' as const } },
  expenses: { orderBy: { expenseDate: 'desc' as const } },
  adjustments: { orderBy: { createdAt: 'desc' as const } },
  organization: true,
};

// GET /api/bookings/summary
bookingRouter.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), 1));
    const monthEnd = new Date(Date.UTC(now.getFullYear(), now.getMonth() + 1, 1));
    const todayStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const next7End = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + 8));

    const activeBookings = await prisma.booking.findMany({
      where: {
        organizationId: orgId,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
      },
      include: {
        payments: true,
      },
    });

    let totalBookingsThisMonth = 0;
    let upcomingEventsNext7Days = 0;
    let totalRevenue = 0;
    let totalDueAmount = 0;

    for (const b of activeBookings) {
      if (b.eventDate >= monthStart && b.eventDate < monthEnd) {
        totalBookingsThisMonth += 1;
      }
      if (b.eventDate >= todayStart && b.eventDate < next7End) {
        upcomingEventsNext7Days += 1;
      }
      const enriched = enrichBooking(b);
      totalRevenue += enriched.paidAmount;
      totalDueAmount += enriched.dueAmount;
    }

    res.json(
      success({
        totalBookingsThisMonth,
        upcomingEventsNext7Days,
        totalRevenue,
        totalDueAmount,
      })
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/reports/financial (OWNER only)
bookingRouter.get('/reports/financial', requireRole('OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const bookings = await prisma.booking.findMany({
      where: {
        organizationId: orgId,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
      },
      include: {
        hall: true,
        payments: true,
      },
    });

    let totalBilled = 0;
    let totalDiscount = 0;
    let totalCollected = 0;
    let totalDue = 0;
    const byMethod: Record<string, number> = { CASH: 0, BKASH: 0, BANK: 0 };

    for (const b of bookings) {
      const e = enrichBooking(b);
      totalBilled += e.totalAmount;
      totalDiscount += e.discount;
      totalCollected += e.paidAmount;
      totalDue += e.dueAmount;
      for (const p of b.payments) {
        byMethod[p.paymentMethod] = (byMethod[p.paymentMethod] || 0) + Number(p.amount || 0);
      }
    }

    res.json(
      success({
        totalBookings: bookings.length,
        totalBilled,
        totalDiscount,
        netBilled: Math.max(0, totalBilled - totalDiscount),
        totalCollected,
        totalDue,
        byMethod,
      })
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/calendar?month=12&year=2026&hallId=...
bookingRouter.get('/calendar', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    await expireStaleHolds(orgId);
    const now = new Date();
    const month = Number(req.query.month) || now.getMonth() + 1;
    const year = Number(req.query.year) || now.getFullYear();
    const hallId = typeof req.query.hallId === 'string' && req.query.hallId.trim() !== '' ? req.query.hallId.trim() : undefined;

    if (month < 1 || month > 12 || year < 2000 || year > 2100) {
      throw ApiError.badRequest('INVALID_MONTH_YEAR', 'Invalid month or year');
    }

    const startDate = new Date(Date.UTC(year, month - 1, 1));
    const endDate = new Date(Date.UTC(year, month, 1));

    // Lightweight query for calendar - only select essential fields
    const bookings = await prisma.booking.findMany({
      where: {
        organizationId: orgId,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
        eventDate: {
          gte: startDate,
          lt: endDate,
        },
        ...(hallId ? { hallId } : {}),
      },
      select: {
        id: true,
        hallId: true,
        eventDate: true,
        shift: true,
        status: true,
        customerName: true,
        hall: { select: { id: true, name: true } },
      },
      orderBy: [{ eventDate: 'asc' }, { shift: 'asc' }],
    });

    res.json(success(bookings));
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/check-availability?date=2026-12-11&shift=DAY
bookingRouter.get('/check-availability', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    await expireStaleHolds(orgId);
    const dateParam = typeof req.query.date === 'string' ? req.query.date : '';
    if (!dateParam) {
      throw ApiError.badRequest('DATE_REQUIRED', 'Query parameter date (YYYY-MM-DD) is required');
    }
    const eventDate = parseDateOnly(dateParam);
    const shiftParam = typeof req.query.shift === 'string' && req.query.shift.trim() !== ''
      ? z.nativeEnum(Shift).parse(req.query.shift.trim().toUpperCase())
      : undefined;

    const [halls, bookings] = await Promise.all([
      prisma.hall.findMany({
        where: { organizationId: orgId },
        include: {
          parentHall: { select: { id: true, name: true } },
          childHalls: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'asc' },
      }),
      prisma.booking.findMany({
        where: {
          organizationId: orgId,
          eventDate,
          status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
          ...(shiftParam ? { shift: shiftParam } : {}),
        },
        include: {
          hall: { select: { id: true, name: true } },
          payments: true,
        },
      }),
    ]);

    const hallAvailability = halls.map((hall) => {
      const relatedIds = new Set<string>([
        hall.id,
        ...(hall.parentHallId ? [hall.parentHallId] : []),
        ...hall.childHalls.map((c) => c.id),
      ]);

      const dayBooking = bookings.find((b) => relatedIds.has(b.hallId) && b.shift === Shift.DAY) || null;
      const nightBooking = bookings.find((b) => relatedIds.has(b.hallId) && b.shift === Shift.NIGHT) || null;

      const dayConflictReason =
        dayBooking && dayBooking.hallId !== hall.id
          ? `Blocked because ${dayBooking.hall.name} is ${dayBooking.status}`
          : null;
      const nightConflictReason =
        nightBooking && nightBooking.hallId !== hall.id
          ? `Blocked because ${nightBooking.hall.name} is ${nightBooking.status}`
          : null;

      return {
        id: hall.id,
        name: hall.name,
        capacity: hall.capacity,
        basePrice: Number(hall.basePrice),
        description: hall.description,
        parentHallId: hall.parentHallId,
        dayAvailable: !dayBooking,
        nightAvailable: !nightBooking,
        dayStatus: dayBooking ? dayBooking.status : 'AVAILABLE',
        nightStatus: nightBooking ? nightBooking.status : 'AVAILABLE',
        dayConflictReason,
        nightConflictReason,
        dayBooking: dayBooking ? enrichBooking(dayBooking) : null,
        nightBooking: nightBooking ? enrichBooking(nightBooking) : null,
      };
    });

    const freeHalls = shiftParam
      ? hallAvailability.filter((h) => (shiftParam === Shift.DAY ? h.dayAvailable : h.nightAvailable))
      : hallAvailability.filter((h) => h.dayAvailable || h.nightAvailable);

    res.json(
      success({
        date: formatDateOnly(eventDate),
        shift: shiftParam || null,
        halls: hallAvailability,
        freeHalls,
      })
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings
bookingRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const hallId = typeof req.query.hallId === 'string' && req.query.hallId.trim() !== '' ? req.query.hallId.trim() : undefined;
    const status = typeof req.query.status === 'string' && req.query.status.trim() !== ''
      ? z.nativeEnum(BookingStatus).parse(req.query.status.trim().toUpperCase())
      : undefined;

    const bookings = await prisma.booking.findMany({
      where: {
        organizationId: orgId,
        ...(hallId ? { hallId } : {}),
        ...(status ? { status } : {}),
      },
      include: BOOKING_DETAIL_INCLUDE,
      orderBy: [{ eventDate: 'desc' }, { createdAt: 'desc' }],
    });

    res.json(success(bookings.map(enrichBooking)));
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/:id
bookingRouter.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await prisma.booking.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
      include: BOOKING_DETAIL_INCLUDE,
    });

    if (!booking) {
      throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
    }

    res.json(success(enrichBooking(booking)));
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings
bookingRouter.post('/', subscriptionGuard, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = createBookingSchema.parse(req.body);
    const orgId = req.user!.organizationId;
    const eventDate = parseDateOnly(body.eventDate);

    const created = await prisma.$transaction(async (tx) => {
      const hall = await tx.hall.findFirst({
        where: {
          id: body.hallId,
          organizationId: orgId,
        },
      });
      if (!hall) {
        throw ApiError.notFound('HALL_NOT_FOUND', 'Selected hall not found for your organization');
      }

      const conflict = await findSlotConflict(tx, {
        hallId: hall.id,
        eventDate,
        shift: body.shift,
      });

      if (conflict) {
        throw ApiError.conflict('SLOT_ALREADY_BOOKED', conflict.reason);
      }

      let resolvedPackageId: string | null = null;
      let resolvedHallFee = body.hallFee ?? 0;
      let resolvedPricePerPlate = body.pricePerPlate ?? 0;
      const resolvedOtherCharges = body.otherCharges ?? 0;

      if (body.packageId) {
        const pkg = await tx.eventPackage.findFirst({
          where: { id: body.packageId, organizationId: orgId },
        });
        if (!pkg) {
          throw ApiError.notFound('PACKAGE_NOT_FOUND', 'Selected event package not found');
        }
        resolvedPackageId = pkg.id;
        if (body.hallFee === undefined) {
          resolvedHallFee = Number(pkg.baseHallFee);
        }
        if (body.pricePerPlate === undefined) {
          resolvedPricePerPlate = Number(pkg.pricePerPlate);
        }
      }

      const usesItemizedPricing =
        body.packageId !== undefined ||
        body.hallFee !== undefined ||
        body.pricePerPlate !== undefined ||
        (body.otherCharges !== undefined && body.otherCharges > 0);

      const computedTotalAmount = usesItemizedPricing
        ? resolvedHallFee + body.guestCount * resolvedPricePerPlate + resolvedOtherCharges
        : body.totalAmount ?? Number(hall.basePrice);

      const holdExpiresAt =
        body.status === BookingStatus.HOLD
          ? new Date(Date.now() + 48 * 60 * 60 * 1000)
          : null;

      const booking = await tx.booking.create({
        data: {
          organizationId: orgId,
          hallId: hall.id,
          packageId: resolvedPackageId,
          customerName: body.customerName.trim(),
          customerPhone: body.customerPhone.trim(),
          customerEmail: body.customerEmail?.trim() || null,
          customerAddress: body.customerAddress?.trim() || null,
          eventType: body.eventType.trim(),
          eventDate,
          shift: body.shift,
          guestCount: body.guestCount,
          hallFee: resolvedHallFee,
          pricePerPlate: resolvedPricePerPlate,
          otherCharges: resolvedOtherCharges,
          totalAmount: computedTotalAmount,
          discount: body.discount,
          status: body.status,
          holdExpiresAt,
          notes: body.notes?.trim() || null,
          activeSlotKey: buildSlotKey(hall.id, eventDate, body.shift),
        },
      });

      if (body.advanceAmount && body.advanceAmount > 0) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            amount: body.advanceAmount,
            paymentMethod: body.paymentMethod,
            transactionId: body.transactionId?.trim() || null,
            paymentDate: new Date(),
            receivedBy: req.user!.name,
          },
        });
      }

      await logAudit(tx, {
        organizationId: orgId,
        userId: req.user!.userId,
        action: AuditAction.CREATE,
        entityType: 'Booking',
        entityId: booking.id,
        afterJson: {
          hallId: booking.hallId,
          eventDate: formatDateOnly(booking.eventDate),
          shift: booking.shift,
          status: booking.status,
          totalAmount: Number(booking.totalAmount),
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: BOOKING_DETAIL_INCLUDE,
      });
    });

    res.status(201).json(success(enrichBooking(created)));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/bookings/:id/status
bookingRouter.patch('/:id/status', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = statusUpdateSchema.parse(req.body);
    const orgId = req.user!.organizationId;

    const updated = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: {
          id: req.params.id,
          organizationId: orgId,
        },
      });

      if (!booking) {
        throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
      }

      // Only OWNER can approve/reject HOLD bookings
      if (booking.status === BookingStatus.HOLD && req.user!.role !== 'OWNER') {
        throw ApiError.forbidden(
          'OWNER_ONLY',
          'Only the Organization Owner can approve or reject HOLD bookings'
        );
      }

      let nextActiveSlotKey: string | null = booking.activeSlotKey;

      if (body.status === BookingStatus.CANCELLED) {
        nextActiveSlotKey = null;
      } else {
        const conflict = await findSlotConflict(tx, {
          hallId: booking.hallId,
          eventDate: booking.eventDate,
          shift: booking.shift,
          excludeBookingId: booking.id,
        });
        if (conflict) {
          throw ApiError.conflict('SLOT_ALREADY_BOOKED', conflict.reason);
        }
        nextActiveSlotKey = buildSlotKey(booking.hallId, booking.eventDate, booking.shift);
      }

      const nextBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: body.status,
          activeSlotKey: nextActiveSlotKey,
          ...(body.status === BookingStatus.CONFIRMED ? { holdExpiresAt: null } : {}),
        },
        include: BOOKING_DETAIL_INCLUDE,
      });

      await logAudit(tx, {
        organizationId: orgId,
        userId: req.user!.userId,
        action: AuditAction.STATUS_CHANGE,
        entityType: 'Booking',
        entityId: booking.id,
        beforeJson: { status: booking.status },
        afterJson: { status: body.status },
      });

      return nextBooking;
    });

    const enriched = enrichBooking(updated);

    // Trigger automated Email & SMS notification on CONFIRMED or CANCELLED (Step 10)
    if (updated.status === BookingStatus.CONFIRMED || updated.status === BookingStatus.CANCELLED) {
      notificationService
        .notifyBookingStatusChange({
          bookingId: updated.id,
          customerName: updated.customerName,
          customerPhone: updated.customerPhone,
          customerEmail: updated.customerEmail,
          eventType: updated.eventType,
          eventDate: updated.eventDate,
          shift: updated.shift,
          status: updated.status,
          totalAmount: enriched.totalAmount,
          discount: enriched.discount,
          paidAmount: enriched.paidAmount,
          dueAmount: enriched.dueAmount,
          hallName: updated.hall.name,
          organizationName: updated.organization.name,
          organizationPhone: updated.organization.phone,
        })
        .catch((err) => console.error('[Notification Error]', err));
    }

    res.json(success(enriched));
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/:id/payments
bookingRouter.post('/:id/payments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = createPaymentSchema.parse(req.body);
    const orgId = req.user!.organizationId;

    const booking = await prisma.booking.findFirst({
      where: {
        id: req.params.id,
        organizationId: orgId,
      },
      include: {
        payments: true,
      },
    });

    if (!booking) {
      throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
    }

    if (booking.status === BookingStatus.CANCELLED) {
      throw ApiError.badRequest('BOOKING_CANCELLED', 'Cannot add payment to a cancelled booking');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          bookingId: booking.id,
          amount: body.amount,
          paymentMethod: body.paymentMethod,
          transactionId: body.transactionId?.trim() || null,
          paymentDate: body.paymentDate ? new Date(body.paymentDate) : new Date(),
          receivedBy: body.receivedBy?.trim() || req.user!.name,
        },
      });

      await logAudit(tx, {
        organizationId: orgId,
        userId: req.user!.userId,
        action: AuditAction.PAYMENT,
        entityType: 'Payment',
        entityId: payment.id,
        afterJson: {
          bookingId: booking.id,
          amount: body.amount,
          paymentMethod: body.paymentMethod,
          receivedBy: payment.receivedBy,
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: BOOKING_DETAIL_INCLUDE,
      });
    });

    res.status(201).json(success(enrichBooking(updated)));
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/:id/reschedule (Step 14)
bookingRouter.post('/:id/reschedule', subscriptionGuard, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = rescheduleSchema.parse(req.body);
    const orgId = req.user!.organizationId;
    const newDate = parseDateOnly(body.eventDate);

    const updated = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id: req.params.id, organizationId: orgId },
      });
      if (!booking) {
        throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
      }
      if (booking.status === BookingStatus.CANCELLED) {
        throw ApiError.badRequest('BOOKING_CANCELLED', 'Cannot reschedule a cancelled booking');
      }

      const targetHallId = body.hallId || booking.hallId;
      const hall = await tx.hall.findFirst({
        where: { id: targetHallId, organizationId: orgId },
      });
      if (!hall) {
        throw ApiError.notFound('HALL_NOT_FOUND', 'Target hall not found');
      }

      const conflict = await findSlotConflict(tx, {
        hallId: targetHallId,
        eventDate: newDate,
        shift: body.shift,
        excludeBookingId: booking.id,
      });
      if (conflict) {
        throw ApiError.conflict('SLOT_ALREADY_BOOKED', conflict.reason);
      }

      const fee = body.rescheduleFee || 0;
      const nextTotalAmount = Number(booking.totalAmount) + fee;

      const nextBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          hallId: targetHallId,
          eventDate: newDate,
          shift: body.shift,
          totalAmount: nextTotalAmount,
          rescheduledFromId: `${booking.hallId}_${formatDateOnly(booking.eventDate)}_${booking.shift}`,
          activeSlotKey: buildSlotKey(targetHallId, newDate, body.shift),
        },
        include: BOOKING_DETAIL_INCLUDE,
      });

      if (fee > 0) {
        await tx.bookingAdjustment.create({
          data: {
            organizationId: orgId,
            bookingId: booking.id,
            type: AdjustmentType.RESCHEDULE_FEE,
            amount: fee,
            note: body.note?.trim() || `Rescheduled to ${formatDateOnly(newDate)} (${body.shift})`,
            createdBy: req.user!.name,
          },
        });
      }

      await logAudit(tx, {
        organizationId: orgId,
        userId: req.user!.userId,
        action: AuditAction.RESCHEDULE,
        entityType: 'Booking',
        entityId: booking.id,
        beforeJson: {
          hallId: booking.hallId,
          eventDate: formatDateOnly(booking.eventDate),
          shift: booking.shift,
          totalAmount: Number(booking.totalAmount),
        },
        afterJson: {
          hallId: targetHallId,
          eventDate: formatDateOnly(newDate),
          shift: body.shift,
          totalAmount: nextTotalAmount,
          rescheduleFee: fee,
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: nextBooking.id },
        include: BOOKING_DETAIL_INCLUDE,
      });
    });

    res.json(success(enrichBooking(updated)));
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/:id/cancel (Step 14)
bookingRouter.post('/:id/cancel', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = cancelBookingSchema.parse(req.body);
    const orgId = req.user!.organizationId;

    const updated = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id: req.params.id, organizationId: orgId },
        include: { payments: true },
      });
      if (!booking) {
        throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
      }
      if (booking.status === BookingStatus.HOLD && req.user!.role !== 'OWNER') {
        throw ApiError.forbidden('OWNER_ONLY', 'Only the Organization Owner can cancel/reject HOLD bookings');
      }

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: BookingStatus.CANCELLED,
          activeSlotKey: null,
          cancellationReason: body.cancellationReason.trim(),
        },
      });

      if (body.forfeitedAmount > 0) {
        await tx.bookingAdjustment.create({
          data: {
            organizationId: orgId,
            bookingId: booking.id,
            type: AdjustmentType.FORFEITURE,
            amount: body.forfeitedAmount,
            note: body.note?.trim() || `Cancellation forfeiture: ${body.cancellationReason.trim()}`,
            createdBy: req.user!.name,
          },
        });
      }

      if (body.refundAmount > 0) {
        await tx.bookingAdjustment.create({
          data: {
            organizationId: orgId,
            bookingId: booking.id,
            type: AdjustmentType.REFUND,
            amount: body.refundAmount,
            note: body.note?.trim() || `Cancellation refund: ${body.cancellationReason.trim()}`,
            createdBy: req.user!.name,
          },
        });
      }

      await logAudit(tx, {
        organizationId: orgId,
        userId: req.user!.userId,
        action: AuditAction.CANCEL,
        entityType: 'Booking',
        entityId: booking.id,
        beforeJson: { status: booking.status },
        afterJson: {
          status: BookingStatus.CANCELLED,
          cancellationReason: body.cancellationReason.trim(),
          forfeitedAmount: body.forfeitedAmount,
          refundAmount: body.refundAmount,
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: BOOKING_DETAIL_INCLUDE,
      });
    });

    res.json(success(enrichBooking(updated)));
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/:id/adjustments (Step 14)
bookingRouter.post('/:id/adjustments', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = adjustmentSchema.parse(req.body);
    const orgId = req.user!.organizationId;

    const updated = await prisma.$transaction(async (tx) => {
      const booking = await tx.booking.findFirst({
        where: { id: req.params.id, organizationId: orgId },
      });
      if (!booking) {
        throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
      }

      const beforeTotal = Number(booking.totalAmount);
      const beforeDiscount = Number(booking.discount);
      let nextTotal = beforeTotal;
      let nextDiscount = beforeDiscount;

      if (body.type === AdjustmentType.EXTRA_CHARGE || body.type === AdjustmentType.RESCHEDULE_FEE) {
        nextTotal += body.amount;
      } else if (body.type === AdjustmentType.DISCOUNT_ADJ) {
        nextDiscount += body.amount;
      }

      if (nextTotal !== beforeTotal || nextDiscount !== beforeDiscount) {
        await tx.booking.update({
          where: { id: booking.id },
          data: {
            totalAmount: nextTotal,
            discount: nextDiscount,
          },
        });
      }

      await tx.bookingAdjustment.create({
        data: {
          organizationId: orgId,
          bookingId: booking.id,
          type: body.type,
          amount: body.amount,
          note: body.note?.trim() || null,
          createdBy: req.user!.name,
        },
      });

      await logAudit(tx, {
        organizationId: orgId,
        userId: req.user!.userId,
        action: AuditAction.UPDATE,
        entityType: 'BookingAdjustment',
        entityId: booking.id,
        beforeJson: { totalAmount: beforeTotal, discount: beforeDiscount },
        afterJson: {
          type: body.type,
          amount: body.amount,
          totalAmount: nextTotal,
          discount: nextDiscount,
        },
      });

      return tx.booking.findUniqueOrThrow({
        where: { id: booking.id },
        include: BOOKING_DETAIL_INCLUDE,
      });
    });

    res.status(201).json(success(enrichBooking(updated)));
  } catch (err) {
    next(err);
  }
});

// GET /api/bookings/:bookingId/expenses
bookingRouter.get('/:bookingId/expenses', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const booking = await prisma.booking.findFirst({
      where: { id: req.params.bookingId, organizationId: req.user!.organizationId },
      select: { id: true },
    });
    if (!booking) {
      throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
    }

    const expenses = await prisma.eventExpense.findMany({
      where: { bookingId: booking.id, organizationId: req.user!.organizationId },
      orderBy: { expenseDate: 'desc' },
    });

    res.json(success(expenses.map((e) => ({ ...e, amount: Number(e.amount) }))));
  } catch (err) {
    next(err);
  }
});

// POST /api/bookings/:bookingId/expenses
bookingRouter.post('/:bookingId/expenses', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = expenseSchema.parse(req.body);
    const orgId = req.user!.organizationId;

    const booking = await prisma.booking.findFirst({
      where: { id: req.params.bookingId, organizationId: orgId },
      select: { id: true },
    });
    if (!booking) {
      throw ApiError.notFound('BOOKING_NOT_FOUND', 'Booking not found');
    }

    await prisma.eventExpense.create({
      data: {
        organizationId: orgId,
        bookingId: booking.id,
        category: body.category,
        amount: body.amount,
        note: body.note?.trim() || null,
        expenseDate: body.expenseDate ? new Date(body.expenseDate) : new Date(),
      },
    });

    const updated = await prisma.booking.findUniqueOrThrow({
      where: { id: booking.id },
      include: {
        hall: true,
        eventPackage: true,
        payments: { orderBy: { paymentDate: 'desc' } },
        expenses: { orderBy: { expenseDate: 'desc' } },
        organization: true,
      },
    });

    res.status(201).json(success(enrichBooking(updated)));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/bookings/:bookingId/expenses/:expenseId
bookingRouter.delete('/:bookingId/expenses/:expenseId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;
    const existing = await prisma.eventExpense.findFirst({
      where: {
        id: req.params.expenseId,
        bookingId: req.params.bookingId,
        organizationId: orgId,
      },
    });
    if (!existing) {
      throw ApiError.notFound('EXPENSE_NOT_FOUND', 'Expense record not found');
    }

    await prisma.eventExpense.delete({ where: { id: existing.id } });

    const updated = await prisma.booking.findUniqueOrThrow({
      where: { id: req.params.bookingId },
      include: {
        hall: true,
        eventPackage: true,
        payments: { orderBy: { paymentDate: 'desc' } },
        expenses: { orderBy: { expenseDate: 'desc' } },
        organization: true,
      },
    });

    res.json(success(enrichBooking(updated)));
  } catch (err) {
    next(err);
  }
});

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { PaymentMethod } from '@prisma/client';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { success } from '@utils/apiResponse';

export const cashHandoverRouter = Router();

cashHandoverRouter.use(requireRole('OWNER', 'MANAGER'));

const handoverSchema = z.object({
  handedOverBy: z.string().min(2).optional(),
  receivedBy: z.string().min(2, 'Receiver name is required'),
  handoverDate: z.string().optional(),
  cashAmount: z.coerce.number().min(0, 'Cash amount must be non-negative'),
  digitalAmount: z.coerce.number().min(0).optional().default(0),
  note: z.string().optional().nullable(),
});

// GET /api/cash-handovers/summary
cashHandoverRouter.get('/summary', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;

    const [payments, handovers] = await Promise.all([
      prisma.payment.findMany({
        where: {
          booking: { organizationId: orgId },
        },
        select: {
          amount: true,
          paymentMethod: true,
          paymentDate: true,
        },
      }),
      prisma.cashHandover.findMany({
        where: { organizationId: orgId },
        orderBy: [{ handoverDate: 'desc' }, { createdAt: 'desc' }],
      }),
    ]);

    const todayStr = new Date().toISOString().slice(0, 10);

    let totalCashCollected = 0;
    let totalDigitalCollected = 0;
    let todayCashCollected = 0;
    let todayDigitalCollected = 0;

    for (const p of payments) {
      const amt = Number(p.amount || 0);
      const isToday = p.paymentDate.toISOString().slice(0, 10) === todayStr;
      if (p.paymentMethod === PaymentMethod.CASH) {
        totalCashCollected += amt;
        if (isToday) todayCashCollected += amt;
      } else {
        totalDigitalCollected += amt;
        if (isToday) todayDigitalCollected += amt;
      }
    }

    const totalHandedOverCash = handovers.reduce((sum, h) => sum + Number(h.cashAmount || 0), 0);
    const unhandedCashBalance = Math.max(0, totalCashCollected - totalHandedOverCash);

    res.json(
      success({
        todayCashCollected,
        todayDigitalCollected,
        totalCashCollected,
        totalDigitalCollected,
        totalHandedOverCash,
        unhandedCashBalance,
        handovers: handovers.map((h) => ({
          ...h,
          cashAmount: Number(h.cashAmount),
          digitalAmount: Number(h.digitalAmount),
        })),
      })
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/cash-handovers
cashHandoverRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const handovers = await prisma.cashHandover.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: [{ handoverDate: 'desc' }, { createdAt: 'desc' }],
    });
    res.json(
      success(
        handovers.map((h) => ({
          ...h,
          cashAmount: Number(h.cashAmount),
          digitalAmount: Number(h.digitalAmount),
        }))
      )
    );
  } catch (err) {
    next(err);
  }
});

// POST /api/cash-handovers
cashHandoverRouter.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = handoverSchema.parse(req.body);
    const created = await prisma.cashHandover.create({
      data: {
        organizationId: req.user!.organizationId,
        handedOverBy: body.handedOverBy?.trim() || req.user!.name,
        receivedBy: body.receivedBy.trim(),
        handoverDate: body.handoverDate ? new Date(body.handoverDate) : new Date(),
        cashAmount: body.cashAmount,
        digitalAmount: body.digitalAmount,
        note: body.note?.trim() || null,
      },
    });
    res.status(201).json(
      success({
        ...created,
        cashAmount: Number(created.cashAmount),
        digitalAmount: Number(created.digitalAmount),
      })
    );
  } catch (err) {
    next(err);
  }
});

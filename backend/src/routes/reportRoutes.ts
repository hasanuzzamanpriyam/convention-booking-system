import { Router, Request, Response, NextFunction } from 'express';
import { BookingStatus } from '@prisma/client';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { success } from '@utils/apiResponse';

export const reportRouter = Router();

reportRouter.use(requireRole('OWNER'));

// GET /api/reports/event-pnl
reportRouter.get('/event-pnl', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const orgId = req.user!.organizationId;

    const bookings = await prisma.booking.findMany({
      where: {
        organizationId: orgId,
        status: { in: [BookingStatus.CONFIRMED, BookingStatus.HOLD] },
      },
      include: {
        hall: true,
        eventPackage: true,
        payments: true,
        expenses: true,
      },
      orderBy: { eventDate: 'desc' },
    });

    let totalRevenue = 0;
    let totalCollected = 0;
    let totalExpenses = 0;

    const items = bookings.map((b) => {
      const grossAmount = Number(b.totalAmount || 0);
      const discount = Number(b.discount || 0);
      const revenue = Math.max(0, grossAmount - discount);
      const paidAmount = b.payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const bookingExpenses = b.expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
      const netProfit = revenue - bookingExpenses;

      const expensesByCategory: Record<string, number> = {};
      for (const exp of b.expenses) {
        expensesByCategory[exp.category] = (expensesByCategory[exp.category] || 0) + Number(exp.amount || 0);
      }

      totalRevenue += revenue;
      totalCollected += paidAmount;
      totalExpenses += bookingExpenses;

      return {
        bookingId: b.id,
        customerName: b.customerName,
        eventType: b.eventType,
        eventDate: b.eventDate.toISOString().slice(0, 10),
        shift: b.shift,
        status: b.status,
        hallName: b.hall.name,
        packageName: b.eventPackage?.name || null,
        guestCount: b.guestCount,
        grossAmount,
        discount,
        revenue,
        paidAmount,
        totalExpenses: bookingExpenses,
        netProfit,
        expensesByCategory,
      };
    });

    res.json(
      success({
        summary: {
          totalEvents: items.length,
          totalRevenue,
          totalCollected,
          totalExpenses,
          totalNetProfit: totalRevenue - totalExpenses,
        },
        events: items,
      })
    );
  } catch (err) {
    next(err);
  }
});

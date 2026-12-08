import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { SubscriptionStatus } from '@prisma/client';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';

export const adminRouter = Router();

// All routes in adminRouter require SUPER_ADMIN
adminRouter.use(requireRole('SUPER_ADMIN'));

// GET /api/admin/stats
adminRouter.get('/stats', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const now = new Date();
    const [organizations, totalUsers, totalHalls, totalBookings, paymentsAgg] = await Promise.all([
      prisma.organization.findMany({
        include: { plan: true },
      }),
      prisma.user.count(),
      prisma.hall.count(),
      prisma.booking.count(),
      prisma.payment.aggregate({ _sum: { amount: true } }),
    ]);

    let activeSubscriptions = 0;
    let expiredSubscriptions = 0;
    let estimatedMonthlyPlanRevenue = 0;

    for (const org of organizations) {
      const isExpired =
        !org.isActive ||
        org.subscriptionStatus === SubscriptionStatus.CANCELLED ||
        (org.subscriptionExpiresAt !== null && org.subscriptionExpiresAt < now);

      if (isExpired) {
        expiredSubscriptions += 1;
      } else {
        activeSubscriptions += 1;
        if (org.plan) {
          estimatedMonthlyPlanRevenue += Number(org.plan.monthlyPrice || 0);
        }
      }
    }

    res.json(
      success({
        totalOrganizations: organizations.length,
        activeOrganizations: activeSubscriptions,
        expiredSubscriptions,
        trialOrganizations: organizations.filter((o) => o.subscriptionStatus === SubscriptionStatus.TRIAL).length,
        totalUsers,
        totalHalls,
        totalBookings,
        platformRevenue: Number(paymentsAgg._sum.amount || 0),
        estimatedMonthlyPlanRevenue,
      })
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/plans
adminRouter.get('/plans', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const plans = await prisma.subscriptionPlan.findMany({
      include: { _count: { select: { organizations: true } } },
      orderBy: { monthlyPrice: 'asc' },
    });
    res.json(
      success(
        plans.map((p) => ({
          ...p,
          monthlyPrice: Number(p.monthlyPrice),
        }))
      )
    );
  } catch (err) {
    next(err);
  }
});

const planSchema = z.object({
  name: z.string().min(2, 'Plan name is required'),
  monthlyPrice: z.coerce.number().min(0),
  maxHalls: z.coerce.number().int().min(1).default(5),
  smsEnabled: z.boolean().default(true),
  durationDays: z.coerce.number().int().min(1).default(30),
});

// POST /api/admin/plans
adminRouter.post('/plans', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = planSchema.parse(req.body);
    const created = await prisma.subscriptionPlan.create({
      data: {
        name: body.name.trim(),
        monthlyPrice: body.monthlyPrice,
        maxHalls: body.maxHalls,
        smsEnabled: body.smsEnabled,
        durationDays: body.durationDays,
      },
    });
    res.status(201).json(success({ ...created, monthlyPrice: Number(created.monthlyPrice) }));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/admin/plans/:id
adminRouter.patch('/plans/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = planSchema.partial().parse(req.body);
    const updated = await prisma.subscriptionPlan.update({
      where: { id: req.params.id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.monthlyPrice !== undefined && { monthlyPrice: body.monthlyPrice }),
        ...(body.maxHalls !== undefined && { maxHalls: body.maxHalls }),
        ...(body.smsEnabled !== undefined && { smsEnabled: body.smsEnabled }),
        ...(body.durationDays !== undefined && { durationDays: body.durationDays }),
      },
    });
    res.json(success({ ...updated, monthlyPrice: Number(updated.monthlyPrice) }));
  } catch (err) {
    next(err);
  }
});

// GET /api/admin/organizations
adminRouter.get('/organizations', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const organizations = await prisma.organization.findMany({
      include: {
        plan: true,
        _count: {
          select: {
            users: true,
            halls: true,
            bookings: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(
      success(
        organizations.map((org) => ({
          ...org,
          plan: org.plan ? { ...org.plan, monthlyPrice: Number(org.plan.monthlyPrice) } : null,
        }))
      )
    );
  } catch (err) {
    next(err);
  }
});

const subscriptionUpdateSchema = z.object({
  subscriptionStatus: z.nativeEnum(SubscriptionStatus).optional(),
  planId: z.string().optional().nullable(),
  isActive: z.boolean().optional(),
  extendDays: z.coerce.number().int().min(1).max(3650).optional(),
  subscriptionExpiresAt: z.string().optional().nullable(),
});

// PATCH /api/admin/organizations/:id/subscription
adminRouter.patch('/organizations/:id/subscription', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = subscriptionUpdateSchema.parse(req.body);
    const existing = await prisma.organization.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      throw ApiError.notFound('ORG_NOT_FOUND', 'Organization not found');
    }

    let nextExpiresAt = existing.subscriptionExpiresAt;
    if (body.extendDays) {
      const baseDate =
        existing.subscriptionExpiresAt && existing.subscriptionExpiresAt > new Date()
          ? new Date(existing.subscriptionExpiresAt)
          : new Date();
      baseDate.setDate(baseDate.getDate() + body.extendDays);
      nextExpiresAt = baseDate;
    } else if (body.subscriptionExpiresAt !== undefined) {
      nextExpiresAt = body.subscriptionExpiresAt ? new Date(body.subscriptionExpiresAt) : null;
    }

    const updated = await prisma.organization.update({
      where: { id: existing.id },
      data: {
        ...(body.subscriptionStatus !== undefined && { subscriptionStatus: body.subscriptionStatus }),
        ...(body.planId !== undefined && { planId: body.planId || null }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
        ...(nextExpiresAt !== existing.subscriptionExpiresAt && { subscriptionExpiresAt: nextExpiresAt }),
      },
      include: {
        plan: true,
        _count: {
          select: {
            users: true,
            halls: true,
            bookings: true,
          },
        },
      },
    });

    res.json(
      success({
        ...updated,
        plan: updated.plan ? { ...updated.plan, monthlyPrice: Number(updated.plan.monthlyPrice) } : null,
      })
    );
  } catch (err) {
    next(err);
  }
});

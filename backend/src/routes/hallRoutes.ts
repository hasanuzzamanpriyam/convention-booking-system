import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { subscriptionGuard } from '@middleware/subscriptionGuard';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';

export const hallRouter = Router();

const hallSchema = z.object({
  name: z.string().min(2, 'Hall name is required'),
  capacity: z.coerce.number().int().min(1, 'Capacity must be at least 1'),
  basePrice: z.coerce.number().min(0, 'Base price must be non-negative'),
  description: z.string().optional().nullable(),
});

// GET /api/halls
hallRouter.get('/', requireRole('OWNER', 'MANAGER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const halls = await prisma.hall.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'asc' },
    });
    res.json(success(halls));
  } catch (err) {
    next(err);
  }
});

// GET /api/halls/:id
hallRouter.get('/:id', requireRole('OWNER', 'MANAGER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hall = await prisma.hall.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
      },
    });
    if (!hall) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }
    res.json(success(hall));
  } catch (err) {
    next(err);
  }
});

// POST /api/halls
hallRouter.post('/', requireRole('OWNER'), subscriptionGuard, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = hallSchema.parse(req.body);
    const org = await prisma.organization.findUnique({
      where: { id: req.user!.organizationId },
      include: { plan: true, _count: { select: { halls: true } } },
    });
    if (org?.plan && org._count.halls >= org.plan.maxHalls) {
      throw new ApiError(
        402,
        'HALL_LIMIT_REACHED',
        `Your current plan (${org.plan.name}) allows up to ${org.plan.maxHalls} halls. Please upgrade your subscription.`
      );
    }
    const hall = await prisma.hall.create({
      data: {
        organizationId: req.user!.organizationId,
        name: body.name.trim(),
        capacity: body.capacity,
        basePrice: body.basePrice,
        description: body.description?.trim() || null,
      },
    });
    res.status(201).json(success(hall));
  } catch (err) {
    next(err);
  }
});

// PUT /api/halls/:id
hallRouter.put('/:id', requireRole('OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = hallSchema.partial().parse(req.body);
    const existing = await prisma.hall.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }
    const updated = await prisma.hall.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.capacity !== undefined && { capacity: body.capacity }),
        ...(body.basePrice !== undefined && { basePrice: body.basePrice }),
        ...(body.description !== undefined && { description: body.description?.trim() || null }),
      },
    });
    res.json(success(updated));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/halls/:id
hallRouter.patch('/:id', requireRole('OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = hallSchema.partial().parse(req.body);
    const existing = await prisma.hall.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }
    const updated = await prisma.hall.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.capacity !== undefined && { capacity: body.capacity }),
        ...(body.basePrice !== undefined && { basePrice: body.basePrice }),
        ...(body.description !== undefined && { description: body.description?.trim() || null }),
      },
    });
    res.json(success(updated));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/halls/:id
hallRouter.delete('/:id', requireRole('OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.hall.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }
    await prisma.hall.delete({ where: { id: existing.id } });
    res.json(success({ deleted: true, id: existing.id }));
  } catch (err) {
    next(err);
  }
});

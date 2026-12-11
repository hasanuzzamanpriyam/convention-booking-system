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
  parentHallId: z.string().optional().nullable(),
});

// GET /api/halls
hallRouter.get('/', requireRole('OWNER', 'MANAGER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const halls = await prisma.hall.findMany({
      where: { organizationId: req.user!.organizationId },
      select: {
        id: true,
        organizationId: true,
        parentHallId: true,
        name: true,
        capacity: true,
        basePrice: true,
        description: true,
        photos: true,
        createdAt: true,
        updatedAt: true,
        parentHall: { select: { id: true, name: true } },
        childHalls: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'asc' },
    });
    // Ensure photos is always an array (handle NULL from DB if migration not run)
    const safeHalls = halls.map(h => ({ ...h, photos: Array.isArray(h.photos) ? h.photos : [] }));
    res.json(success(safeHalls));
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
      select: {
        id: true,
        organizationId: true,
        parentHallId: true,
        name: true,
        capacity: true,
        basePrice: true,
        description: true,
        photos: true,
        createdAt: true,
        updatedAt: true,
        parentHall: { select: { id: true, name: true } },
        childHalls: { select: { id: true, name: true } },
      },
    });
    if (!hall) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }
    // Ensure photos is always an array
    const safeHall = { ...hall, photos: Array.isArray(hall.photos) ? hall.photos : [] };
    res.json(success(safeHall));
  } catch (err) {
    next(err);
  }
});

async function validateParentHall(orgId: string, parentHallId?: string | null, selfId?: string) {
  if (!parentHallId) return null;
  if (selfId && parentHallId === selfId) {
    throw ApiError.badRequest('INVALID_PARENT_HALL', 'A hall cannot be its own parent');
  }
  const parent = await prisma.hall.findFirst({
    where: { id: parentHallId, organizationId: orgId },
  });
  if (!parent) {
    throw ApiError.notFound('PARENT_HALL_NOT_FOUND', 'Parent hall not found in your organization');
  }
  return parent.id;
}

// POST /api/halls
hallRouter.post('/', requireRole('OWNER'), subscriptionGuard, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = hallSchema.parse(req.body);
    const orgId = req.user!.organizationId;
    const org = await prisma.organization.findUnique({
      where: { id: orgId },
      include: { plan: true, _count: { select: { halls: true } } },
    });
    if (org?.plan && org._count.halls >= org.plan.maxHalls) {
      throw new ApiError(
        402,
        'HALL_LIMIT_REACHED',
        `Your current plan (${org.plan.name}) allows up to ${org.plan.maxHalls} halls. Please upgrade your subscription.`
      );
    }

    const parentId = await validateParentHall(orgId, body.parentHallId);

    const hall = await prisma.hall.create({
      data: {
        organizationId: orgId,
        parentHallId: parentId,
        name: body.name.trim(),
        capacity: body.capacity,
        basePrice: body.basePrice,
        description: body.description?.trim() || null,
        photos: [],
      },
      select: {
        id: true,
        organizationId: true,
        parentHallId: true,
        name: true,
        capacity: true,
        basePrice: true,
        description: true,
        photos: true,
        createdAt: true,
        updatedAt: true,
        parentHall: { select: { id: true, name: true } },
        childHalls: { select: { id: true, name: true } },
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
    const orgId = req.user!.organizationId;
    const existing = await prisma.hall.findFirst({
      where: { id: req.params.id, organizationId: orgId },
    });
    if (!existing) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }

    const parentId =
      body.parentHallId !== undefined
        ? await validateParentHall(orgId, body.parentHallId, existing.id)
        : undefined;

    const updated = await prisma.hall.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.capacity !== undefined && { capacity: body.capacity }),
        ...(body.basePrice !== undefined && { basePrice: body.basePrice }),
        ...(body.description !== undefined && { description: body.description?.trim() || null }),
        ...(parentId !== undefined && { parentHallId: parentId }),
      },
      select: {
        id: true,
        organizationId: true,
        parentHallId: true,
        name: true,
        capacity: true,
        basePrice: true,
        description: true,
        photos: true,
        createdAt: true,
        updatedAt: true,
        parentHall: { select: { id: true, name: true } },
        childHalls: { select: { id: true, name: true } },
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
    const orgId = req.user!.organizationId;
    const existing = await prisma.hall.findFirst({
      where: { id: req.params.id, organizationId: orgId },
    });
    if (!existing) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }

    const parentId =
      body.parentHallId !== undefined
        ? await validateParentHall(orgId, body.parentHallId, existing.id)
        : undefined;

    const updated = await prisma.hall.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.capacity !== undefined && { capacity: body.capacity }),
        ...(body.basePrice !== undefined && { basePrice: body.basePrice }),
        ...(body.description !== undefined && { description: body.description?.trim() || null }),
        ...(parentId !== undefined && { parentHallId: parentId }),
      },
      select: {
        id: true,
        organizationId: true,
        parentHallId: true,
        name: true,
        capacity: true,
        basePrice: true,
        description: true,
        photos: true,
        createdAt: true,
        updatedAt: true,
        parentHall: { select: { id: true, name: true } },
        childHalls: { select: { id: true, name: true } },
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

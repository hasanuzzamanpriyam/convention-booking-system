import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';

export const packageRouter = Router();

const packageSchema = z.object({
  name: z.string().min(2, 'Package name is required'),
  pricePerPlate: z.coerce.number().min(0, 'Price per plate must be non-negative'),
  baseHallFee: z.coerce.number().min(0, 'Base hall fee must be non-negative'),
  description: z.string().optional().nullable(),
  isActive: z.boolean().optional().default(true),
});

// GET /api/packages
packageRouter.get('/', requireRole('OWNER', 'MANAGER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const packages = await prisma.eventPackage.findMany({
      where: { organizationId: req.user!.organizationId },
      orderBy: { createdAt: 'desc' },
    });
    res.json(
      success(
        packages.map((p) => ({
          ...p,
          pricePerPlate: Number(p.pricePerPlate),
          baseHallFee: Number(p.baseHallFee),
        }))
      )
    );
  } catch (err) {
    next(err);
  }
});

// POST /api/packages
packageRouter.post('/', requireRole('OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = packageSchema.parse(req.body);
    const created = await prisma.eventPackage.create({
      data: {
        organizationId: req.user!.organizationId,
        name: body.name.trim(),
        pricePerPlate: body.pricePerPlate,
        baseHallFee: body.baseHallFee,
        description: body.description?.trim() || null,
        isActive: body.isActive,
      },
    });
    res.status(201).json(
      success({
        ...created,
        pricePerPlate: Number(created.pricePerPlate),
        baseHallFee: Number(created.baseHallFee),
      })
    );
  } catch (err) {
    next(err);
  }
});

// PUT /api/packages/:id
packageRouter.put('/:id', requireRole('OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = packageSchema.partial().parse(req.body);
    const existing = await prisma.eventPackage.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) {
      throw ApiError.notFound('PACKAGE_NOT_FOUND', 'Event package not found');
    }

    const updated = await prisma.eventPackage.update({
      where: { id: existing.id },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.pricePerPlate !== undefined && { pricePerPlate: body.pricePerPlate }),
        ...(body.baseHallFee !== undefined && { baseHallFee: body.baseHallFee }),
        ...(body.description !== undefined && { description: body.description?.trim() || null }),
        ...(body.isActive !== undefined && { isActive: body.isActive }),
      },
    });
    res.json(
      success({
        ...updated,
        pricePerPlate: Number(updated.pricePerPlate),
        baseHallFee: Number(updated.baseHallFee),
      })
    );
  } catch (err) {
    next(err);
  }
});

// DELETE /api/packages/:id
packageRouter.delete('/:id', requireRole('OWNER'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.eventPackage.findFirst({
      where: { id: req.params.id, organizationId: req.user!.organizationId },
    });
    if (!existing) {
      throw ApiError.notFound('PACKAGE_NOT_FOUND', 'Event package not found');
    }
    await prisma.eventPackage.delete({ where: { id: existing.id } });
    res.json(success({ deleted: true, id: existing.id }));
  } catch (err) {
    next(err);
  }
});

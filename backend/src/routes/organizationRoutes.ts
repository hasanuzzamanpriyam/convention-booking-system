import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';

export const organizationRouter = Router();

organizationRouter.use(requireRole('OWNER'));

const updateOrgSchema = z.object({
  name: z.string().min(2, 'Organization name is required').optional(),
  address: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  logo: z.string().optional().nullable(),
});

// GET /api/organization
organizationRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const org = await prisma.organization.findUnique({
      where: { id: req.user!.organizationId },
    });
    if (!org) {
      throw ApiError.notFound('ORG_NOT_FOUND', 'Organization not found');
    }
    res.json(success(org));
  } catch (err) {
    next(err);
  }
});

// PATCH /api/organization
organizationRouter.patch('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = updateOrgSchema.parse(req.body);
    const updated = await prisma.organization.update({
      where: { id: req.user!.organizationId },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.address !== undefined && { address: body.address?.trim() || null }),
        ...(body.phone !== undefined && { phone: body.phone?.trim() || null }),
        ...(body.logo !== undefined && { logo: body.logo?.trim() || null }),
      },
    });
    res.json(success(updated));
  } catch (err) {
    next(err);
  }
});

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
  slug: z.string().min(2, 'Slug must be at least 2 characters').max(100).regex(/^[a-z0-9-]+$/, 'Slug can only contain lowercase letters, numbers, and hyphens').optional(),
  address: z.string().optional().nullable(),
  city: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  logo: z.string().optional().nullable(),
});

// GET /api/organization
organizationRouter.get('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const org = await prisma.organization.findUnique({
      where: { id: req.user!.organizationId },
      select: {
        id: true,
        name: true,
        slug: true,
        address: true,
        city: true,
        phone: true,
        description: true,
        logo: true,
        subscriptionStatus: true,
        planId: true,
        subscriptionExpiresAt: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
        plan: {
          select: {
            id: true,
            name: true,
            monthlyPrice: true,
            maxHalls: true,
            smsEnabled: true,
            durationDays: true,
          },
        },
      },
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
    
    // Check slug uniqueness if provided
    if (body.slug) {
      const existingSlug = await prisma.organization.findUnique({
        where: { slug: body.slug.toLowerCase() },
      });
      if (existingSlug && existingSlug.id !== req.user!.organizationId) {
        throw ApiError.badRequest('SLUG_TAKEN', 'This slug is already in use');
      }
    }

    const updated = await prisma.organization.update({
      where: { id: req.user!.organizationId },
      data: {
        ...(body.name !== undefined && { name: body.name.trim() }),
        ...(body.slug !== undefined && { slug: body.slug.toLowerCase().trim() }),
        ...(body.address !== undefined && { address: body.address?.trim() || null }),
        ...(body.city !== undefined && { city: body.city?.trim() || null }),
        ...(body.phone !== undefined && { phone: body.phone?.trim() || null }),
        ...(body.description !== undefined && { description: body.description?.trim() || null }),
        ...(body.logo !== undefined && { logo: body.logo?.trim() || null }),
      },
    });
    res.json(success(updated));
  } catch (err) {
    next(err);
  }
});

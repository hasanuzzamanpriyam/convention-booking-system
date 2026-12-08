import { Router, Request, Response, NextFunction } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { Role } from '@prisma/client';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';

export const userRouter = Router();

// Only OWNER can manage MANAGER accounts for their own organization
userRouter.use(requireRole('OWNER'));

const createManagerSchema = z.object({
  name: z.string().min(2, 'Manager name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

// GET /api/users/managers
userRouter.get('/managers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const managers = await prisma.user.findMany({
      where: {
        organizationId: req.user!.organizationId,
        role: Role.MANAGER,
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(success(managers));
  } catch (err) {
    next(err);
  }
});

// POST /api/users/managers
userRouter.post('/managers', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = createManagerSchema.parse(req.body);
    const normalizedEmail = body.email.toLowerCase().trim();

    const existing = await prisma.user.findUnique({ where: { email: normalizedEmail } });
    if (existing) {
      throw ApiError.conflict('EMAIL_EXISTS', 'A user with this email already exists');
    }

    const passwordHash = await bcrypt.hash(body.password, 10);

    const manager = await prisma.user.create({
      data: {
        organizationId: req.user!.organizationId,
        name: body.name.trim(),
        email: normalizedEmail,
        passwordHash,
        role: Role.MANAGER,
      },
      select: {
        id: true,
        organizationId: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    });

    res.status(201).json(success(manager));
  } catch (err) {
    next(err);
  }
});

// DELETE /api/users/managers/:id
userRouter.delete('/managers/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const existing = await prisma.user.findFirst({
      where: {
        id: req.params.id,
        organizationId: req.user!.organizationId,
        role: Role.MANAGER,
      },
    });

    if (!existing) {
      throw ApiError.notFound('MANAGER_NOT_FOUND', 'Manager not found in your organization');
    }

    await prisma.user.delete({ where: { id: existing.id } });
    res.json(success({ deleted: true, id: existing.id }));
  } catch (err) {
    next(err);
  }
});

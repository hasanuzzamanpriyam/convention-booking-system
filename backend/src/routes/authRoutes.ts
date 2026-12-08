import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '@config/database';
import { config } from '@config/index';
import { authMiddleware, JwtPayload } from '@middleware/authMiddleware';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';

export const authRouter = Router();

const registerSchema = z.object({
  organizationName: z.string().min(2, 'Organization name is required'),
  organizationAddress: z.string().optional(),
  organizationPhone: z.string().optional(),
  name: z.string().min(2, 'Owner name is required'),
  email: z.string().email('Valid email is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

// Rate limiter for auth endpoints: 10 requests per 15 minutes
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 10,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many requests, please try again later',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60) || 'venue';
}

// POST /api/auth/register -> creates Organization + OWNER User and returns JWT
authRouter.post('/register', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = registerSchema.parse(req.body);

    const existingUser = await prisma.user.findUnique({
      where: { email: body.email.toLowerCase() },
    });
    if (existingUser) {
      throw ApiError.conflict('EMAIL_EXISTS', 'An account with this email already exists');
    }

    // Increased salt rounds from 10 to 12 for better security
    const passwordHash = await bcrypt.hash(body.password, 12);

    const result = await prisma.$transaction(async (tx) => {
      const baseSlug = slugify(body.organizationName);
      const existingSlug = await tx.organization.findUnique({ where: { slug: baseSlug } });
      const uniqueSlug = existingSlug ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

      const trialExpiry = new Date();
      trialExpiry.setDate(trialExpiry.getDate() + 14);

      const organization = await tx.organization.create({
        data: {
          name: body.organizationName.trim(),
          slug: uniqueSlug,
          address: body.organizationAddress?.trim() || null,
          phone: body.organizationPhone?.trim() || null,
          subscriptionStatus: 'TRIAL',
          subscriptionExpiresAt: trialExpiry,
          isActive: true,
        },
        include: { plan: true },
      });

      const user = await tx.user.create({
        data: {
          organizationId: organization.id,
          name: body.name.trim(),
          email: body.email.toLowerCase().trim(),
          passwordHash,
          role: 'OWNER',
        },
      });

      return { organization, user };
    });

    const token = signToken({
      userId: result.user.id,
      organizationId: result.organization.id,
      role: result.user.role,
      email: result.user.email,
      name: result.user.name,
    });

    res.status(201).json(
      success({
        token,
        user: {
          id: result.user.id,
          organizationId: result.user.organizationId,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
        },
        organization: result.organization,
      })
    );
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/login -> verifies credentials and returns JWT
authRouter.post('/login', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({
      where: { email: body.email.toLowerCase().trim() },
      include: { organization: { include: { plan: true } } },
    });

    if (!user) {
      throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const isMatch = await bcrypt.compare(body.password, user.passwordHash);
    if (!isMatch) {
      throw ApiError.unauthorized('INVALID_CREDENTIALS', 'Invalid email or password');
    }

    const token = signToken({
      userId: user.id,
      organizationId: user.organizationId,
      role: user.role,
      email: user.email,
      name: user.name,
    });

    res.json(
      success({
        token,
        user: {
          id: user.id,
          organizationId: user.organizationId,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        organization: user.organization,
      })
    );
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me -> returns current authenticated user + organization
authRouter.get('/me', authMiddleware, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const user = await prisma.user.findFirst({
      where: {
        id: req.user!.userId,
        organizationId: req.user!.organizationId,
      },
      select: {
        id: true,
        organizationId: true,
        name: true,
        email: true,
        role: true,
        organization: { include: { plan: true } },
      },
    });

    if (!user) {
      throw ApiError.unauthorized('USER_NOT_FOUND', 'User not found');
    }

    res.json(
      success({
        user: {
          id: user.id,
          organizationId: user.organizationId,
          name: user.name,
          email: user.email,
          role: user.role,
        },
        organization: user.organization,
      })
    );
  } catch (err) {
    next(err);
  }
});
import { Router, Request, Response, NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '@config/database';
import { config } from '@config/index';
import { authMiddleware, JwtPayload } from '@middleware/authMiddleware';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';
import { notificationService } from '@services/notification.service';

export const authRouter = Router();

const registerSchema = z.object({
  organizationName: z.string().min(2, 'Organization name is required'),
  organizationAddress: z.string().optional(),
  organizationPhone: z.string().optional(),
  name: z.string().min(2, 'Owner name is required'),
  email: z.string().email('Valid email is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Za-z]/, 'Password must contain at least one letter')
    .regex(/[0-9]/, 'Password must contain at least one number'),
});

const loginSchema = z.object({
  email: z.string().email('Valid email is required'),
  password: z.string().min(1, 'Password is required'),
});

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Za-z]/, 'Password must contain at least one letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: passwordSchema,
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: passwordSchema,
});

// Rate limiter for auth endpoints: 5 requests per 15 minutes
const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5,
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

// Rate limiter for change-password: 5 requests per 15 minutes
const changePasswordRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Too many password change attempts, please try again later',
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

// POST /api/auth/change-password -> change password for authenticated user
authRouter.post('/change-password', authMiddleware, changePasswordRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = changePasswordSchema.parse(req.body);
    const userId = req.user!.userId;

    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw ApiError.unauthorized('USER_NOT_FOUND', 'User not found');
    }

    const isMatch = await bcrypt.compare(body.currentPassword, user.passwordHash);
    if (!isMatch) {
      throw ApiError.unauthorized('INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
    }

    const newPasswordHash = await bcrypt.hash(body.newPassword, 12);

    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newPasswordHash },
    });

    res.json(success({ message: 'Password changed successfully' }));
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/forgot-password -> send password reset link
authRouter.post('/forgot-password', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = forgotPasswordSchema.parse(req.body);
    const email = body.email.toLowerCase().trim();

    const user = await prisma.user.findUnique({ where: { email } });
    // Always return success to prevent email enumeration
    const successResponse = success({ message: 'If an account exists, a password reset link has been sent' });

    if (!user) {
      return res.json(successResponse);
    }

    // Generate secure random token
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = await bcrypt.hash(rawToken, 12);
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Invalidate any existing unused tokens for this user
    await prisma.passwordResetToken.updateMany({
      where: { userId: user.id, used: false },
      data: { used: true },
    });

    // Create new token
    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    // Send reset email (non-blocking)
    const resetUrl = `${config.frontendUrl}/reset-password?token=${rawToken}`;
    notificationService.sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
    }).catch((err) => console.error('[Password Reset Email Error]', err));

    res.json(successResponse);
  } catch (err) {
    next(err);
  }
});

// POST /api/auth/reset-password -> reset password with token
authRouter.post('/reset-password', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = resetPasswordSchema.parse(req.body);

    // Find valid token (not used, not expired)
    const tokens = await prisma.passwordResetToken.findMany({
      where: {
        used: false,
        expiresAt: { gt: new Date() },
      },
      include: { user: true },
    });

    let validToken: { id: string; userId: string; user: { id: string; email: string } } | null = null;

    for (const token of tokens) {
      const isMatch = await bcrypt.compare(body.token, token.tokenHash);
      if (isMatch) {
        validToken = { id: token.id, userId: token.userId, user: token.user };
        break;
      }
    }

    if (!validToken) {
      throw ApiError.badRequest('INVALID_RESET_TOKEN', 'Invalid or expired reset token');
    }

    const newPasswordHash = await bcrypt.hash(body.password, 12);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: validToken.userId },
        data: { passwordHash: newPasswordHash },
      }),
      prisma.passwordResetToken.update({
        where: { id: validToken.id },
        data: { used: true },
      }),
    ]);

    res.json(success({ message: 'Password has been reset successfully' }));
  } catch (err) {
    next(err);
  }
});
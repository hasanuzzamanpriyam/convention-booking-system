# Task 2b Review Package

## Plan File
C:\laragon\www\convention-booking-system\docs\superpowers\plans\2026-12-10-production-launch-essentials.md

## Task Brief
C:\laragon\www\convention-booking-system\.superpowers\sdd\2026-12-10-production-launch-essentials\task-2b-brief.md

## Implementer Report
C:\laragon\www\convention-booking-system\.superpowers\sdd\2026-12-10-production-launch-essentials\task-2b-report.md

## Commit Range
BASE: 2763e06
HEAD: aa26e55

## Git Diff --stat (relevant files)
 backend/src/routes/authRoutes.ts                   |  155 ++
 backend/src/services/notification.service.ts       |   20 +

## Git Diff -U10 (relevant files)
```diff
diff --git a/backend/src/routes/authRoutes.ts b/backend/src/routes/authRoutes.ts
index 122524e..1d9e784 100644
--- a/backend/src/routes/authRoutes.ts
+++ b/backend/src/routes/authRoutes.ts
@@ -2,12 +2,14 @@ import { Router, Request, Response, NextFunction } from 'express';
 import rateLimit from 'express-rate-limit';
 import bcrypt from 'bcryptjs';
 import jwt from 'jsonwebtoken';
+import crypto from 'crypto';
 import { z } from 'zod';
 import { prisma } from '@config/database';
 import { config } from '@config/index';
 import { authMiddleware, JwtPayload } from '@middleware/authMiddleware';
 import { ApiError} from '@utils/apiError';
 import { success } from '@utils/apiResponse';
+import { notificationService } from '@services/notification.service';
 
 export const authRouter = Router();
 
@@ -25,6 +27,20 @@ const loginSchema = z.object({
   password: z.string().min(1, 'Password is required'),
 });
 
+const changePasswordSchema = z.object({
+  currentPassword: z.string().min(1, 'Current password is required'),
+  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
+});
+
+const forgotPasswordSchema = z.object({
+  email: z.string().email('Valid email is required'),
+});
+
+const resetPasswordSchema = z.object({
+  token: z.string().min(1, 'Reset token is required'),
+  password: z.string().min(6, 'Password must be at least 6 characters'),
+});
+
 // Rate limiter for auth endpoints: 10 requests per 15 minutes
 const authRateLimiter = rateLimit({
   windowMs: 15 * 60 * 1000, // 15 minutes
@@ -40,6 +56,21 @@ const authRateLimiter = rateLimit({
   legacyHeaders: false,
 });
 
+// Rate limiter for change-password: 5 requests per 15 minutes
+const changePasswordRateLimiter = rateLimit({
+  windowMs: 15 * 60 * 1000,
+  max: 5,
+  message: {
+    success: false,
+    error: {
+      code: 'RATE_LIMIT_EXCEEDED',
+      message: 'Too many password change attempts, please try again later',
+    },
+  },
+  standardHeaders: true,
+  legacyHeaders: false,
+});
+
 function signToken(payload: JwtPayload): string {
   return jwt.sign(payload, config.jwtSecret, {
     expiresIn: config.jwtExpiresIn as jwt.SignOptions['expiresIn'],
@@ -213,4 +244,128 @@ authRouter.get('/me', authMiddleware, async (req: Request, res: Response, next:
   } catch (err) {
     next(err);
   }
+});
+
+// POST /api/auth/change-password -> change password for authenticated user
+authRouter.post('/change-password', authMiddleware, changePasswordRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
+  try {
+    const body = changePasswordSchema.parse(req.body);
+    const userId = req.user!.userId;
+
+    const user = await prisma.user.findUnique({ where: { id: userId } });
+    if (!user) {
+      throw ApiError.unauthorized('USER_NOT_FOUND', 'User not found');
+    }
+
+    const isMatch = await bcrypt.compare(body.currentPassword, user.passwordHash);
+    if (!isMatch) {
+      throw ApiError.unauthorized('INVALID_CURRENT_PASSWORD', 'Current password is incorrect');
+    }
+
+    const newPasswordHash = await bcrypt.hash(body.newPassword, 12);
+
+    await prisma.user.update({
+      where: { id: userId },
+      data: { passwordHash: newPasswordHash },
+    });
+
+    res.json(success({ message: 'Password changed successfully' }));
+  } catch (err) {
+    next(err);
+  }
+});
+
+// POST /api/auth/forgot-password -> send password reset link
+authRouter.post('/forgot-password', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
+  try {
+    const body = forgotPasswordSchema.parse(req.body);
+    const email = body.email.toLowerCase().trim();
+
+    const user = await prisma.user.findUnique({ where: { email } });
+    // Always return success to prevent email enumeration
+    const successResponse = success({ message: 'If an account exists, a password reset link has been sent' });
+
+    if (!user) {
+      return res.json(successResponse);
+    }
+
+    // Generate secure random token
+    const rawToken = crypto.randomBytes(32).toString('hex');
+    const tokenHash = await bcrypt.hash(rawToken, 12);
+    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
+
+    // Invalidate any existing unused tokens for this user
+    await prisma.passwordResetToken.updateMany({
+      where: { userId: user.id, used: false },
+      data: { used: true },
+    });
+
+    // Create new token
+    await prisma.passwordResetToken.create({
+      data: {
+        userId: user.id,
+        tokenHash,
+        expiresAt,
+      },
+    });
+
+    // Send reset email (non-blocking)
+    const resetUrl = `${config.frontendUrl}/reset-password?token=${rawToken}`;
+    notificationService.sendPasswordResetEmail({
+      to: user.email,
+      name: user.name,
+      resetUrl,
+    }).catch((err) => console.error('[Password Reset Email Error]', err));
+
+    res.json(successResponse);
+  } catch (err) {
+    next(err);
+  }
+});
+
+// POST /api/auth/reset-password -> reset password with token
+authRouter.post('/reset-password', authRateLimiter, async (req: Request, res: Response, next: NextFunction) => {
+  try {
+    const body = resetPasswordSchema.parse(req.body);
+
+    // Find valid token (not used, not expired)
+    const tokens = await prisma.passwordResetToken.findMany({
+      where: {
+        used: false,
+        expiresAt: { gt: new Date() },
+      },
+      include: { user: true },
+    });
+
+    let validToken: { id: string; userId: string; user: { id: string; email: string } } | null = null;
+
+    for (const token of tokens) {
+      const isMatch = await bcrypt.compare(body.token, token.tokenHash);
+      if (isMatch) {
+        validToken = { id: token.id, userId: token.userId, user: token.user };
+        break;
+      }
+    }
+
+    if (!validToken) {
+      throw ApiError.badRequest('INVALID_RESET_TOKEN', 'Invalid or expired reset token');
+    }
+
+    const newPasswordHash = await bcrypt.hash(body.password, 12);
+
+    await prisma.$transaction([
+      prisma.user.update({
+        where: { id: validToken.userId },
+        data: { passwordHash: newPasswordHash },
+      }),
+      prisma.passwordResetToken.update({
+        where: { id: validToken.id },
+        data: { used: true },
+      }),
+    ]);
+
+    res.json(success({ message: 'Password has been reset successfully' }));
+  } catch (err) {
+    next(err);
+  }
 });
```

```diff
diff --git a/backend/src/services/notification.service.ts b/backend/src/services/notification.service.ts
index 3cd958d..4bcca78 100644
--- a/backend/src/services/notification.service.ts
+++ b/backend/src/services/notification.service.ts
@@ -191,6 +191,26 @@ class NotificationService {
       message: `${ctx.organizationName}: Booking ${refCode} (${ctx.hallName}, ${dateStr} ${ctx.shift}) is ${statusLabel}. Paid: BDT ${ctx.paidAmount}, Due: BDT ${ctx.dueAmount}.`,
     });
   }
+
+  async sendPasswordResetEmail(params: {
+    to: string;
+    name: string;
+    resetUrl: string;
+  }): Promise<void> {
+    const { to, name, resetUrl } = params;
+    await this.sendEmail({
+      to,
+      subject: 'Password Reset Request',
+      text: `Hello ${name},\n\nYou requested a password reset. Click the link below to reset your password:\n\n${resetUrl}\n\nThis link will expire in 1 hour.\n\nIf you didn't request this, please ignore this email.`,
+      html: `
+        <p>Hello ${name},</p>
+        <p>You requested a password reset. Click the link below to reset your password:</p>
+        <p><a href="${resetUrl}">${resetUrl}</a></p>
+        <p>This link will expire in 1 hour.</p>
+        <p>If you didn't request this, please ignore this email.</p>
+      `,
+    });
+  }
 }
 
 export const notificationService = new NotificationService();
```

## Global Constraints (from plan)
- Follow existing code style: path aliases, Zod validation, ApiError/ApiResponse utilities, authMiddleware + requireRole
- Password hashing: bcrypt with 12 rounds (consistent with authRoutes.ts)
- Rate limiting: use existing express-rate-limit pattern (10 req/15min for auth, 5 req/15min for change-password)
- Notification service: reuse existing notificationService pattern with SMTP fallback logging

## Task Requirements (from brief)
1. Add imports (crypto, notificationService) and three Zod schemas
2. Add changePasswordRateLimiter (5 req/15min)
3. Add POST /api/auth/change-password endpoint (authenticated, validates current password, hashes new with bcrypt 12 rounds)
4. Add POST /api/auth/forgot-password endpoint (public, prevents email enumeration, generates secure token, stores hash, sends reset link via notificationService)
5. Add POST /api/auth/reset-password endpoint (public, finds token by hash comparison, validates expiry/used flag, updates password, marks token used)
6. Add sendPasswordResetEmail to notificationService
7. Verify build passes

## Implementer Report Summary
- Status: DONE
- Commits: aa26e55
- Test: PASS (npm run build successful)
- Concerns: None
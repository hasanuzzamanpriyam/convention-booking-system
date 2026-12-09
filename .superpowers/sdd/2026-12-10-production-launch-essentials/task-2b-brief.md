# Task 2b Brief: Backend Auth Routes - Change Password, Forgot Password, Reset Password

## Task Description
Extend authRoutes.ts with three new endpoints for password management:
- POST /api/auth/change-password (authenticated)
- POST /api/auth/forgot-password (public)
- POST /api/auth/reset-password (public)

## Files to Modify
- `backend/src/routes/authRoutes.ts` - add three new endpoints

## Requirements (from plan)

### Step 1: Add imports and schemas at top of authRoutes.ts
```typescript
// backend/src/routes/authRoutes.ts - add after existing imports
import crypto from 'crypto';

// Add after loginSchema (around line 27)
const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(6, 'New password must be at least 6 characters'),
});

const forgotPasswordSchema = z.object({
  email: z.string().email('Valid email is required'),
});

const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

// Rate limiter for change-password: 5 requests per 15 minutes
const changePasswordRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: {
    success: false,
    error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Too many password change attempts, please try again later' },
  },
  standardHeaders: true,
  legacyHeaders: false,
});
```

### Step 2: Add POST /api/auth/change-password endpoint
```typescript
// backend/src/routes/authRoutes.ts - add after /me endpoint (around line 216)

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
```

### Step 3: Add POST /api/auth/forgot-password endpoint
```typescript
// backend/src/routes/authRoutes.ts - add after change-password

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
```

### Step 4: Add POST /api/auth/reset-password endpoint
```typescript
// backend/src/routes/authRoutes.ts - add after forgot-password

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
```

### Step 5: Test endpoints manually
Run: `cd backend && npm run dev`
Test with curl (after server starts)

## Global Constraints
- Follow existing code style: path aliases, Zod validation, ApiError/ApiResponse utilities, authMiddleware + requireRole
- Password hashing: bcrypt with 12 rounds (consistent with authRoutes.ts)
- Rate limiting: use existing express-rate-limit pattern (10 req/15min for auth, 5 req/15min for change-password)
- Notification service: reuse existing notificationService pattern with SMTP fallback logging

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-2b-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)
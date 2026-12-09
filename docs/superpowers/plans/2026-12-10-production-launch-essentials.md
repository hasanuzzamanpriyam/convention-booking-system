# Production Launch Essentials Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Prepare the app for production launch by fixing TypeScript path aliases, adding password management with profile/security page, and adding image upload for organization logos and hall photos.

**Architecture:** Three independent but sequential tasks. Task 1 fixes the build system. Task 2 adds auth flows (backend + frontend). Task 3 adds file upload with local storage and Cloudinary fallback. All follow existing codebase patterns (Express + Prisma + React + TanStack Query).

**Tech Stack:** Node.js, Express, TypeScript, Prisma, PostgreSQL/MySQL, React 18, Vite, TanStack Query, React Router, Multer, bcryptjs, nodemailer, Cloudinary (optional).

---

## Global Constraints

- Follow existing code style: path aliases (`@config/*`, `@routes/*`, etc.), Zod validation, ApiError/ApiResponse utilities, authMiddleware + requireRole for protection
- Password hashing: bcrypt with 12 rounds (consistent with authRoutes.ts)
- Rate limiting: use existing `express-rate-limit` pattern (10 req/15min for auth, 5 req/15min for change-password)
- Notification service: reuse existing `notificationService` pattern with SMTP fallback logging
- File uploads: multer with disk storage, validate MIME type + size, static serving via `/uploads`
- Frontend: React functional components, TypeScript, Tailwind CSS, react-hot-toast for notifications
- Prisma: run `prisma generate` and `prisma db push` after schema changes

---

### Task 1: Fix TypeScript Path Aliases

**Files:**
- Modify: `backend/package.json:6-18`
- Test: Run `npm run build && node dist/server.js` in backend

**Interfaces:**
- Consumes: None (foundational)
- Produces: Working `npm run build` that produces runnable `dist/server.js`

- [ ] **Step 1: Install tsc-alias as devDependency**

```bash
cd backend && npm install --save-dev tsc-alias
```

- [ ] **Step 2: Update build script in package.json**

```json
// backend/package.json
{
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc && tsc-alias",
    "start": "node dist/server.js",
    ...
  },
  "devDependencies": {
    ...,
    "tsc-alias": "^1.8.0"
  }
}
```

- [ ] **Step 3: Verify build works**

Run: `cd backend && npm run build && node dist/server.js`
Expected: Server starts without "Cannot find module" errors for path aliases

- [ ] **Step 4: Commit**

```bash
git add backend/package.json backend/package-lock.json
git commit -m "fix: add tsc-alias to resolve TypeScript path aliases in production build"
```

---

### Task 2a: Password Reset Token Model (Prisma Schema)

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Test: Run `cd backend && npx prisma generate && npx prisma db push`

**Interfaces:**
- Produces: `PasswordResetToken` model available via `prisma.passwordResetToken`

- [ ] **Step 1: Add PasswordResetToken model to schema.prisma**

```prisma
// backend/prisma/schema.prisma - add after User model (around line 72)

model PasswordResetToken {
  id        String   @id @default(cuid())
  userId    String
  tokenHash String
  expiresAt DateTime
  used      Boolean  @default(false)
  createdAt DateTime @default(now())

  user User @relation(fields: [userId], references: [id], onDelete: Cascade)

  @@index([userId])
  @@index([tokenHash])
}
```

- [ ] **Step 2: Generate Prisma client and push schema**

Run: `cd backend && npx prisma generate && npx prisma db push`
Expected: Success, new table created

- [ ] **Step 3: Commit**

```bash
git add backend/prisma/schema.prisma
git commit -m "feat: add PasswordResetToken model for password reset flow"
```

---

### Task 2b: Backend Auth Routes - Change Password, Forgot Password, Reset Password

**Files:**
- Modify: `backend/src/routes/authRoutes.ts`
- Test: Manual API testing with curl/Postman after server start

**Interfaces:**
- Consumes: `prisma`, `bcrypt`, `jwt`, `config`, `authMiddleware`, `notificationService`, `PasswordResetToken` model
- Produces: Three new endpoints on `authRouter`

- [ ] **Step 1: Add imports and schemas at top of authRoutes.ts**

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

- [ ] **Step 2: Add POST /api/auth/change-password endpoint**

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

- [ ] **Step 3: Add POST /api/auth/forgot-password endpoint**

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

- [ ] **Step 4: Add POST /api/auth/reset-password endpoint**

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

- [ ] **Step 5: Test endpoints manually**

Run: `cd backend && npm run dev`
Test with curl:
```bash
# Change password (requires auth token)
curl -X POST http://localhost:3000/api/auth/change-password \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{"currentPassword":"oldpass","newPassword":"newpass123"}'

# Forgot password
curl -X POST http://localhost:3000/api/auth/forgot-password \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com"}'

# Reset password (check console for reset link)
curl -X POST http://localhost:3000/api/auth/reset-password \
  -H "Content-Type: application/json" \
  -d '{"token":"<token-from-console>","password":"newpass123"}'
```

- [ ] **Step 6: Commit**

```bash
git add backend/src/routes/authRoutes.ts
git commit -m "feat: add change-password, forgot-password, reset-password endpoints"
```

---

### Task 2c: Notification Service - Password Reset Email

**Files:**
- Modify: `backend/src/services/notification.service.ts`
- Test: Check console output when calling forgot-password without SMTP

**Interfaces:**
- Consumes: `nodemailer`, `config`
- Produces: `sendPasswordResetEmail(payload)` method

- [ ] **Step 1: Add sendPasswordResetEmail method to NotificationService class**

```typescript
// backend/src/services/notification.service.ts - add after sendSms method (around line 117)

async sendPasswordResetEmail(payload: { to: string; name: string; resetUrl: string }): Promise<void> {
  const subject = 'Reset Your Password - HallSync';
  const text = `Hello ${payload.name},\n\nYou requested a password reset. Click the link below to set a new password:\n\n${payload.resetUrl}\n\nThis link expires in 1 hour. If you didn't request this, please ignore this email.\n\n— The HallSync Team`;
  const html = `
    <div style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
      <h2 style="color: #122B4C;">Reset Your Password</h2>
      <p>Hello ${payload.name},</p>
      <p>You requested a password reset. Click the button below to set a new password:</p>
      <p style="text-align: center; margin: 30px 0;">
        <a href="${payload.resetUrl}" style="background: #009D85; color: white; padding: 14px 28px; border-radius: 6px; text-decoration: none; font-weight: 600;">Reset Password</a>
      </p>
      <p style="color: #64748b; font-size: 14px;">This link expires in 1 hour. If you didn't request this, please ignore this email.</p>
      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
      <p style="color: #94a3b8; font-size: 12px;">— The HallSync Team</p>
    </div>
  `;

  await this.sendEmail({ to: payload.to, subject, text, html });
}
```

- [ ] **Step 2: Verify console logging works without SMTP**

Run: `cd backend && npm run dev`
Call forgot-password endpoint, check console for:
```
[Password Reset Link] To=user@example.com | Link=http://localhost:5173/reset-password?token=abc123...
```

- [ ] **Step 3: Commit**

```bash
git add backend/src/services/notification.service.ts
git commit -m "feat: add password reset email with console fallback logging"
```

---

### Task 2d: Frontend - AuthContext & API Updates

**Files:**
- Modify: `frontend/src/contexts/AuthContext.tsx`
- Modify: `frontend/src/services/api.ts`
- Test: TypeScript compiles, auth methods work

**Interfaces:**
- Produces: `changePassword`, `forgotPassword`, `resetPassword` methods in AuthContext and api client

- [ ] **Step 1: Add new methods to api.ts**

```typescript
// frontend/src/services/api.ts - add to ApiClient class

async changePassword(currentPassword: string, newPassword: string) {
  return this.post<{ message: string }>('/auth/change-password', { currentPassword, newPassword });
}

async forgotPassword(email: string) {
  return this.post<{ message: string }>('/auth/forgot-password', { email });
}

async resetPassword(token: string, password: string) {
  return this.post<{ message: string }>('/auth/reset-password', { token, password });
}
```

- [ ] **Step 2: Add changePassword to AuthContext**

```typescript
// frontend/src/contexts/AuthContext.tsx - update AuthContextType and AuthProvider

export interface AuthContextType {
  // ... existing fields ...
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
}

// Inside AuthProvider, add after logout:
const changePassword = async (currentPassword: string, newPassword: string) => {
  await api.changePassword(currentPassword, newPassword);
  // No token change needed - password change doesn't invalidate session
};

// Update Provider value:
value={{
  // ... existing ...
  changePassword,
}}
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/contexts/AuthContext.tsx frontend/src/services/api.ts
git commit -m "feat: add password management methods to AuthContext and API client"
```

---

### Task 2e: Frontend - Forgot Password Page

**Files:**
- Create: `frontend/src/pages/ForgotPasswordPage.tsx`
- Modify: `frontend/src/pages/index.ts`
- Modify: `frontend/src/App.tsx`
- Test: Navigate to `/forgot-password`, submit form, check toast

**Interfaces:**
- Consumes: `api.forgotPassword`, `toast`, `react-router-dom`
- Produces: Page at `/forgot-password`

- [ ] **Step 1: Create ForgotPasswordPage.tsx**

```tsx
// frontend/src/pages/ForgotPasswordPage.tsx
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@hooks/useAuth';
import { api } from '@services/api';
import toast from 'react-hot-toast';
import { Mail, ArrowLeft } from 'lucide-react';

export default function ForgotPasswordPage() {
  const { isAuthenticated } = useAuth();
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Please enter your email');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.forgotPassword(email.trim());
      toast.success('If an account exists, a password reset link has been sent');
      setEmail('');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send reset link');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#122B4C] hover:text-[#009D85] mb-6 block">
          <ArrowLeft className="w-4 h-4" /> Back to Login
        </Link>

        <div className="text-center mb-8">
          <Mail className="w-12 h-12 text-[#009D85] mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#122B4C]">Forgot Password?</h1>
          <p className="text-slate-500 mt-2">Enter your email and we'll send you a link to reset your password.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold text-slate-700 mb-1">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@email.com"
              disabled={isSubmitting}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85] disabled:bg-slate-50"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#009D85] hover:bg-[#00826e] disabled:opacity-60 text-white text-sm font-semibold transition shadow-sm"
          >
            {isSubmitting ? 'Sending...' : 'Send Reset Link'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-6">
          Remember your password? <Link to="/login" className="text-[#009D85] font-semibold hover:underline">Login</Link>
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Export from pages index.ts**

```typescript
// frontend/src/pages/index.ts
export { default as ForgotPasswordPage } from './ForgotPasswordPage';
```

- [ ] **Step 3: Add route in App.tsx**

```tsx
// frontend/src/App.tsx - add import and route
import ForgotPasswordPage from '@pages/ForgotPasswordPage';

// In Routes, add before login route:
<Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/ForgotPasswordPage.tsx frontend/src/pages/index.ts frontend/src/App.tsx
git commit -m "feat: add ForgotPasswordPage at /forgot-password"
```

---

### Task 2f: Frontend - Reset Password Page

**Files:**
- Create: `frontend/src/pages/ResetPasswordPage.tsx`
- Modify: `frontend/src/pages/index.ts`
- Modify: `frontend/src/App.tsx`
- Test: Navigate to `/reset-password?token=xxx`, submit form

**Interfaces:**
- Consumes: `api.resetPassword`, `useSearchParams`, `toast`
- Produces: Page at `/reset-password?token=xxx`

- [ ] **Step 1: Create ResetPasswordPage.tsx**

```tsx
// frontend/src/pages/ResetPasswordPage.tsx
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAuth } from '@hooks/useAuth';
import { api } from '@services/api';
import toast from 'react-hot-toast';
import { Lock, ArrowLeft, Eye, EyeOff } from 'lucide-react';

export default function ResetPasswordPage() {
  const { isAuthenticated } = useAuth();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!token) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center py-12 px-4">
        <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
          <Lock className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h1 className="text-xl font-bold text-[#122B4C]">Invalid Reset Link</h1>
          <p className="text-slate-500 mt-2">This password reset link is missing or invalid.</p>
          <Link to="/forgot-password" className="mt-4 inline-block text-[#009D85] font-semibold hover:underline">
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    if (password !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.resetPassword(token, password);
      toast.success('Password has been reset successfully');
      setTimeout(() => window.location.href = '/login', 1500);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to reset password. Link may be expired.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center py-12 px-4">
      <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-sm p-8">
        <Link to="/login" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#122B4C] hover:text-[#009D85] mb-6 block">
          <ArrowLeft className="w-4 h-4" /> Back to Login
        </Link>

        <div className="text-center mb-8">
          <Lock className="w-12 h-12 text-[#009D85] mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#122B4C]">Set New Password</h1>
          <p className="text-slate-500 mt-2">Your new password must be different from previous passwords.</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="password" className="block text-xs font-semibold text-slate-700 mb-1">
              New Password
            </label>
            <div className="relative">
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                required
                autoComplete="new-password"
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter new password"
                disabled={isSubmitting}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85] pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="confirmPassword" className="block text-xs font-semibold text-slate-700 mb-1">
              Confirm Password
            </label>
            <input
              id="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              required
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
              disabled={isSubmitting}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full py-2.5 px-4 rounded-lg bg-[#009D85] hover:bg-[#00826e] disabled:opacity-60 text-white text-sm font-semibold transition shadow-sm"
          >
            {isSubmitting ? 'Resetting...' : 'Reset Password'}
          </button>
        </form>

        <p className="text-center text-xs text-slate-500 mt-6">
          <Link to="/login" className="text-[#009D85] font-semibold hover:underline">Back to Login</Link>
        </p>
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Export and add route (same as Task 2e)**

```typescript
// frontend/src/pages/index.ts
export { default as ResetPasswordPage } from './ResetPasswordPage';
```

```tsx
// frontend/src/App.tsx
import ResetPasswordPage from '@pages/ResetPasswordPage';

// In Routes:
<Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/ResetPasswordPage.tsx frontend/src/pages/index.ts frontend/src/App.tsx
git commit -m "feat: add ResetPasswordPage at /reset-password"
```

---

### Task 2g: Frontend - Profile Page (Profile + Security Tabs)

**Files:**
- Create: `frontend/src/pages/ProfilePage.tsx`
- Modify: `frontend/src/pages/index.ts`
- Modify: `frontend/src/App.tsx`
- Test: Navigate to `/profile` as authenticated user, test both tabs

**Interfaces:**
- Consumes: `useAuth`, `api`, `toast`, `react-query` for profile update
- Produces: Page at `/profile` with two tabs

- [ ] **Step 1: Create ProfilePage.tsx**

```tsx
// frontend/src/pages/ProfilePage.tsx
import { useState } from 'react';
import { useAuth } from '@hooks/useAuth';
import { api } from '@services/api';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { User, Mail, Lock, Save, AlertCircle, CheckCircle2 } from 'lucide-react';

export default function ProfilePage() {
  const { user, organization } = useAuth();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Profile update mutation
  const updateProfileMutation = useMutation({
    mutationFn: (newName: string) => api.patch<{ name: string }>('/organization', { name: newName }),
    onSuccess: () => {
      toast.success('Profile updated');
      queryClient.invalidateQueries({ queryKey: ['ownerOrganization'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to update profile'),
  });

  // Change password mutation
  const changePasswordMutation = useMutation({
    mutationFn: ({ current, newPass }: { current: string; newPass: string }) =>
      api.changePassword(current, newPass),
    onSuccess: () => {
      toast.success('Password changed successfully');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to change password'),
  });

  const handleProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim() && name !== user?.name) {
      updateProfileMutation.mutate(name.trim());
    }
  };

  const handleSecuritySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      toast.error('New password must be at least 6 characters');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }
    if (!currentPassword) {
      toast.error('Please enter your current password');
      return;
    }
    changePasswordMutation.mutate({ current: currentPassword, newPass: newPassword });
  };

  const tabs = [
    { id: 'profile', label: 'Profile', icon: User },
    { id: 'security', label: 'Security', icon: Lock },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#122B4C]">Profile & Security</h1>
        <p className="text-sm text-slate-500">Manage your account settings and security preferences.</p>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white rounded-xl border border-slate-200 p-1 shadow-sm flex" role="tablist">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => setActiveTab(tab.id as 'profile' | 'security')}
              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold transition ${
                isActive
                  ? 'bg-[#009D85] text-white shadow-sm'
                  : 'text-slate-600 hover:text-[#122B4C] hover:bg-slate-50'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        {activeTab === 'profile' && (
          <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-xl">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  disabled={updateProfileMutation.isPending}
                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="email"
                  value={user?.email || ''}
                  readOnly
                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 cursor-not-allowed"
                />
              </div>
              <p className="text-xs text-slate-500 mt-1">Email cannot be changed. Contact support if needed.</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Organization</label>
              <p className="text-sm text-[#122B4C] font-medium">{organization?.name}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#122B4C]/10 text-[#122B4C] text-xs font-semibold">
                {user?.role}
              </span>
            </div>

            <button
              type="submit"
              disabled={updateProfileMutation.isPending || name === user?.name}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#122B4C] hover:bg-[#0d2038] disabled:opacity-50 text-white text-sm font-semibold transition shadow-sm"
            >
              <Save className="w-4 h-4" />
              {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </form>
        )}

        {activeTab === 'security' && (
          <form onSubmit={handleSecuritySubmit} className="space-y-5 max-w-xl">
            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-amber-800">Security Notice</p>
                <p className="text-sm text-amber-700 mt-1">
                  Changing your password will not log you out of other sessions.
                  For security, use a unique password you don't use elsewhere.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  disabled={changePasswordMutation.isPending}
                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
                  autoComplete="current-password"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  disabled={changePasswordMutation.isPending}
                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85] pr-10"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
              <p className="text-xs text-slate-500 mt-1">Minimum 6 characters</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={changePasswordMutation.isPending}
                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
                  autoComplete="new-password"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={changePasswordMutation.isPending}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold transition shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              {changePasswordMutation.isPending ? 'Changing...' : 'Change Password'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Export and add protected route**

```typescript
// frontend/src/pages/index.ts
export { default as ProfilePage } from './ProfilePage';
```

```tsx
// frontend/src/App.tsx
import ProfilePage from '@pages/ProfilePage';

// In ProtectedRoute section:
<Route
  path="/profile"
  element={
    <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
      <ProfilePage />
    </ProtectedRoute>
  }
/>
```

- [ ] **Step 3: Add Profile link to Layout/Sidebar (optional but recommended)**

```tsx
// frontend/src/components/Sidebar.tsx - add to navigation items
{ path: '/profile', label: 'Profile', icon: User, roles: ['OWNER', 'MANAGER'] }
```

- [ ] **Step 4: Commit**

```bash
git add frontend/src/pages/ProfilePage.tsx frontend/src/pages/index.ts frontend/src/App.tsx frontend/src/components/Sidebar.tsx
git commit -m "feat: add ProfilePage with Profile and Security tabs at /profile"
```

---

### Task 3a: Hall Photos Schema Update

**Files:**
- Modify: `backend/prisma/schema.prisma`
- Test: `cd backend && npx prisma generate && npx prisma db push`

**Interfaces:**
- Produces: `photos` field on Hall model

- [ ] **Step 1: Add photos field to Hall model**

```prisma
// backend/prisma/schema.prisma - in Hall model (around line 88)

model Hall {
  id             String   @id @default(cuid())
  organizationId String
  parentHallId   String?
  name           String
  capacity       Int
  basePrice      Decimal  @db.Decimal(12, 2)
  description    String?  @db.Text
  photos         String[] @default([])  // <-- ADD THIS LINE
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  // ... rest unchanged
}
```

- [ ] **Step 2: Generate and push**

Run: `cd backend && npx prisma generate && npx prisma db push`

- [ ] **Step 3: Commit**

```bash
git add backend/prisma/schema.prisma
git commit -m "feat: add photos array to Hall model"
```

---

### Task 3b: Backend Upload Routes with Multer

**Files:**
- Create: `backend/src/utils/upload.ts` (multer config)
- Create: `backend/src/routes/uploadRoutes.ts`
- Modify: `backend/src/app.ts` (add static serving + mount router)
- Test: Upload via curl/Postman, verify files in ./uploads

**Interfaces:**
- Consumes: `multer`, `express`, `prisma`, `authMiddleware`, `requireRole`, `config`
- Produces: `uploadRouter` with 3 endpoints, static `/uploads` serving

- [ ] **Step 1: Create upload utility with multer config**

```typescript
// backend/src/utils/upload.ts
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { config } from '@config/index';

// Ensure upload directories exist
const uploadDirs = ['uploads/orgs', 'uploads/halls'];
for (const dir of uploadDirs) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

// File filter: images only
const fileFilter = (req: Express.Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
  if (allowedMimes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are allowed.'));
  }
};

// Local disk storage
const localStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const orgId = req.user?.organizationId || 'temp';
    const isOrgLogo = req.path.includes('org-logo');
    const dir = isOrgLogo ? `uploads/orgs/${orgId}` : `uploads/halls/${req.body.hallId || 'temp'}`;
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 8);
    const prefix = req.path.includes('org-logo') ? 'logo' : 'photo';
    cb(null, `${prefix}-${timestamp}-${random}${ext}`);
  },
});

// Cloudinary storage (optional)
let cloudinaryStorage: multer.StorageEngine | null = null;
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  try {
    const { v2: cloudinary } = require('cloudinary');
    const { CloudinaryStorage } = require('multer-storage-cloudinary');

    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });

    cloudinaryStorage = new CloudinaryStorage({
      cloudinary,
      params: async (req, file) => {
        const orgId = req.user?.organizationId || 'temp';
        const isOrgLogo = req.path.includes('org-logo');
        const folder = isOrgLogo ? `hall-sync/orgs/${orgId}` : `hall-sync/halls/${req.body.hallId || 'temp'}`;
        return {
          folder,
          allowed_formats: ['jpg', 'jpeg', 'png', 'webp'],
          transformation: [{ width: 1920, height: 1080, crop: 'limit', quality: 'auto' }],
        };
      },
    });
  } catch (e) {
    console.warn('[Upload] Cloudinary configured but failed to initialize, falling back to local storage');
  }
}

// Export configured multer instances
export const uploadOrgLogo = multer({
  storage: cloudinaryStorage || localStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
}).single('logo');

export const uploadHallPhotos = multer({
  storage: cloudinaryStorage || localStorage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024, files: 10 }, // 5MB each, max 10 files
}).array('photos', 10);

// Helper to get public URL for uploaded file
export function getFileUrl(req: Express.Request, file: Express.Multer.File): string {
  if (file.path?.startsWith('http')) {
    return file.path; // Cloudinary URL
  }
  // Local file: construct URL
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const relativePath = file.path.replace(/\\/g, '/').replace('uploads/', '');
  return `${baseUrl}/uploads/${relativePath}`;
}
```

- [ ] **Step 2: Create uploadRoutes.ts**

```typescript
// backend/src/routes/uploadRoutes.ts
import { Router, Request, Response, NextFunction } from 'express';
import { prisma } from '@config/database';
import { requireRole } from '@middleware/authMiddleware';
import { ApiError } from '@utils/apiError';
import { success } from '@utils/apiResponse';
import { uploadOrgLogo, uploadHallPhotos, getFileUrl } from '@utils/upload';

export const uploadRouter = Router();

// All upload routes require OWNER role
uploadRouter.use(requireRole('OWNER'));

// POST /api/upload/org-logo
uploadRouter.post('/org-logo', (req: Request, res: Response, next: NextFunction) => {
  uploadOrgLogo(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
      }
      return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
    }

    if (!req.file) {
      return next(ApiError.badRequest('NO_FILE', 'No file uploaded'));
    }

    try {
      const fileUrl = getFileUrl(req, req.file);
      const orgId = req.user!.organizationId;

      const updated = await prisma.organization.update({
        where: { id: orgId },
        data: { logo: fileUrl },
        select: { logo: true },
      });

      res.json(success({ logo: updated.logo }));
    } catch (e) {
      next(e);
    }
  });
});

// POST /api/upload/hall-photos
uploadRouter.post('/hall-photos', (req: Request, res: Response, next: NextFunction) => {
  uploadHallPhotos(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
      }
      return next(ApiError.badRequest('UPLOAD_ERROR', err.message));
    }

    if (!req.files || (req.files as Express.Multer.File[]).length === 0) {
      return next(ApiError.badRequest('NO_FILES', 'No files uploaded'));
    }

    try {
      const hallId = req.body.hallId;
      if (!hallId) {
        return next(ApiError.badRequest('HALL_ID_REQUIRED', 'hallId is required in form data'));
      }

      // Verify hall belongs to organization
      const hall = await prisma.hall.findFirst({
        where: { id: hallId, organizationId: req.user!.organizationId },
      });
      if (!hall) {
        return next(ApiError.notFound('HALL_NOT_FOUND', 'Hall not found'));
      }

      const files = req.files as Express.Multer.File[];
      const newPhotoUrls = files.map((file) => getFileUrl(req, file));

      const updated = await prisma.hall.update({
        where: { id: hallId },
        data: { photos: { push: newPhotoUrls } }, // Append to array
        select: { photos: true },
      });

      res.json(success({ photos: updated.photos }));
    } catch (e) {
      next(e);
    }
  });
});

// DELETE /api/upload/hall-photos/:photoIndex
uploadRouter.delete('/hall-photos/:photoIndex', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const hallId = req.body.hallId;
    const photoIndex = parseInt(req.params.photoIndex, 10);

    if (!hallId || isNaN(photoIndex)) {
      throw ApiError.badRequest('INVALID_PARAMS', 'hallId and valid photoIndex required');
    }

    const hall = await prisma.hall.findFirst({
      where: { id: hallId, organizationId: req.user!.organizationId },
    });
    if (!hall) {
      throw ApiError.notFound('HALL_NOT_FOUND', 'Hall not found');
    }

    if (photoIndex < 0 || photoIndex >= hall.photos.length) {
      throw ApiError.badRequest('INVALID_INDEX', 'Photo index out of range');
    }

    const photoUrl = hall.photos[photoIndex];
    const newPhotos = hall.photos.filter((_, i) => i !== photoIndex);

    // Delete local file if it's a local upload
    if (photoUrl.includes('/uploads/')) {
      const fs = require('fs');
      const path = require('path');
      const relativePath = photoUrl.split('/uploads/')[1];
      const filePath = path.join(process.cwd(), 'uploads', relativePath);
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    }
    // Note: Cloudinary deletion would require additional API call

    const updated = await prisma.hall.update({
      where: { id: hallId },
      data: { photos: newPhotos },
      select: { photos: true },
    });

    res.json(success({ photos: updated.photos, deleted: photoUrl }));
  } catch (err) {
    next(err);
  }
});
```

- [ ] **Step 3: Update app.ts to serve uploads and mount router**

```typescript
// backend/src/app.ts - add imports
import path from 'path';
import { uploadRouter } from '@routes/uploadRoutes';

// In createApp(), after express.json():
app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

// Mount upload router (after auth routes, before error handler)
app.use('/api/upload', authMiddleware, uploadRouter);
```

- [ ] **Step 4: Install multer and types**

Run: `cd backend && npm install multer && npm install --save-dev @types/multer`

- [ ] **Step 5: Test uploads**

Run: `cd backend && npm run dev`
Test with curl:
```bash
# Upload org logo
curl -X POST http://localhost:3000/api/upload/org-logo \
  -H "Authorization: Bearer <token>" \
  -F "logo=@/path/to/logo.png"

# Upload hall photos
curl -X POST http://localhost:3000/api/upload/hall-photos \
  -H "Authorization: Bearer <token>" \
  -F "hallId=<hall-id>" \
  -F "photos=@/path/to/photo1.jpg" \
  -F "photos=@/path/to/photo2.jpg"
```

- [ ] **Step 6: Commit**

```bash
git add backend/src/utils/upload.ts backend/src/routes/uploadRoutes.ts backend/src/app.ts backend/package.json backend/package-lock.json
git commit -m "feat: add image upload routes with multer (local + Cloudinary fallback)"
```

---

### Task 3c: Frontend - OwnerSettingsPage Logo Upload

**Files:**
- Modify: `frontend/src/pages/OwnerSettingsPage.tsx`
- Test: Upload logo, verify preview updates

**Interfaces:**
- Consumes: `api` (new upload endpoint), `toast`
- Produces: Logo upload UI in Organization Profile section

- [ ] **Step 1: Add upload method to api.ts**

```typescript
// frontend/src/services/api.ts - add to ApiClient class

async uploadOrgLogo(file: File) {
  const formData = new FormData();
  formData.append('logo', file);
  const response = await this.client.post<ApiResponse<{ logo: string }>>('/upload/org-logo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.data as { logo: string };
}

async uploadHallPhotos(hallId: string, files: File[]) {
  const formData = new FormData();
  formData.append('hallId', hallId);
  files.forEach((f) => formData.append('photos', f));
  const response = await this.client.post<ApiResponse<{ photos: string[] }>>('/upload/hall-photos', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.data as { photos: string[] };
}

async deleteHallPhoto(hallId: string, photoIndex: number) {
  const formData = new FormData();
  formData.append('hallId', hallId);
  const response = await this.client.delete<ApiResponse<{ photos: string[] }>>(`/upload/hall-photos/${photoIndex}`, {
    data: formData,
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.data as { photos: string[] };
}
```

- [ ] **Step 2: Add logo upload to OwnerSettingsPage**

```tsx
// frontend/src/pages/OwnerSettingsPage.tsx - add imports
import { Upload, Image, X } from 'lucide-react';
import { useState } from 'react';

// In component, add state:
const [logoPreview, setLogoPreview] = useState<string | null>(org?.logo || null);
const [logoUploading, setLogoUploading] = useState(false);

// Add upload handler:
const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
  const file = e.target.files?.[0];
  if (!file) return;
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    toast.error('Only JPEG, PNG, and WebP images are allowed');
    return;
  }
  if (file.size > 5 * 1024 * 1024) {
    toast.error('File size must be less than 5MB');
    return;
  }
  setLogoUploading(true);
  try {
    const { logo } = await api.uploadOrgLogo(file);
    setLogoPreview(logo);
    toast.success('Logo uploaded');
    queryClient.invalidateQueries({ queryKey: ['ownerOrganization'] });
  } catch (err: any) {
    toast.error(err?.message || 'Failed to upload logo');
  } finally {
    setLogoUploading(false);
    e.target.value = '';
  }
};

// In Organization Profile form, add after address field:
<div>
  <label className="block text-xs font-semibold text-slate-700 mb-1">Venue Logo</label>
  <div className="flex items-center gap-4">
    <div className="relative">
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleLogoUpload}
        disabled={logoUploading}
        className="sr-only"
        id="logo-upload"
        ref={(el) => { logoInputRef = el; }}
      />
      <div className="w-24 h-24 rounded-lg border-2 border-dashed border-slate-300 flex items-center justify-center bg-slate-50 overflow-hidden relative">
        {logoPreview ? (
          <>
            <img src={logoPreview} alt="Logo preview" className="w-full h-full object-cover" />
            {!logoUploading && (
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="absolute inset-0 bg-black/50 flex items-center justify-center text-white opacity-0 hover:opacity-100 transition-opacity"
              >
                <Upload className="w-5 h-5" />
              </button>
            )}
          </>
        ) : (
          <button
            type="button"
            onClick={() => logoInputRef.current?.click()}
            disabled={logoUploading}
            className="w-full h-full flex flex-col items-center justify-center gap-2 text-slate-500 hover:text-[#122B4C] transition"
          >
            <Upload className="w-8 h-8" />
            <span className="text-xs font-medium">Upload Logo</span>
          </button>
        )}
      </div>
    </div>
    <div className="text-sm text-slate-500 max-w-xs">
      <p>Recommended: 400x400px, JPEG/PNG/WebP, max 5MB</p>
      {logoUploading && <p className="text-[#009D85]">Uploading...</p>}
    </div>
  </div>
</div>

// Add ref at top of component:
const logoInputRef = { current: null as HTMLInputElement | null };
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/OwnerSettingsPage.tsx frontend/src/services/api.ts
git commit -m "feat: add organization logo upload to OwnerSettingsPage"
```

---

### Task 3d: Frontend - HallsPage Photo Upload

**Files:**
- Modify: `frontend/src/pages/HallsPage.tsx`
- Test: Upload multiple photos per hall, verify gallery display

**Interfaces:**
- Consumes: `api.uploadHallPhotos`, `api.deleteHallPhoto`, `toast`
- Produces: Photo upload UI for each hall

- [ ] **Step 1: Add photo upload state and handlers to HallsPage**

```tsx
// frontend/src/pages/HallsPage.tsx - add imports
import { Upload, Image, Trash2, X, Plus } from 'lucide-react';
import { useState } from 'react';

// Add state for photo uploads per hall:
const [hallPhotos, setHallPhotos] = useState<Record<string, { uploading: boolean; previews: string[] }>>({});

// Initialize from halls data:
useEffect(() => {
  const initial: Record<string, { uploading: boolean; previews: string[] }> = {};
  halls.forEach((h) => {
    initial[h.id] = { uploading: false, previews: h.photos || [] };
  });
  setHallPhotos(initial);
}, [halls]);

// Add upload handler for a specific hall:
const handleHallPhotosUpload = async (hallId: string, e: React.ChangeEvent<HTMLInputElement>) => {
  const files = Array.from(e.target.files || []);
  if (files.length === 0) return;
  if (files.some((f) => !['image/jpeg', 'image/png', 'image/webp'].includes(f.type))) {
    toast.error('Only JPEG, PNG, and WebP images are allowed');
    return;
  }
  if (files.some((f) => f.size > 5 * 1024 * 1024)) {
    toast.error('Each file must be less than 5MB');
    return;
  }

  setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], uploading: true } }));

  try {
    const { photos } = await api.uploadHallPhotos(hallId, files);
    setHallPhotos((prev) => ({ ...prev, [hallId]: { uploading: false, previews: photos } }));
    toast.success(`${files.length} photo(s) uploaded`);
    queryClient.invalidateQueries({ queryKey: ['halls'] });
  } catch (err: any) {
    toast.error(err?.message || 'Failed to upload photos');
    setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], uploading: false } }));
  } finally {
    e.target.value = '';
  }
};

// Add delete handler:
const handleDeletePhoto = async (hallId: string, photoIndex: number) => {
  if (!confirm('Delete this photo?')) return;
  try {
    const { photos } = await api.deleteHallPhoto(hallId, photoIndex);
    setHallPhotos((prev) => ({ ...prev, [hallId]: { ...prev[hallId], previews: photos } }));
    toast.success('Photo deleted');
    queryClient.invalidateQueries({ queryKey: ['halls'] });
  } catch (err: any) {
    toast.error(err?.message || 'Failed to delete photo');
  }
};
```

- [ ] **Step 2: Add photo gallery UI in hall list/render**

```tsx
// In the hall render section (where hall details are shown), add:
<div className="mt-4">
  <label className="block text-xs font-semibold text-slate-700 mb-1">Hall Photos</label>
  <div className="flex items-center gap-2 mb-2">
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      multiple
      onChange={(e) => handleHallPhotosUpload(hall.id, e)}
      disabled={hallPhotos[hall.id]?.uploading}
      className="sr-only"
      id={`hall-photos-${hall.id}`}
    />
    <button
      type="button"
      onClick={() => document.getElementById(`hall-photos-${hall.id}`)?.click()}
      disabled={hallPhotos[hall.id]?.uploading}
      className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 transition disabled:opacity-50 flex items-center gap-1.5"
    >
      <Plus className="w-3.5 h-3.5" /> Add Photos
    </button>
    {hallPhotos[hall.id]?.uploading && <span className="text-xs text-[#009D85]">Uploading...</span>}
  </div>

  {hallPhotos[hall.id]?.previews.length > 0 && (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {hallPhotos[hall.id].previews.map((photo, idx) => (
        <div key={idx} className="relative aspect-square rounded-lg overflow-hidden border border-slate-200 bg-slate-50 group">
          <img src={photo} alt={`Hall photo ${idx + 1}`} className="w-full h-full object-cover" />
          <button
            type="button"
            onClick={() => handleDeletePhoto(hall.id, idx)}
            className="absolute top-1 right-1 p-1 bg-red-600 text-white rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
            title="Delete photo"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ))}
    </div>
  )}
</div>
```

- [ ] **Step 3: Commit**

```bash
git add frontend/src/pages/HallsPage.tsx
git commit -m "feat: add hall photo upload gallery to HallsPage"
```

---

### Task 3e: Frontend - Public Venue Pages Display Hall Photos

**Files:**
- Modify: `frontend/src/pages/PublicVenuesPage.tsx`
- Modify: `frontend/src/pages/PublicVenueDetailPage.tsx`
- Test: Verify photos appear on /venues and /venues/:slug

**Interfaces:**
- Consumes: Updated PublicVenue/PublicHall types with photos
- Produces: Photo display in venue cards and detail page

- [ ] **Step 1: Update types to include photos**

```typescript
// frontend/src/types/index.ts - update PublicHall interface
export interface PublicHall {
  id: string;
  name: string;
  capacity: number;
  basePrice: number;
  description?: string | null;
  photos?: string[];  // <-- ADD
  dayAvailable?: boolean;
  nightAvailable?: boolean;
  isAvailable?: boolean;
}
```

- [ ] **Step 2: Update PublicVenuesPage to show first photo as thumbnail**

```tsx
// frontend/src/pages/PublicVenuesPage.tsx - in venue card render
// Replace the venue card header with photo thumbnail:
<div className="relative aspect-video overflow-hidden rounded-t-2xl bg-slate-100">
  {venue.halls[0]?.photos?.[0] ? (
    <img
      src={venue.halls[0].photos[0]}
      alt={venue.name}
      className="w-full h-full object-cover"
    />
  ) : (
    <div className="w-full h-full flex items-center justify-center text-slate-400">
      <Building2 className="w-12 h-12" />
    </div>
  )}
</div>
// Then the existing card content (name, address, etc.)
```

- [ ] **Step 3: Update PublicVenueDetailPage to show photo gallery**

```tsx
// frontend/src/pages/PublicVenueDetailPage.tsx - in hall availability section
// Add photo carousel/gallery for each hall:
{hall.photos && hall.photos.length > 0 && (
  <div className="mb-4">
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {hall.photos.map((photo, idx) => (
        <img
          key={idx}
          src={photo}
          alt={`${hall.name} photo ${idx + 1}`}
          className="w-full aspect-square object-cover rounded-lg border border-slate-200 cursor-pointer hover:opacity-90 transition"
        />
      ))}
    </div>
  </div>
)}
```

- [ ] **Step 4: Ensure backend public routes include photos in response**

```typescript
// backend/src/routes/publicRoutes.ts - in /public/venues and /public/venues/:slug/availability
// Add photos to hall select:
halls: {
  select: {
    id: true,
    name: true,
    capacity: true,
    basePrice: true,
    description: true,
    photos: true,  // <-- ADD
  },
  orderBy: { basePrice: 'asc' },
},
```

- [ ] **Step 5: Commit**

```bash
git add frontend/src/types/index.ts frontend/src/pages/PublicVenuesPage.tsx frontend/src/pages/PublicVenueDetailPage.tsx backend/src/routes/publicRoutes.ts
git commit -m "feat: display hall photos on public venue pages"
```

---

## Verification Checklist

After all tasks complete:

- [ ] `cd backend && npm run build && node dist/server.js` starts without errors
- [ ] `POST /api/auth/change-password` works with valid token
- [ ] `POST /api/auth/forgot-password` logs reset link to console (no SMTP)
- [ ] `POST /api/auth/reset-password` works with token from console
- [ ] `/profile` page accessible to OWNER/MANAGER, shows Profile + Security tabs
- [ ] `/forgot-password` and `/reset-password?token=xxx` work end-to-end
- [ ] `POST /api/upload/org-logo` uploads logo, updates Organization.logo
- [ ] `POST /api/upload/hall-photos` uploads multiple photos, appends to Hall.photos
- [ ] `GET /uploads/...` serves uploaded files locally
- [ ] Organization logo appears in OwnerSettingsPage and public venue pages
- [ ] Hall photos appear in HallsPage gallery and public venue pages
- [ ] Cloudinary fallback works when env vars configured (manual test)
- [ ] All TypeScript compiles: `cd frontend && npx tsc --noEmit` and `cd backend && npx tsc --noEmit`

---

## Execution Order Summary

1. **Task 1** - TypeScript path aliases (5 min)
2. **Task 2a** - Prisma PasswordResetToken model (5 min)
3. **Task 2b** - Backend auth routes (15 min)
4. **Task 2c** - Notification service password reset email (5 min)
5. **Task 2d** - Frontend AuthContext & API (5 min)
6. **Task 2e** - ForgotPasswordPage (10 min)
7. **Task 2f** - ResetPasswordPage (10 min)
8. **Task 2g** - ProfilePage (15 min)
9. **Task 3a** - Hall photos schema (5 min)
10. **Task 3b** - Backend upload routes (20 min)
11. **Task 3c** - OwnerSettingsPage logo upload (10 min)
12. **Task 3d** - HallsPage photo upload (15 min)
13. **Task 3e** - Public venue photo display (10 min)

**Total estimated time: ~2.5 hours**
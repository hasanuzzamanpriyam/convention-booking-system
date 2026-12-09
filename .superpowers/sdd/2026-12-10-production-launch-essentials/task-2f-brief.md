# Task 2f Brief: Frontend - Reset Password Page

## Task Description
Create ResetPasswordPage.tsx at /reset-password?token=xxx (public route) with password inputs and submit functionality.

## Files to Create/Modify
- Create: `frontend/src/pages/ResetPasswordPage.tsx`
- Modify: `frontend/src/pages/index.ts` - export the new page
- Modify: `frontend/src/App.tsx` - add route for /reset-password

## Requirements (from plan)

### Step 1: Create ResetPasswordPage.tsx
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

### Step 2: Export from pages index.ts
```typescript
// frontend/src/pages/index.ts
export { default as ResetPasswordPage } from './ResetPasswordPage';
```

### Step 3: Add route in App.tsx
```tsx
// frontend/src/App.tsx
import ResetPasswordPage from '@pages/ResetPasswordPage';

// In Routes:
<Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />
```

## Global Constraints
- Frontend: React functional components, TypeScript, Tailwind CSS, react-hot-toast
- Use existing patterns: useAuth hook, api client, toast notifications
- Public route (no authentication required)
- Follow existing UI style (colors, spacing, components)
- Password visibility toggle
- Token extracted from URL search params

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-2f-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)
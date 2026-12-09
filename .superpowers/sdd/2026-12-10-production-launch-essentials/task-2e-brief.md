# Task 2e Brief: Frontend - Forgot Password Page

## Task Description
Create ForgotPasswordPage.tsx at /forgot-password (public route) with email input and submit functionality.

## Files to Create/Modify
- Create: `frontend/src/pages/ForgotPasswordPage.tsx`
- Modify: `frontend/src/pages/index.ts` - export the new page
- Modify: `frontend/src/App.tsx` - add route for /forgot-password

## Requirements (from plan)

### Step 1: Create ForgotPasswordPage.tsx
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

### Step 2: Export from pages index.ts
```typescript
// frontend/src/pages/index.ts
export { default as ForgotPasswordPage } from './ForgotPasswordPage';
```

### Step 3: Add route in App.tsx
```tsx
// frontend/src/App.tsx - add import and route
import ForgotPasswordPage from '@pages/ForgotPasswordPage';

// In Routes, add before login route:
<Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
```

## Global Constraints
- Frontend: React functional components, TypeScript, Tailwind CSS, react-hot-toast
- Use existing patterns: useAuth hook, api client, toast notifications
- Public route (no authentication required)
- Follow existing UI style (colors, spacing, components)

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-2e-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)
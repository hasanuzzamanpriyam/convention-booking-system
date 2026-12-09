# Task 2g Brief: Frontend - Profile Page (Profile + Security Tabs)

## Task Description
Create ProfilePage.tsx at /profile route (OWNER, MANAGER) with two tabs: Profile (name, email) and Security (change password form).

## Files to Create/Modify
- Create: `frontend/src/pages/ProfilePage.tsx`
- Modify: `frontend/src/pages/index.ts` - export the new page
- Modify: `frontend/src/App.tsx` - add protected route for /profile
- Modify: `frontend/src/components/Sidebar.tsx` - add Profile link to navigation (optional but recommended)

## Requirements (from plan)

### Step 1: Create ProfilePage.tsx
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

### Step 2: Export from pages index.ts
```typescript
// frontend/src/pages/index.ts
export { default as ProfilePage } from './ProfilePage';
```

### Step 3: Add protected route in App.tsx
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

### Step 4: Add Profile link to Sidebar (optional but recommended)
```tsx
// frontend/src/components/Sidebar.tsx - add to navigation items
{ path: '/profile', label: 'Profile', icon: User, roles: ['OWNER', 'MANAGER'] }
```

## Global Constraints
- Frontend: React functional components, TypeScript, Tailwind CSS, react-hot-toast, TanStack Query
- Use existing patterns: useAuth hook, api client, useMutation, toast notifications
- Protected route (OWNER, MANAGER roles only)
- Follow existing UI style (colors, spacing, components)
- Password visibility toggle on security tab
- Tab-based navigation

## Report File
Write full report to: `.superpowers/sdd/2026-12-10-production-launch-essentials/task-2g-report.md`

## Report Contract
The report must contain:
1. Status: DONE / DONE_WITH_CONCERNS / NEEDS_CONTEXT / BLOCKED
2. Commits made (with hashes)
3. Test summary (one line: what you ran, pass/fail)
4. Concerns (if any)
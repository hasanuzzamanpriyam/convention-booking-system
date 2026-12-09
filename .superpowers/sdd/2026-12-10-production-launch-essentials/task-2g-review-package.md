# Task 2g Review Package

## Plan File
C:\laragon\www\convention-booking-system\docs\superpowers\plans\2026-12-10-production-launch-essentials.md

## Task Brief
C:\laragon\www\convention-booking-system\.superpowers\sdd\2026-12-10-production-launch-essentials\task-2g-brief.md

## Implementer Report
C:\laragon\www\convention-booking-system\.superpowers\sdd\2026-12-10-production-launch-essentials\task-2g-report.md

## Commit Range
BASE: 4d9c1a0
HEAD: 962bf52

## Git Diff --stat (relevant files)
 frontend/src/App.tsx                               |   9 +
 frontend/src/components/Sidebar.tsx                |   3 +
 frontend/src/pages/ProfilePage.tsx                 | 242 ++++++++++++++++
 frontend/src/pages/index.ts                        |   3 +-
 4 files changed, 257 insertions(+), 0 deletions(-)

## Git Diff -U10 (relevant files)
```diff
diff --git a/frontend/src/App.tsx b/frontend/src/App.tsx
index 786bfc0..1ece33f 100644
--- a/frontend/src/App.tsx
+++ b/frontend/src/App.tsx
@@ -17,6 +17,7 @@ import SuperAdminPage from '@pages/SuperAdminPage';
 import OwnerSettingsPage from '@pages/OwnerSettingsPage';
 import CashHandoverPage from '@pages/CashHandoverPage';
 import AuditLogsPage from '@pages/AuditLogsPage';
+import ProfilePage from '@pages/ProfilePage';
 
 function ProtectedRoute({
   children,
@@ -175,6 +176,14 @@ export default function App() {
             </ProtectedRoute>
           }
         />
+        <Route
+          path="/profile"
+          element={
+            <ProtectedRoute allowedRoles={['OWNER', 'MANAGER']}>
+              <ProfilePage />
+            </ProtectedRoute>
+          }
+        />
         <Route
           path="/super-admin"
           element={
```

```diff
diff --git a/frontend/src/components/Sidebar.tsx b/frontend/src/components/Sidebar.tsx
index 5b15a9e..fd9daa8 100644
--- a/frontend/src/components/Sidebar.tsx
+++ b/frontend/src/components/Sidebar.tsx
@@ -12,6 +12,7 @@ import {
   TrendingUp,
   Banknote,
   History,
+  User,
 } from 'lucide-react';
 import { useAuth } from '@hooks/useAuth';
 import { useLanguage } from '@contexts/LanguageContext';
@@ -43,6 +44,7 @@ export function Sidebar({ isOpen, onClose }: SidebarProps) {
           { name: 'Event P&L', href: '/reports', icon: TrendingUp },
           { name: 'Audit Logs', href: '/audit-logs', icon: History },
           { name: 'Team & Settings', href: '/settings', icon: Settings },
+          { name: 'Profile', href: '/profile', icon: User },
         ]
       : [
           { name: t('dashboard'), href: '/', icon: LayoutDashboard },
@@ -50,6 +52,7 @@ export function Sidebar({ isOpen, onClose }: SidebarProps) {
           { name: 'Packages', href: '/packages', icon: Utensils },
           { name: t('bookings'), href: '/bookings', icon: CalendarCheck },
           { name: 'Cash Handover', href: '/cash-handover', icon: Banknote },
+          { name: 'Profile', href: '/profile', icon: User },
         ];
```

```diff
diff --git a/frontend/src/pages/ProfilePage.tsx b/frontend/src/pages/ProfilePage.tsx
new file mode 100644
index 0000000..2848cc8
--- /dev/null
+++ b/frontend/src/pages/ProfilePage.tsx
@@ -0,0 +1,242 @@
+import { useState } from 'react';
+import { useAuth } from '@hooks/useAuth';
+import { api } from '@services/api';
+import { useMutation, useQueryClient } from '@tanstack/react-query';
+import toast from 'react-hot-toast';
+import { User, Mail, Lock, Save, AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
+
+export default function ProfilePage() {
+  const { user, organization } = useAuth();
+  const queryClient = useQueryClient();
+
+  const [activeTab, setActiveTab] = useState<'profile' | 'security'>('profile');
+  const [name, setName] = useState(user?.name || '');
+  const [currentPassword, setCurrentPassword] = useState('');
+  const [newPassword, setNewPassword] = useState('');
+  const [confirmPassword, setConfirmPassword] = useState('');
+  const [showPassword, setShowPassword] = useState(false);
+
+  // Profile update mutation
+  const updateProfileMutation = useMutation({
+    mutationFn: (newName: string) => api.patch<{ name: string }>('/organization', { name: newName }),
+    onSuccess: () => {
+      toast.success('Profile updated');
+      queryClient.invalidateQueries({ queryKey: ['ownerOrganization'] });
+    },
+    onError: (err: any) => toast.error(err?.message || 'Failed to update profile'),
+  });
+
+  // Change password mutation
+  const changePasswordMutation = useMutation({
+    mutationFn: ({ current, newPass }: { current: string; newPass: string }) =>
+      api.changePassword(current, newPass),
+    onSuccess: () => {
+      toast.success('Password changed successfully');
+      setCurrentPassword('');
+      setNewPassword('');
+      setConfirmPassword('');
+    },
+    onError: (err: any) => toast.error(err?.message || 'Failed to change password'),
+  });
+
+  const handleProfileSubmit = (e: React.FormEvent) => {
+    e.preventDefault();
+    if (name.trim() && name !== user?.name) {
+      updateProfileMutation.mutate(name.trim());
+    }
+  };
+
+  const handleSecuritySubmit = (e: React.FormEvent) => {
+    e.preventDefault();
+    if (newPassword.length < 6) {
+      toast.error('New password must be at least 6 characters');
+      return;
+    }
+    if (newPassword !== confirmPassword) {
+      toast.error('Passwords do not match');
+      return;
+    }
+    if (!currentPassword) {
+      toast.error('Please enter your current password');
+      return;
+    }
+    changePasswordMutation.mutate({ current: currentPassword, newPass: newPassword });
+  };
+
+  const tabs = [
+    { id: 'profile', label: 'Profile', icon: User },
+    { id: 'security', label: 'Security', icon: Lock },
+  ];
+
+  return (
+    <div className="space-y-6">
+      <div>
+        <h1 className="text-2xl font-bold text-[#122B4C]">Profile & Security</h1>
+        <p className="text-sm text-slate-500">Manage your account settings and security preferences.</p>
+      </div>
+
+      {/* Tab Navigation */}
+      <div className="bg-white rounded-xl border border-slate-200 p-1 shadow-sm flex" role="tablist">
+        {tabs.map((tab) => {
+          const Icon = tab.icon;
+          const isActive = activeTab === tab.id;
+          return (
+            <button
+              key={tab.id}
+              type="button"
+              role="tab"
+              aria-selected={isActive}
+              onClick={() => setActiveTab(tab.id as 'profile' | 'security')}
+              className={`flex-1 flex items-center justify-center gap-2 px-4 py-3 rounded-lg text-sm font-semibold transition ${
+                isActive
+                  ? 'bg-[#009D85] text-white shadow-sm'
+                  : 'text-slate-600 hover:text-[#122B4C] hover:bg-slate-50'
+              }`}
+            >
+              <Icon className="w-4 h-4" />
+              {tab.label}
+            </button>
+          );
+        })}
+      </div>
+
+      {/* Tab Panels */}
+      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
+        {activeTab === 'profile' && (
+          <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-xl">
+            <div>
+              <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
+              <div className="relative">
+                <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
+                <input
+                  type="text"
+                  required
+                  value={name}
+                  onChange={(e) => setName(e.target.value)}
+                  disabled={updateProfileMutation.isPending}
+                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
+                />
+              </div>
+            </div>
+
+            <div>
+              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
+              <div className="relative">
+                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
+                <input
+                  type="email"
+                  value={user?.email || ''}
+                  readOnly
+                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 cursor-not-allowed"
+                />
+              </div>
+              <p className="text-xs text-slate-500 mt-1">Email cannot be changed. Contact support if needed.</p>
+            </div>
+
+            <div>
+              <label className="block text-xs font-semibold text-slate-700 mb-1">Organization</label>
+              <p className="text-sm text-[#122B4C] font-medium">{organization?.name}</p>
+            </div>
+
+            <div>
+              <label className="block text-xs font-semibold text-slate-700 mb-1">Role</label>
+              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#122B4C]/10 text-[#122B4C] text-xs font-semibold">
+                {user?.role}
+              </span>
+            </div>
+
+            <button
+              type="submit"
+              disabled={updateProfileMutation.isPending || name === user?.name}
+              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#122B4C] hover:bg-[#0d2038] disabled:opacity-50 text-white text-sm font-semibold transition shadow-sm"
+            >
+              <Save className="w-4 h-4" />
+              {updateProfileMutation.isPending ? 'Saving...' : 'Save Changes'}
+            </button>
+          </form>
+        )}
+
+        {activeTab === 'security' && (
+          <form onSubmit={handleSecuritySubmit} className="space-y-5 max-w-xl">
+            <div className="p-4 rounded-lg bg-amber-50 border border-amber-200 flex items-start gap-3">
+              <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
+              <div>
+                <p className="font-semibold text-amber-800">Security Notice</p>
+                <p className="text-sm text-amber-700 mt-1">
+                  Changing your password will not log you out of other sessions.
+                  For security, use a unique password you don't use elsewhere.
+                </p>
+              </div>
+            </div>
+
+            <div>
+              <label className="block text-xs font-semibold text-slate-700 mb-1">Current Password</label>
+              <div className="relative">
+                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
+                <input
+                  type="password"
+                  required
+                  value={currentPassword}
+                  onChange={(e) => setCurrentPassword(e.target.value)}
+                  disabled={changePasswordMutation.isPending}
+                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
+                  autoComplete="current-password"
+                />
+              </div>
+            </div>
+
+            <div>
+              <label className="block text-xs font-semibold text-slate-700 mb-1">New Password</label>
+              <div className="relative">
+                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
+                <input
+                  type={showPassword ? 'text' : 'password'}
+                  required
+                  minLength={6}
+                  value={newPassword}
+                  onChange={(e) => setNewPassword(e.target.value)}
+                  disabled={changePasswordMutation.isPending}
+                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85] pr-10"
+                  autoComplete="new-password"
+                />
+                <button
+                  type="button"
+                  onClick={() => setShowPassword(!showPassword)}
+                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
+                >
+                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
+                </button>
+              </div>
+              <p className="text-xs text-slate-500 mt-1">Minimum 6 characters</p>
+            </div>
+
+            <div>
+              <label className="block text-xs font-semibold text-slate-700 mb-1">Confirm New Password</label>
+              <div className="relative">
+                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
+                <input
+                  type={showPassword ? 'text' : 'password'}
+                  required
+                  value={confirmPassword}
+                  onChange={(e) => setConfirmPassword(e.target.value)}
+                  disabled={changePasswordMutation.isPending}
+                  className="w-full px-10 py-2.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
+                  autoComplete="new-password"
+                />
+              </div>
+            </div>
+
+            <button
+              type="submit"
+              disabled={changePasswordMutation.isPending}
+              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white text-sm font-semibold transition shadow-sm"
+            >
+              <CheckCircle2 className="w-4 h-4" />
+              {changePasswordMutation.isPending ? 'Changing...' : 'Change Password'}
+            </button>
+          </form>
+        )}
+      </div>
+    </div>
+  );
+}
```

```diff
diff --git a/frontend/src/pages/index.ts b/frontend/src/pages/index.ts
index 825877f..770d174 100644
--- a/frontend/src/pages/index.ts
+++ b/frontend/src/pages/index.ts
@@ -5,4 +5,5 @@ export { default as ResetPasswordPage } from './ResetPasswordPage';
 export { default as DashboardPage } from './DashboardPage';
 export { default as EventsPage } from './EventsPage'.
 export { default as ResourcesPage } from './ResourcesPage'.
-export { default as InvoicesPage } from './InvoicesPage';
\ No newline at end of file
+export { default as InvoicesPage } from './InvoicesPage'.
+export { default as ProfilePage } from './ProfilePage'.
\ No newline at end of file
```

```diff
diff --git a/frontend/src/components/Sidebar.tsx b/frontend/src/components/Sidebar.tsx
index 5b15a9e..fd9daa8 100644
--- a/frontend/src/components/Sidebar.tsx
+++ b/frontend/src/components/Sidebar.tsx
@@ -12,6 +12,7 @@ import {
   TrendingUp,
   Banknote,
   History,
+  User,
 } from 'lucide-react'
 import { useAuth } from '@hooks/useAuth'
 import { useLanguage } from '@contexts/LanguageContext'
@@ -43,6 +44,7 @@ export function Sidebar({ isOpen, onClose }: SidebarProps) {
           { name: 'Event P&L', href: '/reports', icon: TrendingUp },
           { name: 'Audit Logs', href: '/audit-logs', icon: History },
           { name: 'Team & Settings', href: '/settings', icon: Settings },
+          { name: 'Profile', href: '/profile', icon: User },
         ]
       : [
           { name: t('dashboard'), href: '/', icon: LayoutDashboard },
@@ -50,6 +52,7 @@ export function Sidebar({ isOpen, onClose }: SidebarProps) {
           { name: 'Packages', href: '/packages', icon: Utensils },
           { name: t('bookings'), href: '/bookings', icon: CalendarCheck },
           { name: 'Cash Handover', href: '/cash-handover', icon: Banknote },
+          { name: 'Profile', href: '/profile', icon: User },
         ]
```

## Global Constraints (from plan)
- Frontend: React functional components, TypeScript, Tailwind CSS, react-hot-toast, TanStack Query
- Use existing patterns: useAuth hook, api client, useMutation, toast notifications
- Protected route (OWNER, MANAGER roles only)
- Follow existing UI style (colors, spacing, components)
- Password visibility toggle on security tab
- Tab-based navigation

## Task Requirements (from brief)
1. Create ProfilePage.tsx with two tabs: Profile (name, email) and Security (change password)
2. Profile tab: name input, read-only email, organization, role display, save button
3. Security tab: current password, new password with visibility toggle, confirm password, change button
4. Use useMutation for both profile update and password change
5. Export from pages index.ts
6. Add protected route in App.tsx (OWNER, MANAGER)
7. Add Profile link to Sidebar navigation
8. Verify TypeScript compiles

## Implementer Report Summary
- Status: DONE
- Commits: 962bf52
- Test: PASS (npm run build and npx tsc --noEmit both pass)
- Concerns: None
import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { useAuth } from '@hooks/useAuth';

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, organization } = useAuth();

  // Compute subscription warning for OWNER / MANAGER
  let expiryBanner: { type: 'expired' | 'warning'; message: string } | null = null;
  if (user && user.role !== 'SUPER_ADMIN' && organization) {
    const now = new Date();
    const expiresAt = organization.subscriptionExpiresAt
      ? new Date(organization.subscriptionExpiresAt)
      : null;

    if (!organization.isActive || organization.subscriptionStatus === 'CANCELLED') {
      expiryBanner = {
        type: 'expired',
        message:
          'Your organization subscription is inactive. Read-only mode is active—new bookings are disabled until renewed.',
      };
    } else if (expiresAt) {
      const diffDays = Math.ceil((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays < 0) {
        expiryBanner = {
          type: 'expired',
          message: `Your ${organization.plan?.name || 'subscription'} expired on ${expiresAt.toLocaleDateString()}. Read-only mode is active; please renew to resume creating bookings.`,
        };
      } else if (diffDays <= 7 && user.role === 'OWNER') {
        expiryBanner = {
          type: 'warning',
          message: `Renewal Reminder: Your ${organization.plan?.name || 'subscription'} expires in ${diffDays} day(s) (${expiresAt.toLocaleDateString()}). Please renew soon to avoid interruption.`,
        };
      }
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="lg:pl-64 min-h-screen flex flex-col">
        <Header onOpenSidebar={() => setSidebarOpen(true)} />
        {expiryBanner && (
          <div
            className={`px-4 sm:px-6 lg:px-8 py-2.5 text-xs sm:text-sm font-medium flex items-center gap-2 border-b print:hidden ${
              expiryBanner.type === 'expired'
                ? 'bg-red-50 text-red-800 border-red-200'
                : 'bg-amber-50 text-amber-900 border-amber-200'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{expiryBanner.message}</span>
          </div>
        )}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
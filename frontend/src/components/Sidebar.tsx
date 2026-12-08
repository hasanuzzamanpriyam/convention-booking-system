import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  CalendarCheck,
  LogOut,
  X,
  ShieldCheck,
  Settings,
  Globe,
  Utensils,
  TrendingUp,
  Banknote,
  History,
} from 'lucide-react';
import { useAuth } from '@hooks/useAuth';
import { useLanguage } from '@contexts/LanguageContext';
import { HallSyncLogo } from './HallSyncLogo';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { user, organization, logout } = useAuth();
  const { t } = useLanguage();

  const navigation =
    user?.role === 'SUPER_ADMIN'
      ? [
          { name: 'Super Admin & Billing', href: '/super-admin', icon: ShieldCheck },
          { name: 'Audit Logs', href: '/audit-logs', icon: History },
        ]
      : user?.role === 'OWNER'
      ? [
          { name: t('dashboard'), href: '/', icon: LayoutDashboard },
          { name: t('halls'), href: '/halls', icon: Building2 },
          { name: 'Packages', href: '/packages', icon: Utensils },
          { name: t('bookings'), href: '/bookings', icon: CalendarCheck },
          { name: 'Cash Handover', href: '/cash-handover', icon: Banknote },
          { name: 'Event P&L', href: '/reports', icon: TrendingUp },
          { name: 'Audit Logs', href: '/audit-logs', icon: History },
          { name: 'Team & Settings', href: '/settings', icon: Settings },
        ]
      : [
          { name: t('dashboard'), href: '/', icon: LayoutDashboard },
          { name: t('halls'), href: '/halls', icon: Building2 },
          { name: 'Packages', href: '/packages', icon: Utensils },
          { name: t('bookings'), href: '/bookings', icon: CalendarCheck },
          { name: 'Cash Handover', href: '/cash-handover', icon: Banknote },
        ];

  return (
    <>
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-[#122B4C] text-white transform transition-transform duration-200 ease-in-out lg:translate-x-0 print:hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-white/10">
          <HallSyncLogo variant="light" size="sm" />
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-lg"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex flex-col justify-between h-[calc(100%-4rem)] p-4">
          <div className="space-y-1.5">
            {navigation.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.href === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition ${
                    isActive
                      ? 'bg-[#009D85] text-white shadow-sm'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <item.icon className="w-5 h-5" />
                <span>{item.name}</span>
              </NavLink>
            ))}

            <NavLink
              to="/venues"
              onClick={onClose}
              className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-white/10 hover:text-white transition"
            >
              <Globe className="w-5 h-5 text-[#F3A712]" />
              <span>Public Venues</span>
            </NavLink>
          </div>

          <div className="pt-4 border-t border-white/10">
            <div className="px-3.5 py-2.5 mb-2 bg-white/5 border border-white/10 rounded-lg">
              <p className="text-[10px] font-semibold text-[#F3A712] uppercase tracking-wider">
                {user?.role || 'USER'}
              </p>
              <p className="text-sm font-semibold text-white truncate mt-0.5">
                {user?.role === 'SUPER_ADMIN'
                  ? 'Platform Administration'
                  : organization?.name || 'Convention Center'}
              </p>
            </div>
            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200 transition"
            >
              <LogOut className="w-5 h-5" />
              <span>{t('logout')}</span>
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
}

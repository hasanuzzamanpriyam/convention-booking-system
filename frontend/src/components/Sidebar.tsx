import { NavLink, useLocation } from 'react-router-dom';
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
  User,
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
  const location = useLocation();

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
          { name: 'Profile', href: '/profile', icon: User },
        ]
      : [
          { name: t('dashboard'), href: '/', icon: LayoutDashboard },
          { name: t('halls'), href: '/halls', icon: Building2 },
          { name: 'Packages', href: '/packages', icon: Utensils },
          { name: t('bookings'), href: '/bookings', icon: CalendarCheck },
          { name: 'Cash Handover', href: '/cash-handover', icon: Banknote },
          { name: 'Profile', href: '/profile', icon: User },
        ];

  const isPublicVenuesActive = location.pathname === '/venues' || location.pathname.startsWith('/venues/');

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
        role="navigation"
        aria-label="Main navigation"
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-white/10 flex-shrink-0">
          <HallSyncLogo variant="light" size="sm" />
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 text-slate-300 hover:text-white rounded-lg transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex flex-col h-[calc(100%-4rem)] p-4 overflow-y-auto sidebar-scroll">
          <div className="space-y-1 flex-shrink-0">
            {navigation.map((item) => (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.href === '/'}
                onClick={onClose}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                    isActive
                      ? 'bg-[#009D85] text-white shadow-[0_4px_14px_rgba(0,157,133,0.3)]'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
                  }`
                }
              >
                <item.icon className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
                <span className="truncate">{item.name}</span>
              </NavLink>
            ))}

            <NavLink
              to="/venues"
              onClick={onClose}
              className={`flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                isPublicVenuesActive
                  ? 'bg-[#009D85] text-white shadow-[0_4px_14px_rgba(0,157,133,0.3)]'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Globe className="w-5 h-5 flex-shrink-0 text-[#F3A712]" aria-hidden="true" />
              <span className="truncate">Public Venues</span>
            </NavLink>
          </div>

          <div className="pt-4 border-t border-white/10 flex-shrink-0 mt-auto">
            <div className="px-3.5 py-3 mb-3 bg-white/5 border border-white/10 rounded-lg">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-xs font-bold ${
                    user?.role === 'SUPER_ADMIN'
                      ? 'bg-amber-500 text-white'
                      : user?.role === 'OWNER'
                      ? 'bg-emerald-500 text-white'
                      : 'bg-blue-500 text-white'
                  }`}
                >
                  {user?.role === 'SUPER_ADMIN' ? 'SA' : user?.role === 'OWNER' ? 'OW' : 'MG'}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-[10px] font-semibold text-[#F3A712] uppercase tracking-wider truncate">
                    {user?.role || 'USER'}
                  </p>
                  <p className="text-sm font-semibold text-white truncate mt-0.5">
                    {user?.role === 'SUPER_ADMIN'
                      ? 'Platform Administration'
                      : organization?.name || 'Convention Center'}
                  </p>
                </div>
              </div>
            </div>
            <button
              onClick={logout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-300 hover:bg-red-500/15 hover:text-red-200 transition-all duration-150"
            >
              <LogOut className="w-5 h-5 flex-shrink-0" aria-hidden="true" />
              <span className="truncate">{t('logout')}</span>
            </button>
          </div>
        </nav>
      </aside>
    </>
  );
}
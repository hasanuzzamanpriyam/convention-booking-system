import { NavLink, useLocation } from 'react-router-dom';
import { 
  LayoutDashboard, 
  Building2, 
  Calendar, 
  CalendarDays, 
  Package, 
  FileText, 
  Settings, 
  User,
  LogOut,
  X,
} from 'lucide-react';
import { useAuth } from '@hooks/useAuth';
import { useTenant } from '@hooks/useTenant';
import { useState } from 'react';

const navigation = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard },
  { name: 'Rooms', href: '/rooms', icon: Building2 },
  { name: 'Bookings', href: '/bookings', icon: Calendar },
  { name: 'Events', href: '/events', icon: CalendarDays },
  { name: 'Resources', href: '/resources', icon: Package },
  { name: 'Invoices', href: '/invoices', icon: FileText },
  { name: 'Settings', href: '/settings', icon: Settings },
];

export function Sidebar() {
  const location = useLocation();
  const { user, logout } = useAuth();
  const { tenant } = useTenant();
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {isOpen && (
        <div 
          className="fixed inset-0 z-40 bg-black/50 lg:hidden" 
          onClick={() => setIsOpen(false)}
          aria-hidden="true"
        />
      )}
      
      <aside className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-gray-200 transform transition-transform duration-300 ease-in-out lg:translate-x-0 ${
        isOpen ? 'translate-x-0' : '-translate-x-full'
      }`} aria-label="Sidebar">
        <div className="flex items-center justify-between h-16 px-4 border-b border-gray-200 lg:hidden">
          <h2 className="text-lg font-semibold">Navigation</h2>
          <button onClick={() => setIsOpen(false)} className="p-2 text-gray-500 hover:text-gray-700 rounded-lg" aria-label="Close sidebar">
            <X className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
        
        <nav className="flex flex-col h-full" aria-label="Main navigation">
          <div className="flex items-center h-16 px-6 border-b border-gray-200 lg:block">
            <h1 className="text-xl font-bold text-primary-600">ConventionBook</h1>
          </div>
          
          <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
            {navigation.map((item) => {
              const isActive = location.pathname === item.href || 
                (item.href !== '/' && location.pathname.startsWith(item.href));
              return (
                <NavLink
                  key={item.name}
                  to={item.href}
                  className={({ isActive }) => 
                    `flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors ${
                      isActive 
                        ? 'bg-primary-50 text-primary-700' 
                        : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                    }`
                  }
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => setIsOpen(false)}
                >
                  <item.icon className="w-5 h-5 mr-3 flex-shrink-0" aria-hidden="true" />
                  {item.name}
                </NavLink>
              );
            })}
          </div>

          <div className="p-4 border-t border-gray-200">
            <div className="flex items-center px-3 py-2">
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-900 truncate">{tenant?.name}</p>
                <p className="text-xs text-gray-500 truncate">{user?.email}</p>
              </div>
            </div>
            <div className="mt-2 space-y-1">
              <NavLink
                to="/profile"
                className="flex items-center px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 rounded-lg"
                onClick={() => setIsOpen(false)}
              >
                <User className="w-5 h-5 mr-3" aria-hidden="true" />
                Profile
              </NavLink>
              <button
                onClick={() => { logout(); setIsOpen(false); }}
                className="flex items-center w-full px-3 py-2 text-sm text-gray-600 hover:bg-gray-100 hover:text-gray-900 rounded-lg"
              >
                <LogOut className="w-5 h-5 mr-3" aria-hidden="true" />
                Sign out
              </button>
            </div>
          </div>
        </nav>
      </aside>
    </>
  );
}

export function useSidebar() {
  const [isOpen, setIsOpen] = useState(false);
  return { isOpen, setIsOpen, toggle: () => setIsOpen(!isOpen) };
}
import { useLocation } from 'react-router-dom';
import { ChevronRight, Home } from 'lucide-react';

const routeLabels: Record<string, string> = {
  '/': 'Dashboard',
  '/rooms': 'Rooms',
  '/rooms/new': 'New Room',
  '/bookings': 'Bookings',
  '/bookings/new': 'New Booking',
  '/events': 'Events',
  '/events/new': 'New Event',
  '/resources': 'Resources',
  '/invoices': 'Invoices',
  '/settings': 'Settings',
  '/profile': 'Profile',
};

export function Breadcrumb() {
  const location = useLocation();
  const pathnames = location.pathname.split('/').filter(Boolean);
  
  const breadcrumbs = pathnames.map((segment, index) => {
    const path = '/' + pathnames.slice(0, index + 1).join('/');
    const label = routeLabels[path] || segment;
    const isLast = index === pathnames.length - 1;
    return { path, label, isLast };
  });

  return (
    <nav className="flex items-center space-x-2 text-sm" aria-label="Breadcrumb">
      <span className="text-gray-500">
        <Home className="w-4 h-4 inline-block" aria-hidden="true" />
      </span>
      {breadcrumbs.map(({ path, label, isLast }, index) => (
        <span key={path} className="flex items-center">
          <ChevronRight className="w-4 h-4 text-gray-400 mx-2" aria-hidden="true" />
          {isLast ? (
            <span className="font-medium text-gray-900" aria-current="page">{label}</span>
          ) : (
            <a href={path} className="text-gray-500 hover:text-gray-700">{label}</a>
          )}
        </span>
      ))}
    </nav>
  );
}
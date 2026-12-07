import { Building2, Calendar, Users, DollarSign, Calendar as CalendarIcon, Clock, MapPin, Package } from 'lucide-react';
import { format } from 'date-fns';
import { useQuery } from '@tanstack/react-query';
import { api } from '@services/api';
import { Booking, Room } from '@types';
import { Card } from '@components/ui/Card';
import { Badge } from '@components/ui/Badge';

interface StatCardProps {
  title: string;
  value: string | number;
  change?: string;
  changeType?: 'increase' | 'decrease' | 'neutral';
  icon: React.ReactNode;
  iconColor: string;
}

function StatCard({ title, value, change, changeType = 'neutral', icon, iconColor }: StatCardProps) {
  return (
    <Card className="p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-500">{title}</p>
          <p className="mt-1 text-3xl font-bold text-gray-900">{value}</p>
          {change && (
            <p className={`mt-2 text-sm ${changeType === 'increase' ? 'text-green-600' : changeType === 'decrease' ? 'text-red-600' : 'text-gray-500'}`}>
              {change}
            </p>
          )}
        </div>
        <div className={`p-3 rounded-xl ${iconColor}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}

function UpcomingBookings() {
  const { data, isLoading } = useQuery({
    queryKey: ['upcomingBookings'],
    queryFn: async () => {
      const today = new Date();
      const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
      return api.getPaginated<Booking>('/bookings', {
        startDate: today.toISOString(),
        endDate: nextWeek.toISOString(),
        status: 'CONFIRMED',
        limit: 5,
        sortBy: 'startTime',
        sortOrder: 'asc',
      });
    },
  });

  if (isLoading) {
    return (
      <Card>
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Upcoming Bookings</h3>
        </div>
        <div className="p-4 space-y-4">
          {[...Array(3)].map((_, i) => (
            <div key={i} className="animate-pulse flex items-center space-x-4">
              <div className="h-12 w-12 rounded-lg bg-gray-200" />
              <div className="flex-1 space-y-2">
                <div className="h-4 w-3/4 bg-gray-200 rounded" />
                <div className="h-3 w-1/2 bg-gray-200 rounded" />
              </div>
            </div>
          ))}
        </div>
      </Card>
    );
  }

  const bookings = data?.data || [];

  if (bookings.length === 0) {
    return (
      <Card>
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Upcoming Bookings</h3>
        </div>
        <div className="p-8 text-center text-gray-500">
          <CalendarIcon className="w-12 h-12 mx-auto text-gray-300 mb-4" />
          <p>No upcoming bookings this week</p>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <div className="p-4 border-b border-gray-200 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Upcoming Bookings</h3>
        <a href="/bookings" className="text-sm text-primary-600 hover:text-primary-500">View all</a>
      </div>
      <div className="divide-y divide-gray-200">
        {bookings.map((booking) => (
          <div key={booking.id} className="p-4 flex items-center justify-between hover:bg-gray-50">
            <div className="flex items-center space-x-4">
              <div className="p-3 bg-primary-100 rounded-xl">
                <CalendarIcon className="w-5 h-5 text-primary-600" />
              </div>
              <div>
                <p className="font-medium text-gray-900">{booking.title}</p>
                <p className="text-sm text-gray-500 flex items-center space-x-3">
                  <span className="flex items-center space-x-1">
                    <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{format(new Date(booking.startTime), 'MMM d, h:mm a')} - {format(new Date(booking.endTime), 'h:mm a')}</span>
                  </span>
                  <span className="flex items-center space-x-1">
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{booking.room?.name}</span>
                  </span>
                </p>
              </div>
            </div>
            <div className="flex items-center space-x-2">
              <Badge variant={booking.status === 'CONFIRMED' ? 'success' : 'warning'}>
                {booking.status}
              </Badge>
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

function QuickActions() {
  const actions = [
    { name: 'Add Room', href: '/rooms', icon: Building2, description: 'Create a new venue or room' },
    { name: 'New Booking', href: '/bookings', icon: Calendar, description: 'Schedule a new booking' },
    { name: 'Create Event', href: '/events', icon: Users, description: 'Set up a new event' },
    { name: 'Add Resource', href: '/resources', icon: Package, description: 'Add equipment or services' },
  ];

  return (
    <Card>
      <div className="p-4 border-b border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900">Quick Actions</h3>
      </div>
      <div className="p-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {actions.map((action) => (
            <a
              key={action.name}
              href={action.href}
              className="p-4 border border-gray-200 rounded-xl hover:border-primary-300 hover:bg-primary-50 transition-colors"
            >
              <div className="p-2 bg-primary-100 rounded-lg w-fit mb-3">
                <action.icon className="w-5 h-5 text-primary-600" aria-hidden="true" />
              </div>
              <p className="font-medium text-gray-900">{action.name}</p>
              <p className="text-xs text-gray-500 mt-1">{action.description}</p>
            </a>
          ))}
        </div>
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  const { data: bookingsData } = useQuery({
    queryKey: ['dashboardBookings'],
    queryFn: () => api.getPaginated<Booking>('/bookings', { limit: 100 }),
  });

  const { data: roomsData } = useQuery({
    queryKey: ['dashboardRooms'],
    queryFn: () => api.getPaginated<Room>('/rooms', { limit: 100, isActive: true }),
  });

  const bookings = bookingsData?.data || [];
  const rooms = roomsData?.data || [];

  const totalBookings = bookings.length;
  const confirmedBookings = bookings.filter(b => b.status === 'CONFIRMED').length;
  const pendingBookings = bookings.filter(b => b.status === 'PENDING').length;
  const totalRevenue = bookings
    .filter(b => b.status === 'CONFIRMED' || b.status === 'COMPLETED')
    .reduce((sum, b) => sum + Number(b.totalAmount), 0);
  const activeRooms = rooms.length;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-gray-600 mt-1">Overview of your convention center activity</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
        <StatCard
          title="Total Bookings"
          value={totalBookings}
          change="+12% from last month"
          changeType="increase"
          icon={<CalendarIcon className="w-6 h-6" />}
          iconColor="bg-blue-100 text-blue-600"
        />
        <StatCard
          title="Confirmed"
          value={confirmedBookings}
          change={`${confirmedBookings > 0 ? Math.round((confirmedBookings / totalBookings) * 100) : 0}% of total`}
          changeType="neutral"
          icon={<Building2 className="w-6 h-6" />}
          iconColor="bg-green-100 text-green-600"
        />
        <StatCard
          title="Pending"
          value={pendingBookings}
          change={pendingBookings > 0 ? 'Needs review' : 'All caught up'}
          changeType={pendingBookings > 0 ? 'increase' : 'neutral'}
          icon={<CalendarIcon className="w-6 h-6" />}
          iconColor="bg-yellow-100 text-yellow-600"
        />
        <StatCard
          title="Revenue"
          value={`$${totalRevenue.toLocaleString()}`}
          change="+8% from last month"
          changeType="increase"
          icon={<DollarSign className="w-6 h-6" />}
          iconColor="bg-purple-100 text-purple-600"
        />
        <StatCard
          title="Active Rooms"
          value={activeRooms}
          change="Available for booking"
          changeType="neutral"
          icon={<Building2 className="w-6 h-6" />}
          iconColor="bg-indigo-100 text-indigo-600"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <UpcomingBookings />
        </div>
        <div>
          <QuickActions />
        </div>
      </div>
    </div>
  );
}
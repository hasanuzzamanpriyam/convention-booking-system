import { Plus, Search, CalendarDays } from 'lucide-react';
import { useState } from 'react';
import { Card } from '@components/ui/Card';
import { Button } from '@components/ui/Button';
import { Input } from '@components/ui/Input';

export default function EventsPage() {
  const [filters, setFilters] = useState({
    search: '',
    status: '',
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Events</h1>
          <p className="text-gray-600">Manage your convention center events</p>
        </div>
        <Button onClick={() => { /* setEditingEvent(null); setShowForm(true); */ }}>
          <Plus className="w-4 h-4 mr-2" />
          New Event
        </Button>
      </div>

      <Card className="p-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <Input
              type="text"
              placeholder="Search events..."
              value={filters.search}
              onChange={e => setFilters({ ...filters, search: e.target.value })}
            />
          </div>
          <select
            value={filters.status}
            onChange={e => setFilters({ ...filters, status: e.target.value })}
            className="w-auto px-3 py-2 text-sm border border-gray-300 rounded-lg shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
          >
            <option value="">All Status</option>
            <option value="DRAFT">Draft</option>
            <option value="PUBLISHED">Published</option>
            <option value="ONGOING">Ongoing</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
        </div>
      </Card>

      <Card>
        <div className="p-4 border-b border-gray-200">
          <h3 className="text-lg font-semibold text-gray-900">Events (Coming Soon)</h3>
        </div>
        <div className="p-8 text-center text-gray-500">
          <CalendarDays className="w-12 h-12 mx-auto text-gray-300 mb-4" />
          <p>Event management features coming soon</p>
          <p className="text-sm mt-2">Event creation, agenda builder, speaker management, attendee registration</p>
        </div>
      </Card>
    </div>
  );
}
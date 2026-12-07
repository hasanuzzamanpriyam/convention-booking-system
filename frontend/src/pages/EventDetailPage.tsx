import { useParams } from 'react-router-dom';
import { ArrowLeft, CalendarDays, Edit } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { Card } from '@components/ui/Card';
import { Button } from '@components/ui/Button';

export default function EventDetailPage() {
  const { id } = useParams<{ id: string }>();

  return (
    <div className="space-y-6">
      <NavLink to="/events" className="btn-ghost inline-flex items-center space-x-2">
        <ArrowLeft className="w-4 h-4" />
        <span>Back to Events</span>
      </NavLink>

      <Card>
        <div className="p-6 border-b border-gray-200">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Event Details</h1>
              <p className="text-gray-600 mt-1">Event ID: {id}</p>
            </div>
            <NavLink to={`/events/${id}/edit`} className="btn-secondary">
              <Edit className="w-4 h-4 mr-2" />
              Edit
            </NavLink>
          </div>
        </div>

        <div className="p-6">
          <div className="bg-gray-50 rounded-xl p-12 text-center text-gray-500">
            <CalendarDays className="w-12 h-12 mx-auto text-gray-300 mb-4" />
            <p>Event detail view coming soon</p>
            <p className="text-sm mt-2">Agenda builder, speaker management, attendee registration</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
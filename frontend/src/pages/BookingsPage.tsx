import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Calendar, Sun, Moon, Eye } from 'lucide-react';
import { api } from '@services/api';
import { Booking, Hall } from '@types';
import { useLanguage } from '@contexts/LanguageContext';
import { BookingDetailsDrawer } from '@components/BookingDetailsDrawer';

export default function BookingsPage() {
  const { t } = useLanguage();
  const [hallFilter, setHallFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedBooking, setSelectedBooking] = useState<Booking | null>(null);

  const { data: halls = [] } = useQuery({
    queryKey: ['halls'],
    queryFn: () => api.get<Hall[]>('/halls'),
  });

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ['bookings', hallFilter, statusFilter],
    queryFn: () =>
      api.get<Booking[]>('/bookings', {
        ...(hallFilter ? { hallId: hallFilter } : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      }),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#122B4C]">{t('bookings')}</h1>
          <p className="text-sm text-slate-500">View all bookings, payment status, and print money receipts.</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={hallFilter}
            onChange={(e) => setHallFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="">{t('allHalls')}</option>
            {halls.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
          >
            <option value="">All Statuses</option>
            <option value="CONFIRMED">{t('confirmed')}</option>
            <option value="HOLD">{t('hold')}</option>
            <option value="CANCELLED">{t('cancelled')}</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <th className="px-4 py-3">{t('eventDate')}</th>
                <th className="px-4 py-3">{t('hall')}</th>
                <th className="px-4 py-3">{t('customerName')}</th>
                <th className="px-4 py-3">{t('status')}</th>
                <th className="px-4 py-3 text-right">{t('netAmount')}</th>
                <th className="px-4 py-3 text-right">{t('paidAmount')}</th>
                <th className="px-4 py-3 text-right">{t('dueAmount')}</th>
                <th className="px-4 py-3 text-right">{t('actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    Loading bookings...
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No bookings found.
                  </td>
                </tr>
              ) : (
                bookings.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5 font-medium text-slate-900">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                        {new Date(b.eventDate).toLocaleDateString('en-GB', { timeZone: 'UTC' })}
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                        {b.shift === 'DAY' ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
                        {b.shift === 'DAY' ? t('dayShift') : t('nightShift')}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-800">{b.hall?.name}</td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{b.customerName}</p>
                      <p className="text-xs text-slate-500">{b.customerPhone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          b.status === 'CONFIRMED'
                            ? 'bg-red-100 text-red-800'
                            : b.status === 'HOLD'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {b.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-medium">৳{Number(b.netAmount).toLocaleString()}</td>
                    <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                      ৳{Number(b.paidAmount).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-red-600">
                      ৳{Number(b.dueAmount).toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        onClick={() => setSelectedBooking(b)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#122B4C]/5 hover:bg-[#122B4C]/10 text-[#122B4C] text-xs font-semibold transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Details
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <BookingDetailsDrawer
        booking={selectedBooking}
        onClose={() => setSelectedBooking(null)}
        onBookingUpdated={(updated) => setSelectedBooking(updated)}
      />
    </div>
  );
}

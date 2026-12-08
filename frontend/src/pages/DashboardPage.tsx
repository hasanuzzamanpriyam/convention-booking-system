import { useState, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import { DatesSetArg, DayCellContentArg } from '@fullcalendar/core';
import {
  CalendarCheck,
  Clock,
  Wallet,
  AlertTriangle,
  Plus,
  Sun,
  Moon,
  Filter,
} from 'lucide-react';
import { api } from '@services/api';
import { Booking, DashboardSummary, Hall, Shift } from '@types';
import { useLanguage } from '@contexts/LanguageContext';
import { QuickAvailabilityBar } from '@components/QuickAvailabilityBar';
import { NewBookingModal } from '@components/NewBookingModal';
import { BookingDetailsDrawer } from '@components/BookingDetailsDrawer';

function formatISO(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export default function DashboardPage() {
  const { t } = useLanguage();

  const now = new Date();
  const [calendarMonth, setCalendarMonth] = useState(now.getMonth() + 1);
  const [calendarYear, setCalendarYear] = useState(now.getFullYear());
  const [selectedHallId, setSelectedHallId] = useState<string>('');

  // Modal & Drawer states
  const [newBookingState, setNewBookingState] = useState<{
    isOpen: boolean;
    date?: string;
    shift?: Shift;
    hallId?: string;
  }>({ isOpen: false });
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);

  const { data: summary } = useQuery({
    queryKey: ['dashboardSummary'],
    queryFn: () => api.get<DashboardSummary>('/bookings/summary'),
  });

  const { data: halls = [] } = useQuery({
    queryKey: ['halls'],
    queryFn: () => api.get<Hall[]>('/halls'),
  });

  const { data: calendarBookings = [] } = useQuery({
    queryKey: ['calendarBookings', calendarMonth, calendarYear, selectedHallId],
    queryFn: () =>
      api.get<Booking[]>('/bookings/calendar', {
        month: calendarMonth,
        year: calendarYear,
        ...(selectedHallId ? { hallId: selectedHallId } : {}),
      }),
  });

  // Group bookings by YYYY-MM-DD for quick lookup inside FullCalendar day cells
  const bookingsByDate = useMemo(() => {
    const map = new Map<string, Booking[]>();
    for (const b of calendarBookings) {
      const dateKey = String(b.eventDate).slice(0, 10);
      const list = map.get(dateKey) || [];
      list.push(b);
      map.set(dateKey, list);
    }
    return map;
  }, [calendarBookings]);

  const handleDatesSet = (arg: DatesSetArg) => {
    const mid = new Date((arg.start.getTime() + arg.end.getTime()) / 2);
    setCalendarMonth(mid.getMonth() + 1);
    setCalendarYear(mid.getFullYear());
  };

  const openNewBooking = (date: string, shift: Shift = 'DAY', hallId?: string) => {
    setActiveBooking(null);
    setNewBookingState({
      isOpen: true,
      date,
      shift,
      hallId: hallId || selectedHallId || halls[0]?.id,
    });
  };

  const openBookingDetails = (booking: Booking) => {
    setNewBookingState({ isOpen: false });
    setActiveBooking(booking);
  };

  const renderDayCellContent = (arg: DayCellContentArg) => {
    const dateStr = formatISO(arg.date);
    const dayBookings = bookingsByDate.get(dateStr) || [];
    const daySlotBookings = dayBookings.filter((b) => b.shift === 'DAY');
    const nightSlotBookings = dayBookings.filter((b) => b.shift === 'NIGHT');

    const totalHallsCount = selectedHallId ? 1 : halls.length;
    const hasFreeDay = totalHallsCount > daySlotBookings.length;
    const hasFreeNight = totalHallsCount > nightSlotBookings.length;

    return (
      <div className="w-full h-full flex flex-col gap-1 p-1 min-h-[86px]">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700">{arg.dayNumberText}</span>
        </div>

        <div className="flex flex-col gap-1 mt-0.5">
          {/* Booked Day Slots */}
          {daySlotBookings.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openBookingDetails(b);
              }}
              className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-semibold truncate flex items-center gap-1 border transition ${
                b.status === 'CONFIRMED'
                  ? 'bg-red-100 text-red-800 border-red-200 hover:bg-red-200'
                  : 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200'
              }`}
              title={`${b.hall?.name || ''} - ${b.customerName} (${b.status})`}
            >
              <Sun className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">
                {selectedHallId ? b.customerName : `${b.hall?.name?.split(' ')[0] || 'Hall'}: ${b.customerName}`}
              </span>
            </button>
          ))}

          {/* Free Day Slot Indicator */}
          {hasFreeDay && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openNewBooking(dateStr, 'DAY');
              }}
              className="w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 flex items-center gap-1 transition"
            >
              <Sun className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">
                {t('dayShift')}: {t('available')}
              </span>
            </button>
          )}

          {/* Booked Night Slots */}
          {nightSlotBookings.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openBookingDetails(b);
              }}
              className={`w-full text-left px-1.5 py-0.5 rounded text-[10px] font-semibold truncate flex items-center gap-1 border transition ${
                b.status === 'CONFIRMED'
                  ? 'bg-red-100 text-red-800 border-red-200 hover:bg-red-200'
                  : 'bg-amber-100 text-amber-800 border-amber-200 hover:bg-amber-200'
              }`}
              title={`${b.hall?.name || ''} - ${b.customerName} (${b.status})`}
            >
              <Moon className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">
                {selectedHallId ? b.customerName : `${b.hall?.name?.split(' ')[0] || 'Hall'}: ${b.customerName}`}
              </span>
            </button>
          ))}

          {/* Free Night Slot Indicator */}
          {hasFreeNight && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                openNewBooking(dateStr, 'NIGHT');
              }}
              className="w-full text-left px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 flex items-center gap-1 transition"
            >
              <Moon className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">
                {t('nightShift')}: {t('available')}
              </span>
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Quick Availability Checker Bar (Prompt 7) */}
      <QuickAvailabilityBar
        onSelectAvailableSlot={(date, shift, hallId) => openNewBooking(date, shift, hallId)}
        onSelectBooking={(booking) => setActiveBooking(booking)}
      />

      {/* Top Summary Cards (Prompt 5) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('totalBookingsThisMonth')}</p>
            <p className="text-2xl font-bold text-[#122B4C] mt-1">
              {summary?.totalBookingsThisMonth ?? 0}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#122B4C]/10 text-[#122B4C]">
            <CalendarCheck className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('upcomingEvents7Days')}</p>
            <p className="text-2xl font-bold text-[#122B4C] mt-1">
              {summary?.upcomingEventsNext7Days ?? 0}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F3A712]/15 text-[#d98a00]">
            <Clock className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('totalRevenue')}</p>
            <p className="text-2xl font-bold text-[#009D85] mt-1">
              ৳{(summary?.totalRevenue ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#009D85]/10 text-[#009D85]">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">{t('totalDueAmount')}</p>
            <p className="text-2xl font-bold text-red-600 mt-1">
              ৳{(summary?.totalDueAmount ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-red-50 text-red-600">
            <AlertTriangle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Interactive Booking Calendar (Prompt 5) */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="text-lg font-bold text-[#122B4C]">{t('bookingCalendar')}</h2>
            <div className="flex flex-wrap items-center gap-3 mt-1 text-xs">
              <span className="inline-flex items-center gap-1.5 text-red-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-red-500" /> {t('confirmed')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-amber-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> {t('hold')}
              </span>
              <span className="inline-flex items-center gap-1.5 text-emerald-700 font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> {t('available')}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-slate-400" />
              <select
                value={selectedHallId}
                onChange={(e) => setSelectedHallId(e.target.value)}
                className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#009D85]"
              >
                <option value="">{t('allHalls')}</option>
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => openNewBooking(formatISO(new Date()), 'DAY')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold transition shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {t('newBooking')}
            </button>
          </div>
        </div>

        <div className="fc-custom-wrapper">
          <FullCalendar
            plugins={[dayGridPlugin, interactionPlugin]}
            initialView="dayGridMonth"
            height="auto"
            datesSet={handleDatesSet}
            dayCellContent={renderDayCellContent}
            dateClick={(info) => {
              const target = info.jsEvent.target as HTMLElement | null;
              if (target?.closest('button')) return;
              openNewBooking(info.dateStr, 'DAY');
            }}
            headerToolbar={{
              left: 'prev,next today',
              center: 'title',
              right: '',
            }}
          />
        </div>
      </div>

      {/* New Booking Modal */}
      <NewBookingModal
        isOpen={newBookingState.isOpen}
        onClose={() => setNewBookingState({ isOpen: false })}
        halls={halls}
        initialDate={newBookingState.date}
        initialShift={newBookingState.shift}
        initialHallId={newBookingState.hallId}
      />

      {/* Booking Details Drawer */}
      <BookingDetailsDrawer
        booking={activeBooking}
        onClose={() => setActiveBooking(null)}
        onBookingUpdated={(updated) => setActiveBooking(updated)}
      />
    </div>
  );
}

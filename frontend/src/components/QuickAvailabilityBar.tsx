import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarSearch, Sun, Moon, CheckCircle2, AlertCircle, Clock } from 'lucide-react';
import { api } from '@services/api';
import { AvailabilityCheckResponse, Booking, Shift } from '@types';
import { useLanguage } from '@contexts/LanguageContext';

interface QuickAvailabilityBarProps {
  onSelectAvailableSlot: (date: string, shift: Shift, hallId: string) => void;
  onSelectBooking: (booking: Booking) => void;
}

function getNextFridayISO(): string {
  const today = new Date();
  const day = today.getDay();
  const diff = (5 - day + 7) % 7 || 7;
  const nextFriday = new Date(today);
  nextFriday.setDate(today.getDate() + diff);
  return nextFriday.toISOString().slice(0, 10);
}

export function QuickAvailabilityBar({
  onSelectAvailableSlot,
  onSelectBooking,
}: QuickAvailabilityBarProps) {
  const { t } = useLanguage();
  const [selectedDate, setSelectedDate] = useState<string>(getNextFridayISO);

  const { data, isLoading } = useQuery({
    queryKey: ['availability', selectedDate],
    queryFn: () =>
      api.get<AvailabilityCheckResponse>('/bookings/check-availability', {
        date: selectedDate,
      }),
    enabled: !!selectedDate,
  });

  const renderSlotBadge = (
    status: 'AVAILABLE' | 'CONFIRMED' | 'HOLD',
    shift: Shift,
    hallId: string,
    booking: Booking | null
  ) => {
    const ShiftIcon = shift === 'DAY' ? Sun : Moon;
    const shiftLabel = shift === 'DAY' ? t('dayShift') : t('nightShift');

    if (status === 'AVAILABLE') {
      return (
        <button
          type="button"
          onClick={() => onSelectAvailableSlot(selectedDate, shift, hallId)}
          className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 text-xs font-medium transition w-full whitespace-nowrap"
        >
          <span className="flex items-center gap-1.5 shrink-0">
            <ShiftIcon className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{shiftLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold shrink-0">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{t('available')}</span>
          </span>
        </button>
      );
    }

    if (status === 'HOLD') {
      return (
        <button
          type="button"
          onClick={() => booking && onSelectBooking(booking)}
          className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 text-xs font-medium transition w-full whitespace-nowrap"
        >
          <span className="flex items-center gap-1.5 shrink-0">
            <ShiftIcon className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>{shiftLabel}</span>
          </span>
          <span className="inline-flex items-center gap-1 font-semibold shrink-0">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>{t('hold')}</span>
          </span>
        </button>
      );
    }

    return (
      <button
        type="button"
        onClick={() => booking && onSelectBooking(booking)}
        className="flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg bg-red-50 hover:bg-red-100 border border-red-200 text-red-800 text-xs font-medium transition w-full whitespace-nowrap"
      >
        <span className="flex items-center gap-1.5 shrink-0">
          <ShiftIcon className="w-3.5 h-3.5 text-red-600 shrink-0" />
          <span>{shiftLabel}</span>
        </span>
        <span className="inline-flex items-center gap-1 font-semibold shrink-0">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{t('confirmed')}</span>
        </span>
      </button>
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-4 mb-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-lg bg-[#122B4C] text-[#F3A712]">
            <CalendarSearch className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-[#122B4C]">{t('quickAvailability')}</h2>
            <p className="text-xs text-slate-500">
              {t('pickDate')}: <span className="font-semibold text-slate-700">{selectedDate}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="quick-date" className="text-xs font-medium text-slate-600">
            {t('pickDate')}:
          </label>
          <input
            id="quick-date"
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="px-3 py-1.5 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
          />
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2].map((i) => (
            <div key={i} className="h-24 rounded-lg bg-slate-100 animate-pulse" />
          ))}
        </div>
      ) : data?.halls && data.halls.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {data.halls.map((hall) => (
            <div
              key={hall.id}
              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex flex-col gap-2.5"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900 truncate">{hall.name}</h3>
                <span className="text-xs text-slate-500">
                  {hall.capacity} {t('guests')}
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {renderSlotBadge(hall.dayStatus, 'DAY', hall.id, hall.dayBooking)}
                {renderSlotBadge(hall.nightStatus, 'NIGHT', hall.id, hall.nightBooking)}
              </div>
              {(hall.dayConflictReason || hall.nightConflictReason) && (
                <div className="text-[11px] text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1 space-y-0.5">
                  {hall.dayConflictReason && <p>Day: {hall.dayConflictReason}</p>}
                  {hall.nightConflictReason && <p>Night: {hall.nightConflictReason}</p>}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-slate-500">No halls configured yet.</p>
      )}
    </div>
  );
}

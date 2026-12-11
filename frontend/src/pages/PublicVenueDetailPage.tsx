import { useState, useMemo, useEffect } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MapPin,
  Phone,
  Users,
  Sun,
  Moon,
  ArrowLeft,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import { Shift, PublicHall } from '@types';
import { HallSyncLogo } from '@components/HallSyncLogo';

interface AvailabilitySlot {
  hallId: string;
  date: string;
  shift: Shift;
  status: 'CONFIRMED' | 'HOLD';
}

interface VenueAvailabilityResponse {
  venue: {
    id: string;
    name: string;
    slug: string;
    address?: string | null;
    city?: string | null;
    phone?: string | null;
    description?: string | null;
    logo?: string | null;
    halls: PublicHall[];
  };
  month: string;
  availability: AvailabilitySlot[];
}

interface BookingConfirmation {
  referenceCode: string;
  bookingId: string;
  status: string;
  hallName: string;
  organizationName: string;
  eventDate: string;
  shift: Shift;
  estimatedTotal: number;
}

export default function PublicVenueDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const [searchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const paramDate = searchParams.get('date');
  const paramShift = searchParams.get('shift') as Shift | null;
  const paramHallId = searchParams.get('hallId');

  const [month, setMonth] = useState(() =>
    paramDate && /^\d{4}-\d{2}/.test(paramDate)
      ? paramDate.slice(0, 7)
      : new Date().toISOString().slice(0, 7)
  );
  const [selectedHallId, setSelectedHallId] = useState(paramHallId || '');
  const [eventDate, setEventDate] = useState(() => paramDate || new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState<Shift>(
    paramShift === 'DAY' || paramShift === 'NIGHT' ? paramShift : 'DAY'
  );

  useEffect(() => {
    if (paramDate) setEventDate(paramDate);
    if (paramShift === 'DAY' || paramShift === 'NIGHT') setShift(paramShift);
    if (paramHallId) setSelectedHallId(paramHallId);
  }, [paramDate, paramShift, paramHallId]);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [eventType, setEventType] = useState('Wedding Reception');
  const [guestCount, setGuestCount] = useState(300);
  const [notes, setNotes] = useState('');
  const [confirmation, setConfirmation] = useState<BookingConfirmation | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['publicVenueAvailability', slug, month],
    queryFn: () =>
      api.get<VenueAvailabilityResponse>(`/public/venues/${slug}/availability`, { month }),
    enabled: !!slug,
  });

  const venue = data?.venue;
  const halls = venue?.halls || [];
  const activeHallId = selectedHallId || halls[0]?.id || '';

  // Build days in selected month
  const daysInMonth = useMemo(() => {
    const [y, m] = month.split('-').map(Number);
    const totalDays = new Date(y, m, 0).getDate();
    return Array.from({ length: totalDays }, (_, idx) => {
      const day = String(idx + 1).padStart(2, '0');
      return `${month}-${day}`;
    });
  }, [month]);

  const slotMap = useMemo(() => {
    const map = new Map<string, 'CONFIRMED' | 'HOLD'>();
    for (const item of data?.availability || []) {
      map.set(`${item.hallId}_${item.date}_${item.shift}`, item.status);
    }
    return map;
  }, [data?.availability]);

  const bookingMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      api.post<BookingConfirmation>('/public/bookings', payload),
    onSuccess: (res) => {
      setConfirmation(res);
      toast.success('Booking request submitted!');
      queryClient.invalidateQueries({ queryKey: ['publicVenueAvailability', slug, month] });
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Could not submit booking request');
    },
  });

  const handleSlotClick = (hallId: string, date: string, s: Shift) => {
    setSelectedHallId(hallId);
    setEventDate(date);
    setShift(s);
    setConfirmation(null);
    document.getElementById('booking-request-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeHallId) {
      toast.error('Please select a hall');
      return;
    }
    bookingMutation.mutate({
      hallId: activeHallId,
      customerName,
      customerPhone,
      customerEmail,
      customerAddress,
      eventType,
      eventDate,
      shift,
      guestCount: Number(guestCount),
      notes,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/venues">
            <HallSyncLogo size="sm" />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/venues"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#122B4C] hover:text-[#009D85]"
            >
              <ArrowLeft className="w-4 h-4" />
              All Venues
            </Link>
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#122B4C] text-white"
            >
              Partner Login
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {isLoading ? (
          <div className="h-48 bg-white rounded-2xl border border-slate-200 animate-pulse" />
        ) : !venue ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
            <p className="text-lg font-bold text-[#122B4C]">Venue not found</p>
            <Link to="/venues" className="text-sm text-[#009D85] font-semibold mt-2 inline-block">
              Back to Venues
            </Link>
          </div>
        ) : (
          <>
            {/* Venue Banner */}
            <div className="bg-[#122B4C] text-white rounded-2xl p-6 sm:p-8 shadow-md flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold">{venue.name}</h1>
                {venue.city && (
                  <p className="text-sm text-[#F3A712] font-semibold mt-1">{venue.city}</p>
                )}
                <div className="flex flex-wrap items-center gap-4 mt-2 text-sm text-slate-300">
                  {venue.address && (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="w-4 h-4 text-[#F3A712]" />
                      {venue.address}
                    </span>
                  )}
                  {venue.phone && (
                    <span className="flex items-center gap-1.5">
                      <Phone className="w-4 h-4 text-[#009D85]" />
                      {venue.phone}
                    </span>
                  )}
                </div>
                {venue.description && (
                  <p className="text-sm text-slate-200 mt-3 max-w-2xl">{venue.description}</p>
                )}
              </div>

              <div className="flex items-center gap-2 bg-white/10 px-4 py-2.5 rounded-xl">
                <Calendar className="w-5 h-5 text-[#F3A712]" />
                <div>
                  <label className="block text-[10px] uppercase tracking-wider text-slate-300">
                    Select Month
                  </label>
                  <input
                    type="month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    className="bg-transparent text-white text-sm font-semibold focus:outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Left 2 Columns: Hall Availability Grid (No Customer PII) */}
              <div className="lg:col-span-2 space-y-6">
                {halls.map((hall) => (
                  <div
                    key={hall.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden"
                  >
                    <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-slate-50">
                      <div>
                        <h2 className="text-lg font-bold text-[#122B4C]">{hall.name}</h2>
                        <p className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5" /> {hall.capacity} Guests
                          </span>
                          <span>•</span>
                          <span className="font-semibold text-[#009D85]">
                            Base Price: ৳{hall.basePrice.toLocaleString()}
                          </span>
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-xs">
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <span className="w-2 h-2 rounded-full bg-emerald-500" /> Available
                        </span>
                        <span className="inline-flex items-center gap-1 text-amber-700 font-medium">
                          <span className="w-2 h-2 rounded-full bg-amber-500" /> Hold
                        </span>
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <span className="w-2 h-2 rounded-full bg-red-500" /> Booked
                        </span>
                      </div>
                    </div>

                    {hall.photos && hall.photos.length > 0 && (
                      <div className="mb-4 px-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {hall.photos.map((photo, idx) => (
                            <img
                              key={idx}
                              src={photo}
                              alt={`${hall.name} photo ${idx + 1}`}
                              className="w-full aspect-square object-cover rounded-lg border border-slate-200 cursor-pointer hover:opacity-90 transition"
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="p-4 grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                      {daysInMonth.map((dateStr) => {
                        const dayStatus = slotMap.get(`${hall.id}_${dateStr}_DAY`);
                        const nightStatus = slotMap.get(`${hall.id}_${dateStr}_NIGHT`);
                        const dayNum = dateStr.slice(8, 10);

                        return (
                          <div
                            key={dateStr}
                            className="p-2 rounded-lg border border-slate-200 bg-slate-50/50 space-y-1"
                          >
                            <p className="text-xs font-bold text-[#122B4C]">{dayNum}</p>
                            <button
                              type="button"
                              disabled={!!dayStatus}
                              onClick={() => handleSlotClick(hall.id, dateStr, 'DAY')}
                              className={`w-full px-1.5 py-1 rounded text-[10px] font-semibold flex items-center justify-between transition ${
                                dayStatus === 'CONFIRMED'
                                  ? 'bg-red-100 text-red-700 cursor-not-allowed'
                                  : dayStatus === 'HOLD'
                                  ? 'bg-amber-100 text-amber-800 cursor-not-allowed'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              <span className="flex items-center gap-0.5">
                                <Sun className="w-2.5 h-2.5" /> Day
                              </span>
                              <span>{dayStatus ? (dayStatus === 'CONFIRMED' ? 'Booked' : 'Hold') : 'Free'}</span>
                            </button>

                            <button
                              type="button"
                              disabled={!!nightStatus}
                              onClick={() => handleSlotClick(hall.id, dateStr, 'NIGHT')}
                              className={`w-full px-1.5 py-1 rounded text-[10px] font-semibold flex items-center justify-between transition ${
                                nightStatus === 'CONFIRMED'
                                  ? 'bg-red-100 text-red-700 cursor-not-allowed'
                                  : nightStatus === 'HOLD'
                                  ? 'bg-amber-100 text-amber-800 cursor-not-allowed'
                                  : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'
                              }`}
                            >
                              <span className="flex items-center gap-0.5">
                                <Moon className="w-2.5 h-2.5" /> Night
                              </span>
                              <span>{nightStatus ? (nightStatus === 'CONFIRMED' ? 'Booked' : 'Hold') : 'Free'}</span>
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Right Column: Guest Booking Request Form / Confirmation */}
              <div id="booking-request-form" className="lg:col-span-1">
                {confirmation ? (
                  <div className="bg-white rounded-2xl border-2 border-[#009D85] p-6 shadow-md space-y-4 sticky top-24">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-[#009D85] flex items-center justify-center mx-auto">
                      <CheckCircle2 className="w-7 h-7" />
                    </div>
                    <div className="text-center">
                      <h3 className="text-lg font-bold text-[#122B4C]">Booking Request Submitted!</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        Your slot is currently on <span className="font-bold text-amber-600">HOLD</span> pending venue confirmation.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center">
                      <p className="text-xs text-slate-500 uppercase font-semibold">Reference Code</p>
                      <p className="text-2xl font-extrabold text-[#122B4C] tracking-wider mt-1 font-mono">
                        {confirmation.referenceCode}
                      </p>
                    </div>

                    <div className="text-xs space-y-1.5 text-slate-700">
                      <p>
                        <span className="font-semibold">Hall:</span> {confirmation.hallName}
                      </p>
                      <p>
                        <span className="font-semibold">Date & Shift:</span> {confirmation.eventDate} ({confirmation.shift})
                      </p>
                      <p>
                        <span className="font-semibold">Estimated Rent:</span> ৳
                        {confirmation.estimatedTotal.toLocaleString()}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => setConfirmation(null)}
                      className="w-full py-2.5 rounded-lg bg-[#122B4C] text-white text-sm font-semibold"
                    >
                      Submit Another Request
                    </button>
                  </div>
                ) : (
                  <form
                    onSubmit={handleSubmit}
                    className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4 sticky top-24"
                  >
                    <div>
                      <h3 className="text-lg font-bold text-[#122B4C]">Request a Booking</h3>
                      <p className="text-xs text-slate-500">
                        Submit a HOLD request — no account required.
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Select Hall *</label>
                      <select
                        value={activeHallId}
                        onChange={(e) => setSelectedHallId(e.target.value)}
                        required
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      >
                        {halls.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.name} (৳{h.basePrice.toLocaleString()})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Date *</label>
                        <input
                          type="date"
                          value={eventDate}
                          onChange={(e) => setEventDate(e.target.value)}
                          required
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Shift *</label>
                        <select
                          value={shift}
                          onChange={(e) => setShift(e.target.value as Shift)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        >
                          <option value="DAY">Day Shift</option>
                          <option value="NIGHT">Night Shift</option>
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Your Name *</label>
                      <input
                        type="text"
                        required
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Full name"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Phone *</label>
                        <input
                          type="text"
                          required
                          value={customerPhone}
                          onChange={(e) => setCustomerPhone(e.target.value)}
                          placeholder="017XX-XXXXXX"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Email</label>
                        <input
                          type="email"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="you@email.com"
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Event Type *</label>
                        <input
                          type="text"
                          required
                          value={eventType}
                          onChange={(e) => setEventType(e.target.value)}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">Guests *</label>
                        <input
                          type="number"
                          min={1}
                          required
                          value={guestCount}
                          onChange={(e) => setGuestCount(Number(e.target.value))}
                          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Address</label>
                      <input
                        type="text"
                        value={customerAddress}
                        onChange={(e) => setCustomerAddress(e.target.value)}
                        placeholder="Your address"
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">Notes</label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Any special requirements..."
                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={bookingMutation.isPending}
                      className="w-full py-2.5 px-4 rounded-lg bg-[#009D85] hover:bg-[#00826e] disabled:opacity-60 text-white text-sm font-semibold transition shadow-sm"
                    >
                      {bookingMutation.isPending ? 'Submitting...' : 'Submit Booking Request'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}

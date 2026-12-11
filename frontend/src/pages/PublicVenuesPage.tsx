import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  MapPin,
  Phone,
  Building2,
  Users,
  CalendarSearch,
  ArrowRight,
  Sun,
  Moon,
  CheckCircle2,
} from 'lucide-react';
import { api } from '@services/api';
import { HallSyncLogo } from '@components/HallSyncLogo';
import { PublicHall, PublicVenue } from '@types';

export default function PublicVenuesPage() {
  const [filterDate, setFilterDate] = useState('');
  const [filterShift, setFilterShift] = useState<'' | 'DAY' | 'NIGHT'>('');
  const [city, setCity] = useState('');
  const [minCapacity, setMinCapacity] = useState('');

  const { data: venues = [], isLoading } = useQuery({
    queryKey: ['publicVenuesSearch', filterDate, filterShift, city, minCapacity],
    queryFn: async () => {
      if (filterDate) {
        const res = await api.get<{ venues: PublicVenue[] }>('/public/search-availability', {
          date: filterDate,
          ...(filterShift ? { shift: filterShift } : {}),
          ...(city.trim() ? { city: city.trim() } : {}),
          ...(minCapacity ? { minCapacity: Number(minCapacity) } : {}),
        });
        return res.venues;
      }
      return api.get<PublicVenue[]>('/public/venues');
    },
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Public Navbar */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <Link to="/venues">
            <HallSyncLogo size="sm" showTagline />
          </Link>

          <div className="flex items-center gap-3">
            <Link
              to="/login"
              className="px-4 py-2 rounded-lg text-sm font-semibold text-[#122B4C] hover:bg-slate-100 transition"
            >
              Partner Login
            </Link>
            <Link
              to="/register"
              className="px-4 py-2 rounded-lg text-sm font-semibold bg-[#009D85] hover:bg-[#00826e] text-white transition"
            >
              List Your Venue
            </Link>
          </div>
        </div>
      </header>

      {/* Hero & Check Availability by Date & Shift Search Bar */}
      <section className="bg-[#122B4C] text-white py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-5xl mx-auto text-center space-y-4">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Check Availability by Date & Shift
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto">
            Pick your event date and shift (Day or Night) to instantly see which convention halls are free across the city.
          </p>

          <div className="mt-6 bg-white rounded-2xl p-4 shadow-xl text-slate-900 max-w-4xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-end">
            <div className="text-left">
              <label className="block text-xs font-bold text-[#122B4C] mb-1">Event Date</label>
              <input
                type="date"
                value={filterDate}
                onChange={(e) => setFilterDate(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
              />
            </div>

            <div className="text-left">
              <label className="block text-xs font-bold text-[#122B4C] mb-1">Shift</label>
              <select
                value={filterShift}
                onChange={(e) => setFilterShift(e.target.value as '' | 'DAY' | 'NIGHT')}
                disabled={!filterDate}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white disabled:bg-slate-100"
              >
                <option value="">Any Shift</option>
                <option value="DAY">Day Shift</option>
                <option value="NIGHT">Night Shift</option>
              </select>
            </div>

            <div className="text-left">
              <label className="block text-xs font-bold text-[#122B4C] mb-1">City / Area</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                disabled={!filterDate}
                placeholder="e.g. Dhaka, Banani"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-100"
              />
            </div>

            <div className="text-left">
              <label className="block text-xs font-bold text-[#122B4C] mb-1">Min Guests</label>
              <input
                type="number"
                min={0}
                value={minCapacity}
                onChange={(e) => setMinCapacity(e.target.value)}
                disabled={!filterDate}
                placeholder="e.g. 300"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm disabled:bg-slate-100"
              />
            </div>

            <button
              type="button"
              onClick={() => {
                setFilterDate('');
                setFilterShift('');
                setCity('');
                setMinCapacity('');
              }}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition"
            >
              Reset
            </button>
          </div>
        </div>
      </section>

      {/* Venues Grid */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold text-[#122B4C] flex items-center gap-2">
            <CalendarSearch className="w-5 h-5 text-[#009D85]" />
            {filterDate
              ? `Availability on ${filterDate}${filterShift ? ` (${filterShift} Shift)` : ''}`
              : 'All Convention Centers'}
          </h2>
          <span className="text-sm text-slate-500 font-medium">{venues.length} venues found</span>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-white rounded-2xl border border-slate-200 animate-pulse" />
            ))}
          </div>
        ) : venues.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-700 font-semibold">No venues match your search criteria.</p>
            <p className="text-sm text-slate-500 mt-1">Try selecting a different date, shift, or capacity.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {venues.map((venue) => {
              const minPrice =
                venue.halls.length > 0
                  ? Math.min(...venue.halls.map((h) => Number(h.basePrice)))
                  : 0;
              const maxCapacity =
                venue.halls.length > 0
                  ? Math.max(...venue.halls.map((h) => h.capacity))
                  : 0;

              return (
                <div
                  key={venue.id}
                  className="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition overflow-hidden flex flex-col justify-between"
                >
                  <div className="relative aspect-video overflow-hidden rounded-t-2xl bg-slate-100">
                    {venue.halls[0]?.photos?.[0] ? (
                      <img
                        src={venue.halls[0].photos[0]}
                        alt={venue.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-400">
                        <Building2 className="w-12 h-12" />
                      </div>
                    )}
                  </div>
                  <div className="p-6 space-y-4">
                    <div>
                      <h3 className="text-lg font-bold text-[#122B4C]">{venue.name}</h3>
                      {venue.city && (
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-1 text-[#009D85] font-medium">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          {venue.city}
                        </p>
                      )}
                      {venue.address && (
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3.5 h-3.5 text-[#009D85] shrink-0" />
                          {venue.address}
                        </p>
                      )}
                      {venue.phone && (
                        <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                          <Phone className="w-3.5 h-3.5 text-[#009D85] shrink-0" />
                          {venue.phone}
                        </p>
                      )}
                      {venue.description && (
                        <p className="text-xs text-slate-600 mt-2 line-clamp-2">{venue.description}</p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-700">
                      <span className="px-2.5 py-1 rounded-md bg-slate-100">
                        {venue.halls.length} {venue.halls.length === 1 ? 'Hall' : 'Halls'}
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-slate-100 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#122B4C]" />
                        Up to {maxCapacity} guests
                      </span>
                      {venue.city && (
                        <span className="px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-700 flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" />
                          {venue.city}
                        </span>
                      )}
                    </div>

                    {/* Hall availability list when date is searched */}
                    {filterDate && (
                      <div className="space-y-2 pt-2 border-t border-slate-100">
                        {venue.halls.map((h) => {
                          const targetShift = filterShift || (h.dayAvailable ? 'DAY' : 'NIGHT');
                          const bookingUrl = `/venues/${venue.slug}?date=${filterDate}&shift=${targetShift}&hallId=${h.id}`;

                          return (
                            <div
                              key={h.id}
                              className={`p-2.5 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                                h.isAvailable
                                  ? 'bg-emerald-50/70 border-emerald-200'
                                  : 'bg-slate-50 border-slate-200 opacity-75'
                              }`}
                            >
                              <div>
                                <p className="font-bold text-[#122B4C]">{h.name}</p>
                                <p className="text-[11px] text-slate-600">
                                  {h.capacity} guests • ৳{Number(h.basePrice).toLocaleString()}
                                </p>
                              </div>
                              <div className="flex items-center gap-1.5">
                                {h.isAvailable ? (
                                  <Link
                                    to={bookingUrl}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#009D85] hover:bg-[#00826e] text-white font-semibold"
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    Book
                                  </Link>
                                ) : (
                                  <span className="px-2 py-1 rounded bg-red-100 text-red-700 font-semibold">
                                    Booked
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                    <div>
                      <p className="text-[11px] text-slate-500">Starting from</p>
                      <p className="text-base font-bold text-[#009D85]">
                        ৳{minPrice.toLocaleString()}
                      </p>
                    </div>

                    <Link
                      to={
                        filterDate
                          ? `/venues/${venue.slug}?date=${filterDate}${filterShift ? `&shift=${filterShift}` : ''}`
                          : `/venues/${venue.slug}`
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#122B4C] hover:bg-[#0d2038] text-white text-xs font-semibold transition"
                    >
                      Check Availability
                      <ArrowRight className="w-3.5 h-3.5 text-[#F3A712]" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

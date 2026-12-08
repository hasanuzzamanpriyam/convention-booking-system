import { useQuery } from '@tanstack/react-query';
import { TrendingUp, Wallet, Receipt, DollarSign } from 'lucide-react';
import { api } from '@services/api';
import { EventPnLReport } from '@types';

export default function ReportsPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['eventPnLReport'],
    queryFn: () => api.get<EventPnLReport>('/reports/event-pnl'),
  });

  const summary = data?.summary;
  const events = data?.events || [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#122B4C]">Event Profit & Loss (P&L) Report</h1>
        <p className="text-sm text-slate-500">
          Track per-event revenue, catering/decor/staff expenses, and net profit.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Billed Revenue</p>
            <p className="text-2xl font-bold text-[#122B4C] mt-1">
              ৳{(summary?.totalRevenue ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#122B4C]/10 text-[#122B4C]">
            <Wallet className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Collected</p>
            <p className="text-2xl font-bold text-indigo-700 mt-1">
              ৳{(summary?.totalCollected ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Event Expenses</p>
            <p className="text-2xl font-bold text-red-600 mt-1">
              ৳{(summary?.totalExpenses ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-red-50 text-red-600">
            <Receipt className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Net Profit</p>
            <p
              className={`text-2xl font-bold mt-1 ${
                (summary?.totalNetProfit ?? 0) >= 0 ? 'text-[#009D85]' : 'text-red-600'
              }`}
            >
              ৳{(summary?.totalNetProfit ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#009D85]/10 text-[#009D85]">
            <TrendingUp className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* P&L Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-bold text-[#122B4C]">Per-Event P&L Breakdown</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                <th className="px-4 py-3">Date & Shift</th>
                <th className="px-4 py-3">Customer / Event</th>
                <th className="px-4 py-3">Hall / Package</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3 text-right">Expenses</th>
                <th className="px-4 py-3 text-right">Net Profit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {isLoading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Loading P&L report...
                  </td>
                </tr>
              ) : events.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    No events found.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.bookingId} className="hover:bg-slate-50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-semibold text-[#122B4C]">{ev.eventDate}</p>
                      <p className="text-xs text-slate-500">{ev.shift}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-slate-900">{ev.customerName}</p>
                      <p className="text-xs text-slate-500">
                        {ev.eventType} • {ev.guestCount} guests
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">{ev.hallName}</p>
                      {ev.packageName && (
                        <p className="text-xs text-[#009D85] font-medium">{ev.packageName}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-[#122B4C]">
                      ৳{ev.revenue.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold text-red-600">
                      ৳{ev.totalExpenses.toLocaleString()}
                    </td>
                    <td
                      className={`px-4 py-3 text-right font-bold ${
                        ev.netProfit >= 0 ? 'text-[#009D85]' : 'text-red-700'
                      }`}
                    >
                      ৳{ev.netProfit.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

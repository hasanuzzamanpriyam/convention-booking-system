import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Banknote, Smartphone, ArrowRightLeft, PlusCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import { CashHandoverSummary } from '@types';

export default function CashHandoverPage() {
  const queryClient = useQueryClient();

  const [receivedBy, setReceivedBy] = useState('');
  const [cashAmount, setCashAmount] = useState('');
  const [digitalAmount, setDigitalAmount] = useState('0');
  const [note, setNote] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['cashHandoverSummary'],
    queryFn: () => api.get<CashHandoverSummary>('/cash-handovers/summary'),
  });

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post('/cash-handovers', payload),
    onSuccess: () => {
      toast.success('Cash handover recorded!');
      setReceivedBy('');
      setCashAmount('');
      setDigitalAmount('0');
      setNote('');
      queryClient.invalidateQueries({ queryKey: ['cashHandoverSummary'] });
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to record handover'),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      receivedBy,
      cashAmount: Number(cashAmount) || 0,
      digitalAmount: Number(digitalAmount) || 0,
      note: note || undefined,
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#122B4C]">Daily Cash & Handover</h1>
        <p className="text-sm text-slate-500">
          Reconcile cash vs digital collections (bKash / Bank) and record end-of-day cash handovers.
        </p>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Cash Collected</p>
            <p className="text-2xl font-bold text-[#122B4C] mt-1">
              ৳{(data?.totalCashCollected ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Today: ৳{(data?.todayCashCollected ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#122B4C]/10 text-[#122B4C]">
            <Banknote className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Digital (bKash / Bank)</p>
            <p className="text-2xl font-bold text-indigo-700 mt-1">
              ৳{(data?.totalDigitalCollected ?? 0).toLocaleString()}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Today: ৳{(data?.todayDigitalCollected ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600">
            <Smartphone className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Cash Handed Over</p>
            <p className="text-2xl font-bold text-[#009D85] mt-1">
              ৳{(data?.totalHandedOverCash ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#009D85]/10 text-[#009D85]">
            <ArrowRightLeft className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500">Unhanded Cash Balance</p>
            <p className="text-2xl font-bold text-amber-700 mt-1">
              ৳{(data?.unhandedCashBalance ?? 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#F3A712]/15 text-[#d98a00]">
            <Banknote className="w-6 h-6" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Record Handover Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm space-y-4 h-fit"
        >
          <h2 className="text-base font-bold text-[#122B4C] flex items-center gap-2">
            <PlusCircle className="w-5 h-5 text-[#009D85]" />
            Record Cash Handover
          </h2>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Received By *</label>
            <input
              type="text"
              required
              value={receivedBy}
              onChange={(e) => setReceivedBy(e.target.value)}
              placeholder="e.g., Tariqul Islam (Owner)"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Cash Amount (৳) *</label>
              <input
                type="number"
                min={0}
                required
                value={cashAmount}
                onChange={(e) => setCashAmount(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Digital Amount (৳)</label>
              <input
                type="number"
                min={0}
                value={digitalAmount}
                onChange={(e) => setDigitalAmount(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Note</label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Evening counter closing handover..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={createMutation.isPending}
            className="w-full py-2.5 px-4 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold transition"
          >
            {createMutation.isPending ? 'Recording...' : 'Submit Handover'}
          </button>
        </form>

        {/* Handover History */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-bold text-[#122B4C]">Handover History</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Handed Over By</th>
                  <th className="px-4 py-3">Received By</th>
                  <th className="px-4 py-3 text-right">Cash</th>
                  <th className="px-4 py-3 text-right">Digital</th>
                  <th className="px-4 py-3">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      Loading handovers...
                    </td>
                  </tr>
                ) : !data?.handovers || data.handovers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                      No handovers recorded yet.
                    </td>
                  </tr>
                ) : (
                  data.handovers.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 whitespace-nowrap text-xs font-semibold text-[#122B4C]">
                        {new Date(h.handoverDate).toLocaleDateString('en-GB')}
                      </td>
                      <td className="px-4 py-3">{h.handedOverBy}</td>
                      <td className="px-4 py-3 font-medium">{h.receivedBy}</td>
                      <td className="px-4 py-3 text-right font-bold text-[#009D85]">
                        ৳{h.cashAmount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-600">
                        ৳{h.digitalAmount.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500">{h.note || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

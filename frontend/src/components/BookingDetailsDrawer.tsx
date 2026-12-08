import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  X,
  Phone,
  MapPin,
  Calendar,
  Users,
  Sun,
  Moon,
  Printer,
  CheckCircle2,
  XCircle,
  CreditCard,
  PlusCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import { Booking, BookingStatus, PaymentMethod } from '@types';
import { useAuth } from '@hooks/useAuth';
import { useLanguage } from '@contexts/LanguageContext';
import { InvoicePrint } from './InvoicePrint';

interface BookingDetailsDrawerProps {
  booking: Booking | null;
  onClose: () => void;
  onBookingUpdated: (updated: Booking) => void;
}

export function BookingDetailsDrawer({
  booking,
  onClose,
  onBookingUpdated,
}: BookingDetailsDrawerProps) {
  const { organization } = useAuth();
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const [showPrintModal, setShowPrintModal] = useState(false);
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [transactionId, setTransactionId] = useState('');

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['calendarBookings'] });
    queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
    queryClient.invalidateQueries({ queryKey: ['availability'] });
    queryClient.invalidateQueries({ queryKey: ['bookings'] });
  };

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: BookingStatus }) =>
      api.patch<Booking>(`/bookings/${id}/status`, { status }),
    onSuccess: (updated) => {
      toast.success(`Booking status updated to ${updated.status}`);
      onBookingUpdated(updated);
      invalidateAll();
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to update status');
    },
  });

  const paymentMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      amount: number;
      paymentMethod: PaymentMethod;
      transactionId?: string;
    }) =>
      api.post<Booking>(`/bookings/${payload.id}/payments`, {
        amount: payload.amount,
        paymentMethod: payload.paymentMethod,
        transactionId: payload.transactionId || undefined,
      }),
    onSuccess: (updated) => {
      toast.success('Payment recorded successfully!');
      setAmount('');
      setTransactionId('');
      onBookingUpdated(updated);
      invalidateAll();
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to record payment');
    },
  });

  if (!booking) return null;

  // Dynamically compute paidAmount & dueAmount from payments on the frontend
  const totalAmount = Number(booking.totalAmount || 0);
  const discount = Number(booking.discount || 0);
  const netAmount = Math.max(0, totalAmount - discount);
  const paidAmount = (booking.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const dueAmount = Math.max(0, netAmount - paidAmount);

  const eventDateFormatted = new Date(booking.eventDate).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  const statusBadgeClass =
    booking.status === 'CONFIRMED'
      ? 'bg-red-100 text-red-800 border-red-200'
      : booking.status === 'HOLD'
      ? 'bg-amber-100 text-amber-800 border-amber-200'
      : 'bg-slate-100 text-slate-700 border-slate-200';

  const handleAddPayment = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!numericAmount || numericAmount <= 0) {
      toast.error('Please enter a valid payment amount');
      return;
    }
    paymentMutation.mutate({
      id: booking.id,
      amount: numericAmount,
      paymentMethod,
      transactionId,
    });
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
        <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#122B4C] text-white">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold">{t('bookingDetails')}</h2>
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusBadgeClass}`}>
                  {booking.status}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                {t('bookingId')}: #{booking.id.slice(-8).toUpperCase()}
              </p>
            </div>
            <button
              onClick={onClose}
              className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* Event & Hall Card */}
            <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-indigo-950">
                  {booking.hall?.name || 'Convention Hall'}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white border border-indigo-200 text-xs font-semibold text-indigo-700">
                  {booking.shift === 'DAY' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {booking.shift === 'DAY' ? t('dayShift') : t('nightShift')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                  {eventDateFormatted}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-indigo-600" />
                  {booking.guestCount} {t('guests')} ({booking.eventType})
                </span>
              </div>
            </div>

            {/* Customer Details */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('customerDetails')}
              </h3>
              <div className="p-4 rounded-xl border border-slate-200 space-y-1.5 text-sm">
                <p className="font-bold text-slate-900 text-base">{booking.customerName}</p>
                <p className="flex items-center gap-2 text-slate-600">
                  <Phone className="w-4 h-4 text-slate-400" />
                  {booking.customerPhone}
                </p>
                {booking.customerAddress && (
                  <p className="flex items-center gap-2 text-slate-600">
                    <MapPin className="w-4 h-4 text-slate-400" />
                    {booking.customerAddress}
                  </p>
                )}
                {booking.notes && (
                  <p className="mt-2 pt-2 border-t border-slate-100 text-xs text-slate-600 italic">
                    {booking.notes}
                  </p>
                )}
              </div>
            </div>

            {/* Financial Summary */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('paymentBreakdown')}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowPrintModal(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#122B4C] hover:bg-[#0d2038] text-white text-xs font-semibold transition"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {t('printReceipt')}
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">{t('totalAmount')}</p>
                  <p className="text-sm font-bold text-slate-900">৳{totalAmount.toLocaleString()}</p>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">{t('discount')}</p>
                  <p className="text-sm font-bold text-slate-700">৳{discount.toLocaleString()}</p>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] text-emerald-700">{t('paidAmount')}</p>
                  <p className="text-sm font-bold text-emerald-800">৳{paidAmount.toLocaleString()}</p>
                </div>
                <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                  <p className="text-[11px] text-red-700">{t('dueAmount')}</p>
                  <p className="text-sm font-bold text-red-800">৳{dueAmount.toLocaleString()}</p>
                </div>
              </div>
            </div>

            {/* Record Installment / Due Payment */}
            {booking.status !== 'CANCELLED' && dueAmount > 0 && (
              <form
                onSubmit={handleAddPayment}
                className="p-4 rounded-xl border border-indigo-200 bg-indigo-50/30 space-y-3"
              >
                <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-900 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4" />
                  {t('addPayment')}
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="number"
                    min={1}
                    max={dueAmount}
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder={`${t('amount')} (Max ৳${dueAmount})`}
                    required
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                  <select
                    value={paymentMethod}
                    onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="CASH">CASH</option>
                    <option value="BKASH">bKash</option>
                    <option value="BANK">BANK</option>
                  </select>
                  <input
                    type="text"
                    value={transactionId}
                    onChange={(e) => setTransactionId(e.target.value)}
                    placeholder={t('transactionId')}
                    className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={paymentMutation.isPending}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-[#009D85] hover:bg-[#00826e] disabled:opacity-60 text-white text-sm font-semibold transition"
                >
                  <PlusCircle className="w-4 h-4" />
                  {paymentMutation.isPending ? 'Recording...' : t('addPayment')}
                </button>
              </form>
            )}

            {/* Payment History */}
            <div className="space-y-2">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {t('paymentHistory')}
              </h3>
              {booking.payments && booking.payments.length > 0 ? (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                  {booking.payments.map((p) => (
                    <div key={p.id} className="p-3 bg-white flex items-center justify-between text-sm">
                      <div>
                        <p className="font-semibold text-slate-900">
                          ৳{Number(p.amount).toLocaleString()}{' '}
                          <span className="ml-1.5 px-2 py-0.5 text-[11px] rounded bg-slate-100 text-slate-700 font-medium">
                            {p.paymentMethod}
                          </span>
                        </p>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {new Date(p.paymentDate).toLocaleDateString('en-GB')} • {t('receivedBy')}: {p.receivedBy}
                          {p.transactionId ? ` • Trx: ${p.transactionId}` : ''}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500 italic">{t('noPayments')}</p>
              )}
            </div>
          </div>

          {/* Footer Status Actions */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
            {booking.status === 'HOLD' && (
              <button
                type="button"
                disabled={statusMutation.isPending}
                onClick={() => statusMutation.mutate({ id: booking.id, status: 'CONFIRMED' })}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition"
              >
                <CheckCircle2 className="w-4 h-4" />
                {t('confirmBooking')}
              </button>
            )}
            {booking.status !== 'CANCELLED' && (
              <button
                type="button"
                disabled={statusMutation.isPending}
                onClick={() => statusMutation.mutate({ id: booking.id, status: 'CANCELLED' })}
                className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold transition"
              >
                <XCircle className="w-4 h-4" />
                {t('cancelBooking')}
              </button>
            )}
          </div>
        </div>
      </div>

      {showPrintModal && (
        <InvoicePrint
          booking={{ ...booking, paidAmount, dueAmount, netAmount }}
          organization={organization}
          onClose={() => setShowPrintModal(false)}
        />
      )}
    </>
  );
}

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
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
  Receipt,
  Trash2,
  CalendarClock,
  SlidersHorizontal,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import {
  AdjustmentType,
  Booking,
  BookingStatus,
  ExpenseCategory,
  Hall,
  PaymentMethod,
  Shift,
} from '@types';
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
  const { user, organization } = useAuth();
  const isOwner = user?.role === 'OWNER';
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<'payments' | 'expenses' | 'adjustments'>('payments');
  const [showPrintModal, setShowPrintModal] = useState(false);

  // Reschedule & Cancel modal states
  const [showRescheduleModal, setShowRescheduleModal] = useState(false);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleShift, setRescheduleShift] = useState<Shift>('DAY');
  const [rescheduleHallId, setRescheduleHallId] = useState('');
  const [rescheduleFee, setRescheduleFee] = useState('0');
  const [rescheduleNote, setRescheduleNote] = useState('');

  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancellationReason, setCancellationReason] = useState('');
  const [forfeitedAmount, setForfeitedAmount] = useState('0');
  const [refundAmount, setRefundAmount] = useState('0');

  // Payment form state
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [transactionId, setTransactionId] = useState('');

  // Expense form state
  const [expenseCategory, setExpenseCategory] = useState<ExpenseCategory>('CATERING');
  const [expenseAmount, setExpenseAmount] = useState('');
  const [expenseNote, setExpenseNote] = useState('');

  // Adjustment form state
  const [adjType, setAdjType] = useState<AdjustmentType>('EXTRA_CHARGE');
  const [adjAmount, setAdjAmount] = useState('');
  const [adjNote, setAdjNote] = useState('');

  const { data: halls = [] } = useQuery({
    queryKey: ['halls'],
    queryFn: () => api.get<Hall[]>('/halls'),
    enabled: showRescheduleModal,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['calendarBookings'] });
    queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
    queryClient.invalidateQueries({ queryKey: ['availability'] });
    queryClient.invalidateQueries({ queryKey: ['bookings'] });
    queryClient.invalidateQueries({ queryKey: ['eventPnLReport'] });
    queryClient.invalidateQueries({ queryKey: ['auditLogs'] });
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

  const addExpenseMutation = useMutation({
    mutationFn: (payload: {
      bookingId: string;
      category: ExpenseCategory;
      amount: number;
      note?: string;
    }) =>
      api.post<Booking>(`/bookings/${payload.bookingId}/expenses`, {
        category: payload.category,
        amount: payload.amount,
        note: payload.note || undefined,
      }),
    onSuccess: (updated) => {
      toast.success('Expense added');
      setExpenseAmount('');
      setExpenseNote('');
      onBookingUpdated(updated);
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to add expense'),
  });

  const deleteExpenseMutation = useMutation({
    mutationFn: ({ bookingId, expenseId }: { bookingId: string; expenseId: string }) =>
      api.delete<Booking>(`/bookings/${bookingId}/expenses/${expenseId}`),
    onSuccess: (updated) => {
      toast.success('Expense removed');
      onBookingUpdated(updated);
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to delete expense'),
  });

  const rescheduleMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      eventDate: string;
      shift: Shift;
      hallId?: string;
      rescheduleFee: number;
      note?: string;
    }) =>
      api.post<Booking>(`/bookings/${payload.id}/reschedule`, {
        eventDate: payload.eventDate,
        shift: payload.shift,
        hallId: payload.hallId || undefined,
        rescheduleFee: payload.rescheduleFee,
        note: payload.note || undefined,
      }),
    onSuccess: (updated) => {
      toast.success('Booking rescheduled successfully!');
      setShowRescheduleModal(false);
      onBookingUpdated(updated);
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to reschedule booking'),
  });

  const cancelMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      cancellationReason: string;
      forfeitedAmount: number;
      refundAmount: number;
    }) =>
      api.post<Booking>(`/bookings/${payload.id}/cancel`, {
        cancellationReason: payload.cancellationReason,
        forfeitedAmount: payload.forfeitedAmount,
        refundAmount: payload.refundAmount,
      }),
    onSuccess: (updated) => {
      toast.success('Booking cancelled with settlement recorded');
      setShowCancelModal(false);
      onBookingUpdated(updated);
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to cancel booking'),
  });

  const adjustmentMutation = useMutation({
    mutationFn: (payload: {
      id: string;
      type: AdjustmentType;
      amount: number;
      note?: string;
    }) =>
      api.post<Booking>(`/bookings/${payload.id}/adjustments`, {
        type: payload.type,
        amount: payload.amount,
        note: payload.note || undefined,
      }),
    onSuccess: (updated) => {
      toast.success('Adjustment recorded');
      setAdjAmount('');
      setAdjNote('');
      onBookingUpdated(updated);
      invalidateAll();
    },
    onError: (err: any) => toast.error(err?.message || 'Failed to record adjustment'),
  });

  if (!booking) return null;

  const totalAmount = Number(booking.totalAmount || 0);
  const discount = Number(booking.discount || 0);
  const netAmount = Math.max(0, totalAmount - discount);
  const paidAmount = (booking.payments || []).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const dueAmount = Math.max(0, netAmount - paidAmount);
  const totalExpenses = (booking.expenses || []).reduce((sum, e) => sum + Number(e.amount || 0), 0);
  const netProfit = netAmount - totalExpenses;

  const adjustments = booking.adjustments || [];
  const refundedAmount = adjustments
    .filter((a) => a.type === 'REFUND')
    .reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const forfeitedAmountTotal = adjustments
    .filter((a) => a.type === 'FORFEITURE')
    .reduce((sum, a) => sum + Number(a.amount || 0), 0);
  const refundableBalance =
    booking.status === 'CANCELLED'
      ? Math.max(0, paidAmount - forfeitedAmountTotal - refundedAmount)
      : 0;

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

  const openReschedule = () => {
    setRescheduleDate(String(booking.eventDate).slice(0, 10));
    setRescheduleShift(booking.shift);
    setRescheduleHallId(booking.hallId);
    setRescheduleFee('0');
    setRescheduleNote('');
    setShowRescheduleModal(true);
  };

  const openCancelModal = () => {
    setCancellationReason('');
    setForfeitedAmount('0');
    setRefundAmount(String(paidAmount));
    setShowCancelModal(true);
  };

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

  const handleAddExpense = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(expenseAmount);
    if (!numericAmount || numericAmount <= 0) {
      toast.error('Please enter a valid expense amount');
      return;
    }
    addExpenseMutation.mutate({
      bookingId: booking.id,
      category: expenseCategory,
      amount: numericAmount,
      note: expenseNote,
    });
  };

  const handleAddAdjustment = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(adjAmount);
    if (!numericAmount || numericAmount <= 0) {
      toast.error('Please enter a valid adjustment amount');
      return;
    }
    adjustmentMutation.mutate({
      id: booking.id,
      type: adjType,
      amount: numericAmount,
      note: adjNote,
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
          <div className="flex-1 overflow-y-auto p-6 space-y-5">
            {/* Event & Hall Card */}
            <div className="p-4 rounded-xl bg-indigo-50/60 border border-indigo-100 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-[#122B4C]">
                  {booking.hall?.name || 'Convention Hall'}
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-white border border-indigo-200 text-xs font-semibold text-indigo-700">
                  {booking.shift === 'DAY' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  {booking.shift === 'DAY' ? t('dayShift') : t('nightShift')}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-[#009D85]" />
                  {eventDateFormatted}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5 text-[#009D85]" />
                  {booking.guestCount} {t('guests')} ({booking.eventType})
                </span>
              </div>
              {booking.eventPackage && (
                <p className="text-xs font-semibold text-[#009D85]">
                  Package: {booking.eventPackage.name} (৳{booking.pricePerPlate}/plate)
                </p>
              )}
              {booking.cancellationReason && (
                <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded">
                  Cancelled: {booking.cancellationReason}
                </p>
              )}
            </div>

            {/* Customer Details */}
            <div className="p-4 rounded-xl border border-slate-200 space-y-1.5 text-sm">
              <p className="font-bold text-[#122B4C] text-base">{booking.customerName}</p>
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

            {/* Financial Summary */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {t('paymentBreakdown')}
                </h3>
                <div className="flex items-center gap-2">
                  {booking.status !== 'CANCELLED' && (
                    <button
                      type="button"
                      onClick={openReschedule}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[#122B4C] text-xs font-semibold transition"
                    >
                      <CalendarClock className="w-3.5 h-3.5 text-[#009D85]" />
                      Reschedule
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowPrintModal(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#122B4C] hover:bg-[#0d2038] text-white text-xs font-semibold transition"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {t('printReceipt')}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <p className="text-[11px] text-slate-500">{t('netAmount')}</p>
                  <p className="text-sm font-bold text-[#122B4C]">৳{netAmount.toLocaleString()}</p>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200">
                  <p className="text-[11px] text-emerald-700">{t('paidAmount')}</p>
                  <p className="text-sm font-bold text-emerald-800">৳{paidAmount.toLocaleString()}</p>
                </div>
                {booking.status === 'CANCELLED' ? (
                  <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                    <p className="text-[11px] text-amber-800">Refundable Bal.</p>
                    <p className="text-sm font-bold text-amber-900">
                      ৳{refundableBalance.toLocaleString()}
                    </p>
                  </div>
                ) : (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200">
                    <p className="text-[11px] text-red-700">{t('dueAmount')}</p>
                    <p className="text-sm font-bold text-red-800">৳{dueAmount.toLocaleString()}</p>
                  </div>
                )}
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
                  <p className="text-[11px] text-amber-800">Net Profit</p>
                  <p className={`text-sm font-bold ${netProfit >= 0 ? 'text-[#009D85]' : 'text-red-700'}`}>
                    ৳{netProfit.toLocaleString()}
                  </p>
                </div>
              </div>
            </div>

            {/* Tabs: Payments | Expenses | Adjustments */}
            <div className="flex border-b border-slate-200">
              <button
                type="button"
                onClick={() => setActiveTab('payments')}
                className={`flex-1 py-2 text-[11px] font-bold uppercase tracking-wider border-b-2 transition ${
                  activeTab === 'payments'
                    ? 'border-[#009D85] text-[#009D85]'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Payments ({booking.payments?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('expenses')}
                className={`flex-1 py-2 text-[11px] font-bold uppercase tracking-wider border-b-2 transition ${
                  activeTab === 'expenses'
                    ? 'border-[#009D85] text-[#009D85]'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Expenses ({booking.expenses?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('adjustments')}
                className={`flex-1 py-2 text-[11px] font-bold uppercase tracking-wider border-b-2 transition ${
                  activeTab === 'adjustments'
                    ? 'border-[#009D85] text-[#009D85]'
                    : 'border-transparent text-slate-500 hover:text-slate-700'
                }`}
              >
                Adjustments ({adjustments.length})
              </button>
            </div>

            {activeTab === 'payments' && (
              <div className="space-y-4">
                {booking.status !== 'CANCELLED' && dueAmount > 0 && (
                  <form
                    onSubmit={handleAddPayment}
                    className="p-4 rounded-xl border border-teal-200 bg-teal-50/30 space-y-3"
                  >
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#122B4C] flex items-center gap-1.5">
                      <CreditCard className="w-4 h-4 text-[#009D85]" />
                      {t('addPayment')}
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="number"
                        min={1}
                        max={dueAmount}
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        placeholder={`Max ৳${dueAmount}`}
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
            )}

            {activeTab === 'expenses' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddExpense}
                  className="p-4 rounded-xl border border-amber-200 bg-amber-50/30 space-y-3"
                >
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#122B4C] flex items-center gap-1.5">
                    <Receipt className="w-4 h-4 text-[#F3A712]" />
                    Record Event Expense
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={expenseCategory}
                      onChange={(e) => setExpenseCategory(e.target.value as ExpenseCategory)}
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      <option value="CATERING">CATERING</option>
                      <option value="DECOR">DECOR</option>
                      <option value="STAFF">STAFF</option>
                      <option value="UTILITY">UTILITY</option>
                      <option value="OTHER">OTHER</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      required
                      value={expenseAmount}
                      onChange={(e) => setExpenseAmount(e.target.value)}
                      placeholder="Amount (৳)"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                    <input
                      type="text"
                      value={expenseNote}
                      onChange={(e) => setExpenseNote(e.target.value)}
                      placeholder="Note (e.g. Bawarchi)"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={addExpenseMutation.isPending}
                    className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-[#122B4C] hover:bg-[#0d2038] text-white text-sm font-semibold transition"
                  >
                    <PlusCircle className="w-4 h-4 text-[#F3A712]" />
                    {addExpenseMutation.isPending ? 'Saving...' : 'Add Expense'}
                  </button>
                </form>

                <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-100 text-xs font-semibold text-slate-700">
                  <span>Total Expenses: ৳{totalExpenses.toLocaleString()}</span>
                  <span className={netProfit >= 0 ? 'text-[#009D85]' : 'text-red-600'}>
                    Net Profit: ৳{netProfit.toLocaleString()}
                  </span>
                </div>

                {booking.expenses && booking.expenses.length > 0 ? (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {booking.expenses.map((exp) => (
                      <div key={exp.id} className="p-3 bg-white flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-[#122B4C]">
                            ৳{Number(exp.amount).toLocaleString()}{' '}
                            <span className="ml-1.5 px-2 py-0.5 text-[10px] rounded bg-amber-100 text-amber-800 font-bold">
                              {exp.category}
                            </span>
                          </p>
                          {exp.note && <p className="text-xs text-slate-500 mt-0.5">{exp.note}</p>}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            deleteExpenseMutation.mutate({
                              bookingId: booking.id,
                              expenseId: exp.id,
                            })
                          }
                          className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic">No expenses recorded for this event.</p>
                )}
              </div>
            )}

            {activeTab === 'adjustments' && (
              <div className="space-y-4">
                <form
                  onSubmit={handleAddAdjustment}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3"
                >
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#122B4C] flex items-center gap-1.5">
                    <SlidersHorizontal className="w-4 h-4 text-[#009D85]" />
                    Post-Event Settlement / Extra Charge
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <select
                      value={adjType}
                      onChange={(e) => setAdjType(e.target.value as AdjustmentType)}
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    >
                      <option value="EXTRA_CHARGE">EXTRA_CHARGE (+Total)</option>
                      <option value="DISCOUNT_ADJ">DISCOUNT_ADJ (+Discount)</option>
                      <option value="REFUND">REFUND</option>
                      <option value="FORFEITURE">FORFEITURE</option>
                      <option value="RESCHEDULE_FEE">RESCHEDULE_FEE (+Total)</option>
                    </select>
                    <input
                      type="number"
                      min={1}
                      required
                      value={adjAmount}
                      onChange={(e) => setAdjAmount(e.target.value)}
                      placeholder="Amount (৳)"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                    <input
                      type="text"
                      value={adjNote}
                      onChange={(e) => setAdjNote(e.target.value)}
                      placeholder="Note (e.g. 20 extra plates)"
                      className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={adjustmentMutation.isPending}
                    className="w-full py-2 px-4 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold transition"
                  >
                    {adjustmentMutation.isPending ? 'Applying...' : 'Apply Adjustment'}
                  </button>
                </form>

                {adjustments.length > 0 ? (
                  <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden">
                    {adjustments.map((adj) => (
                      <div key={adj.id} className="p-3 bg-white flex items-center justify-between text-sm">
                        <div>
                          <p className="font-semibold text-[#122B4C]">
                            ৳{Number(adj.amount).toLocaleString()}{' '}
                            <span className="ml-1.5 px-2 py-0.5 text-[10px] rounded bg-indigo-100 text-indigo-800 font-bold">
                              {adj.type}
                            </span>
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {new Date(adj.createdAt).toLocaleDateString('en-GB')} • By: {adj.createdBy}
                            {adj.note ? ` • ${adj.note}` : ''}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500 italic">No adjustments recorded yet.</p>
                )}
              </div>
            )}
          </div>

          {/* Footer Status Actions */}
          <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
            {booking.status === 'HOLD' && !isOwner ? (
              <p className="text-xs text-amber-700 font-medium w-full text-center">
                Owner approval is required to confirm or reject HOLD bookings.
              </p>
            ) : (
              <>
                {booking.status === 'HOLD' && isOwner && (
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
                    onClick={openCancelModal}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg border border-red-300 bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold transition"
                  >
                    <XCircle className="w-4 h-4" />
                    Cancel & Refund
                  </button>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* Reschedule Modal */}
      {showRescheduleModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-[#122B4C] text-white">
              <h3 className="font-bold">Reschedule Booking</h3>
              <button onClick={() => setShowRescheduleModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                rescheduleMutation.mutate({
                  id: booking.id,
                  eventDate: rescheduleDate,
                  shift: rescheduleShift,
                  hallId: rescheduleHallId,
                  rescheduleFee: Number(rescheduleFee) || 0,
                  note: rescheduleNote,
                });
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Hall</label>
                <select
                  value={rescheduleHallId}
                  onChange={(e) => setRescheduleHallId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  {halls.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">New Date *</label>
                  <input
                    type="date"
                    required
                    value={rescheduleDate}
                    onChange={(e) => setRescheduleDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">New Shift *</label>
                  <select
                    value={rescheduleShift}
                    onChange={(e) => setRescheduleShift(e.target.value as Shift)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  >
                    <option value="DAY">Day Shift</option>
                    <option value="NIGHT">Night Shift</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reschedule Fee (৳)
                </label>
                <input
                  type="number"
                  min={0}
                  value={rescheduleFee}
                  onChange={(e) => setRescheduleFee(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Note</label>
                <input
                  type="text"
                  value={rescheduleNote}
                  onChange={(e) => setRescheduleNote(e.target.value)}
                  placeholder="Reason for rescheduling..."
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRescheduleModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={rescheduleMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-[#009D85] text-white text-sm font-semibold"
                >
                  {rescheduleMutation.isPending ? 'Rescheduling...' : 'Confirm Reschedule'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Cancel & Refund Modal */}
      {showCancelModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 bg-red-700 text-white">
              <h3 className="font-bold">Cancel Booking & Settlement</h3>
              <button onClick={() => setShowCancelModal(false)}>
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                cancelMutation.mutate({
                  id: booking.id,
                  cancellationReason,
                  forfeitedAmount: Number(forfeitedAmount) || 0,
                  refundAmount: Number(refundAmount) || 0,
                });
              }}
              className="p-6 space-y-4"
            >
              <p className="text-xs text-slate-600">
                Total Paid so far: <span className="font-bold text-[#122B4C]">৳{paidAmount.toLocaleString()}</span>
              </p>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Cancellation Reason *
                </label>
                <input
                  type="text"
                  required
                  value={cancellationReason}
                  onChange={(e) => setCancellationReason(e.target.value)}
                  placeholder="e.g., Customer postponed event"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Forfeited Amount (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={paidAmount}
                    value={forfeitedAmount}
                    onChange={(e) => setForfeitedAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Refund Amount (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={paidAmount}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={cancelMutation.isPending}
                  className="px-4 py-2 rounded-lg bg-red-600 text-white text-sm font-semibold"
                >
                  {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancellation'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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

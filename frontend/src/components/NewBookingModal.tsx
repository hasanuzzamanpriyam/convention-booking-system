import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { X, Calendar, Sun, Moon, Utensils } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '@services/api';
import { Booking, EventPackage, Hall, PaymentMethod, Shift } from '@types';
import { useLanguage } from '@contexts/LanguageContext';

interface NewBookingModalProps {
  isOpen: boolean;
  onClose: () => void;
  halls: Hall[];
  initialDate?: string;
  initialShift?: Shift;
  initialHallId?: string;
}

export function NewBookingModal({
  isOpen,
  onClose,
  halls,
  initialDate,
  initialShift = 'DAY',
  initialHallId,
}: NewBookingModalProps) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  const { data: packages = [] } = useQuery({
    queryKey: ['packages'],
    queryFn: () => api.get<EventPackage[]>('/packages'),
    enabled: isOpen,
  });

  const [hallId, setHallId] = useState(initialHallId || halls[0]?.id || '');
  const [packageId, setPackageId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [eventType, setEventType] = useState('Wedding Reception');
  const [eventDate, setEventDate] = useState(initialDate || new Date().toISOString().slice(0, 10));
  const [shift, setShift] = useState<Shift>(initialShift);
  const [guestCount, setGuestCount] = useState<number>(300);
  const [hallFee, setHallFee] = useState<number>(0);
  const [pricePerPlate, setPricePerPlate] = useState<number>(0);
  const [otherCharges, setOtherCharges] = useState<number>(0);
  const [discount, setDiscount] = useState<number>(0);
  const [status, setStatus] = useState<'CONFIRMED' | 'HOLD'>('CONFIRMED');
  const [advanceAmount, setAdvanceAmount] = useState<number>(0);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [transactionId, setTransactionId] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (isOpen) {
      const targetHallId = initialHallId || halls[0]?.id || '';
      setHallId(targetHallId);
      setPackageId('');
      const selectedHall = halls.find((h) => h.id === targetHallId);
      setHallFee(selectedHall ? Number(selectedHall.basePrice) : 0);
      setPricePerPlate(0);
      setOtherCharges(0);
      setGuestCount(selectedHall ? Math.min(300, selectedHall.capacity) : 300);
      setEventDate(initialDate || new Date().toISOString().slice(0, 10));
      setShift(initialShift || 'DAY');
      setCustomerName('');
      setCustomerPhone('');
      setCustomerEmail('');
      setCustomerAddress('');
      setEventType('Wedding Reception');
      setDiscount(0);
      setStatus('CONFIRMED');
      setAdvanceAmount(0);
      setPaymentMethod('CASH');
      setTransactionId('');
      setNotes('');
    }
  }, [isOpen, initialDate, initialShift, initialHallId, halls]);

  const handleHallChange = (newHallId: string) => {
    setHallId(newHallId);
    const hall = halls.find((h) => h.id === newHallId);
    if (hall && !packageId) {
      setHallFee(Number(hall.basePrice));
    }
  };

  const handlePackageChange = (newPkgId: string) => {
    setPackageId(newPkgId);
    if (!newPkgId) {
      const hall = halls.find((h) => h.id === hallId);
      setHallFee(hall ? Number(hall.basePrice) : 0);
      setPricePerPlate(0);
      return;
    }
    const pkg = packages.find((p) => p.id === newPkgId);
    if (pkg) {
      setHallFee(Number(pkg.baseHallFee));
      setPricePerPlate(Number(pkg.pricePerPlate));
    }
  };

  const createMutation = useMutation({
    mutationFn: (payload: Record<string, unknown>) => api.post<Booking>('/bookings', payload),
    onSuccess: () => {
      toast.success('Booking created successfully!');
      queryClient.invalidateQueries({ queryKey: ['calendarBookings'] });
      queryClient.invalidateQueries({ queryKey: ['dashboardSummary'] });
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      queryClient.invalidateQueries({ queryKey: ['bookings'] });
      onClose();
    },
    onError: (err: any) => {
      toast.error(err?.message || 'Failed to create booking');
    },
  });

  if (!isOpen) return null;

  const cateringTotal = Number(guestCount || 0) * Number(pricePerPlate || 0);
  const grossTotal = Number(hallFee || 0) + cateringTotal + Number(otherCharges || 0);
  const netPayable = Math.max(0, grossTotal - Number(discount || 0));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hallId) {
      toast.error('Please select a hall');
      return;
    }
    createMutation.mutate({
      hallId,
      packageId: packageId || undefined,
      customerName,
      customerPhone,
      customerEmail: customerEmail || undefined,
      customerAddress,
      eventType,
      eventDate,
      shift,
      guestCount: Number(guestCount) || 0,
      hallFee: Number(hallFee) || 0,
      pricePerPlate: Number(pricePerPlate) || 0,
      otherCharges: Number(otherCharges) || 0,
      totalAmount: grossTotal,
      discount: Number(discount) || 0,
      status,
      advanceAmount: Number(advanceAmount) || 0,
      paymentMethod,
      transactionId: transactionId || undefined,
      notes: notes || undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-[#122B4C] text-white">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#F3A712]" />
            <h2 className="text-lg font-bold">{t('createNewBooking')}</h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 max-h-[82vh] overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('hall')} *</label>
              <select
                value={hallId}
                onChange={(e) => handleHallChange(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
              >
                <option value="">{t('selectHall')}</option>
                {halls.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name} (৳{Number(h.basePrice).toLocaleString()})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('eventDate')} *</label>
              <input
                type="date"
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#009D85]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('shift')} *</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setShift('DAY')}
                  className={`flex items-center justify-center gap-1 py-2 rounded-lg border text-xs font-semibold transition ${
                    shift === 'DAY'
                      ? 'bg-amber-50 border-amber-400 text-amber-800'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Sun className="w-3.5 h-3.5" />
                  {t('dayShift')}
                </button>
                <button
                  type="button"
                  onClick={() => setShift('NIGHT')}
                  className={`flex items-center justify-center gap-1 py-2 rounded-lg border text-xs font-semibold transition ${
                    shift === 'NIGHT'
                      ? 'bg-indigo-50 border-indigo-400 text-indigo-800'
                      : 'border-slate-300 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <Moon className="w-3.5 h-3.5" />
                  {t('nightShift')}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('customerName')} *</label>
              <input
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                required
                placeholder="e.g., Mahmudul Hasan"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('customerPhone')} *</label>
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                required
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
                placeholder="Optional"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('customerAddress')}</label>
              <input
                type="text"
                value={customerAddress}
                onChange={(e) => setCustomerAddress(e.target.value)}
                placeholder="Dhaka, Bangladesh"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">{t('eventType')} *</label>
              <input
                type="text"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
                required
                placeholder="Wedding, Holud, AGM"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          {/* Package & Catering Calculator (Step 11) */}
          <div className="p-4 rounded-xl bg-teal-50/40 border border-teal-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#122B4C] flex items-center gap-1.5">
                <Utensils className="w-4 h-4 text-[#009D85]" />
                Package & Catering Calculator
              </span>
              <span className="text-xs font-semibold text-[#009D85]">
                Catering: {guestCount} × ৳{pricePerPlate} = ৳{cateringTotal.toLocaleString()}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Event Package (Optional)
                </label>
                <select
                  value={packageId}
                  onChange={(e) => handlePackageChange(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="">Custom / Hall Only</option>
                  {packages
                    .filter((p) => p.isActive)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} (৳{p.pricePerPlate}/plate + ৳{p.baseHallFee})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('guestCount')}</label>
                <input
                  type="number"
                  min={0}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Hall Fee (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={hallFee}
                  onChange={(e) => setHallFee(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Price/Plate (৳)</label>
                <input
                  type="number"
                  min={0}
                  value={pricePerPlate}
                  onChange={(e) => setPricePerPlate(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Other Charges</label>
                <input
                  type="number"
                  min={0}
                  value={otherCharges}
                  onChange={(e) => setOtherCharges(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('discount')}</label>
                <input
                  type="number"
                  min={0}
                  value={discount}
                  onChange={(e) => setDiscount(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="font-semibold text-slate-700">
                {t('netAmount')} (Gross ৳{grossTotal.toLocaleString()} - Discount ৳{Number(discount || 0).toLocaleString()}):
              </span>
              <span className="font-bold text-[#122B4C] text-base">৳{netPayable.toLocaleString()}</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('status')}</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'CONFIRMED' | 'HOLD')}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="CONFIRMED">{t('confirmed')}</option>
                  <option value="HOLD">{t('hold')}</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('advancePayment')}</label>
                <input
                  type="number"
                  min={0}
                  value={advanceAmount}
                  onChange={(e) => setAdvanceAmount(Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('paymentMethod')}</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="CASH">CASH</option>
                  <option value="BKASH">bKash</option>
                  <option value="BANK">BANK</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">{t('transactionId')}</label>
                <input
                  type="text"
                  value={transactionId}
                  onChange={(e) => setTransactionId(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">{t('notes')}</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Special decoration, catering, or stage requests..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              {t('cancel')}
            </button>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="px-5 py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] disabled:opacity-60 text-white text-sm font-semibold transition"
            >
              {createMutation.isPending ? 'Saving...' : t('saveBooking')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

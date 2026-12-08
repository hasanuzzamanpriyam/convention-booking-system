import { useRef } from 'react';
import { useReactToPrint } from 'react-to-print';
import { Printer, X, Building2 } from 'lucide-react';
import { Booking, Organization } from '@types';
import { useLanguage } from '@contexts/LanguageContext';
import { HallSyncLogo } from './HallSyncLogo';

interface InvoicePrintProps {
  booking: Booking;
  organization: Organization | null;
  onClose: () => void;
}

export function InvoicePrint({ booking, organization, onClose }: InvoicePrintProps) {
  const { t } = useLanguage();
  const printRef = useRef<HTMLDivElement>(null);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `Money-Receipt-${booking.id.slice(-6).toUpperCase()}`,
  });

  const org = booking.organization || organization;
  const eventDateFormatted = new Date(booking.eventDate).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-3xl overflow-hidden my-8">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 print:hidden">
          <h3 className="text-base font-bold text-slate-900">{t('printReceipt')}</h3>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handlePrint()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#009D85] hover:bg-[#00826e] text-white text-sm font-semibold transition"
            >
              <Printer className="w-4 h-4" />
              {t('printReceipt')}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-800 rounded-lg hover:bg-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable A4/A5 Sheet */}
        <div className="p-6 bg-slate-100 overflow-y-auto max-h-[80vh]">
          <div
            ref={printRef}
            className="bg-white mx-auto p-8 shadow-sm border border-slate-200 text-slate-900 max-w-[210mm]"
            style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
          >
            {/* Organization Header */}
            <div className="flex items-start justify-between border-b-2 border-[#122B4C] pb-4 mb-6">
              <div className="flex items-center gap-3">
                {org?.logo ? (
                  <img src={org.logo} alt={org.name} className="w-14 h-14 object-contain rounded" />
                ) : (
                  <div className="w-12 h-12 rounded-lg bg-[#122B4C] text-[#F3A712] flex items-center justify-center">
                    <Building2 className="w-7 h-7" />
                  </div>
                )}
                <div>
                  <h1 className="text-xl font-extrabold text-[#122B4C] uppercase tracking-tight">
                    {org?.name || 'Convention Center'}
                  </h1>
                  {org?.address && <p className="text-xs text-slate-600 mt-0.5">{org.address}</p>}
                  {org?.phone && <p className="text-xs text-slate-600">Phone: {org.phone}</p>}
                </div>
              </div>

              <div className="text-right">
                <span className="inline-block px-3 py-1 bg-[#122B4C] text-white text-xs font-bold tracking-wider uppercase rounded">
                  {t('moneyReceipt')}
                </span>
                <p className="text-xs text-slate-600 mt-2">
                  <span className="font-semibold">{t('bookingId')}:</span> #{booking.id.slice(-8).toUpperCase()}
                </p>
                <p className="text-xs text-slate-600">
                  <span className="font-semibold">{t('paymentDate')}:</span>{' '}
                  {new Date().toLocaleDateString('en-GB')}
                </p>
              </div>
            </div>

            {/* Customer & Event Info */}
            <div className="grid grid-cols-2 gap-6 mb-6 text-sm">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <h2 className="text-xs font-bold uppercase text-slate-500 mb-2">{t('customerDetails')}</h2>
                <p className="font-bold text-slate-900">{booking.customerName}</p>
                <p className="text-slate-700 text-xs mt-1">Phone: {booking.customerPhone}</p>
                {booking.customerAddress && (
                  <p className="text-slate-600 text-xs mt-0.5">{booking.customerAddress}</p>
                )}
              </div>

              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <h2 className="text-xs font-bold uppercase text-slate-500 mb-2">{t('eventDetails')}</h2>
                <p className="font-bold text-slate-900">{booking.hall?.name || 'Convention Hall'}</p>
                <p className="text-slate-700 text-xs mt-1">
                  {t('eventDate')}: <span className="font-semibold">{eventDateFormatted}</span> ({booking.shift === 'DAY' ? t('dayShift') : t('nightShift')})
                </p>
                <p className="text-slate-600 text-xs mt-0.5">
                  {t('eventType')}: {booking.eventType} • {booking.guestCount} {t('guests')}
                </p>
              </div>
            </div>

            {/* Payment Breakdown Table */}
            <div className="mb-6">
              <h2 className="text-xs font-bold uppercase text-slate-500 mb-2">{t('paymentBreakdown')}</h2>
              <table className="w-full border-collapse border border-slate-300 text-sm">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-4 py-2 text-left font-semibold">{t('description')}</th>
                    <th className="border border-slate-300 px-4 py-2 text-right font-semibold">{t('amount')} (BDT)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-4 py-2">{t('hallRentPackage')}</td>
                    <td className="border border-slate-300 px-4 py-2 text-right font-medium">
                      ৳{Number(booking.totalAmount).toLocaleString()}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-4 py-2 text-slate-600">{t('lessDiscount')}</td>
                    <td className="border border-slate-300 px-4 py-2 text-right text-slate-600">
                      - ৳{Number(booking.discount).toLocaleString()}
                    </td>
                  </tr>
                  <tr className="bg-slate-50 font-semibold">
                    <td className="border border-slate-300 px-4 py-2">{t('netAmount')}</td>
                    <td className="border border-slate-300 px-4 py-2 text-right">
                      ৳{Number(booking.netAmount).toLocaleString()}
                    </td>
                  </tr>
                  <tr className="text-emerald-700 font-semibold">
                    <td className="border border-slate-300 px-4 py-2">{t('totalPaid')}</td>
                    <td className="border border-slate-300 px-4 py-2 text-right">
                      ৳{Number(booking.paidAmount).toLocaleString()}
                    </td>
                  </tr>
                  <tr className="bg-amber-50 font-bold text-base">
                    <td className="border border-slate-300 px-4 py-2.5">{t('balanceDue')}</td>
                    <td className="border border-slate-300 px-4 py-2.5 text-right text-red-700">
                      ৳{Number(booking.dueAmount).toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Payment History List */}
            {booking.payments && booking.payments.length > 0 && (
              <div className="mb-8">
                <h2 className="text-xs font-bold uppercase text-slate-500 mb-2">{t('paymentHistory')}</h2>
                <table className="w-full border-collapse border border-slate-300 text-xs">
                  <thead>
                    <tr className="bg-slate-50">
                      <th className="border border-slate-300 px-3 py-1.5 text-left">{t('paymentDate')}</th>
                      <th className="border border-slate-300 px-3 py-1.5 text-left">{t('paymentMethod')}</th>
                      <th className="border border-slate-300 px-3 py-1.5 text-left">{t('transactionId')}</th>
                      <th className="border border-slate-300 px-3 py-1.5 text-left">{t('receivedBy')}</th>
                      <th className="border border-slate-300 px-3 py-1.5 text-right">{t('amount')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {booking.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="border border-slate-300 px-3 py-1.5">
                          {new Date(p.paymentDate).toLocaleDateString('en-GB')}
                        </td>
                        <td className="border border-slate-300 px-3 py-1.5 font-medium">{p.paymentMethod}</td>
                        <td className="border border-slate-300 px-3 py-1.5">{p.transactionId || '—'}</td>
                        <td className="border border-slate-300 px-3 py-1.5">{p.receivedBy}</td>
                        <td className="border border-slate-300 px-3 py-1.5 text-right font-semibold">
                          ৳{Number(p.amount).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Signature Lines */}
            <div className="grid grid-cols-2 gap-12 pt-10 mt-8">
              <div className="text-center">
                <div className="border-t border-slate-400 pt-2 text-xs font-semibold text-slate-700">
                  {t('customerSignature')}
                </div>
              </div>
              <div className="text-center">
                <div className="border-t border-slate-400 pt-2 text-xs font-semibold text-slate-700">
                  {t('authorizedSignature')}
                </div>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-xs text-slate-500">
              <span>{t('thankYouNote')}</span>
              <HallSyncLogo size="sm" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

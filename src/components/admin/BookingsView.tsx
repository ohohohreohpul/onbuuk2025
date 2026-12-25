import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Search } from 'lucide-react';
import { useTenant } from '../../lib/tenantContext';
import { useCurrency } from '../../lib/currencyContext';
import { BOOKING_STATE_TEXT, deriveBookingState, formatStartTime, type BookingState, type BookingStateText, type FeeResolution } from './bookings/bookingState';
import BookingMoreActions from './bookings/BookingMoreActions';
import BookingTaskModal from './bookings/BookingTaskModal';
import PaymentSummary from './bookings/PaymentSummary';
import BookingCard, { DOT_CLASSES, TONE_CLASSES } from './bookings/BookingCard';
import { setBookingStatus, type BookingStatus } from './bookings/bookingActions';
import { openAmountCents, type BookingPayment } from './bookings/paymentMethods';
import type { PaymentMethod } from './bookings/paymentMethods';
import { createUnpaidNoShowFees } from '../../lib/noShowFees';
import { ADMIN_INPUT, ADMIN_SECONDARY_BUTTON, ADMIN_SEGMENTED_CONTROL, ADMIN_SEGMENT_ACTIVE, ADMIN_SEGMENT_INACTIVE, ADMIN_STATUS_PILL, ADMIN_SURFACE } from './adminUi';
import RescheduleModal from './bookings/RescheduleModal';
import ChangeSpecialistModal from './bookings/ChangeSpecialistModal';
import { useSpecialistNames } from '../../hooks/useSpecialistNames';
import { therapistLabel } from '../../lib/therapistLabel';
import InvoiceModal from './bookings/InvoiceModal';
import { useAdminText } from '../../lib/adminLanguage';
import { fillText, type Translations } from '../../lib/bookingLanguage';

interface Booking {
  id: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string;
  booking_date: string;
  start_time: string;
  status: string;
  is_pair_booking: boolean;
  duration_id: string;
  specialist_id: string | null;
  partner_specialist_id: string | null;
  notes: string | null;
  no_show: boolean;
  no_show_marked_at: string | null;
  service: { name: string; no_show_fee: number };
  duration: { duration_minutes: number; price_cents: number };
  specialist: { name: string } | null;
  fees: { resolution_status: FeeResolution } | { resolution_status: FeeResolution }[] | null;
  payment_status: string | null;
  final_amount_cents: number | null;
  total_price_cents: number | null;
  payments: { method: PaymentMethod; amount_cents: number; voided_at: string | null; gift_card_id: string | null }[] | null;
}

/** What is still to pay: paid bookings owe nothing; otherwise the price after vouchers minus payments. */
function openCentsOf(booking: Booking): number {
  if (booking.payment_status === 'completed') return 0;
  const price = booking.final_amount_cents ?? booking.duration.price_cents;
  return openAmountCents(price, (booking.payments ?? []) as BookingPayment[]);
}

type ViewFilter = 'needs-action' | 'upcoming' | 'past' | 'cancelled' | 'all';

interface BookingsViewProps {
  onNavigate?: (view: string) => void;
}

const TEXT: Translations<{
  filterNeedsAction: string; filterUpcoming: string; filterPast: string; filterCancelled: string; filterAll: string;
  title: string; needsDecisionOne: string; needsDecisionMany: string; nothingNeedsDecision: string;
  filterLabel: string; searchPlaceholder: string;
  colCustomer: string; colAppointment: string; colPrice: string; colStatus: string; colNextStep: string;
  allCaughtUp: string; noBookings: string; couples: string; minutes: string; edit: string; notPaid: string; showing: string;
  updateFailed: string; cancelConfirm: string;
  deleteConfirm: string; noShowConfirm: string; noShowFeeNote: string; noShowFailed: string; noShowCharged: string;
}> = {
  en: {
    filterNeedsAction: 'Needs action', filterUpcoming: 'Upcoming', filterPast: 'Past',
    filterCancelled: 'Cancelled & no-shows', filterAll: 'All',
    title: 'Bookings',
    needsDecisionOne: '{count} booking needs a decision. Each row shows its next step; everything else is under ⋯.',
    needsDecisionMany: '{count} bookings need a decision. Each row shows its next step; everything else is under ⋯.',
    nothingNeedsDecision: 'Nothing needs a decision right now. Each row shows its next step when one is due.',
    filterLabel: 'Filter bookings', searchPlaceholder: 'Search by customer name or email...',
    colCustomer: 'Customer', colAppointment: 'Appointment', colPrice: 'Price', colStatus: 'Status', colNextStep: 'Next step',
    allCaughtUp: 'You’re all caught up — nothing needs a decision.', noBookings: 'No bookings found',
    couples: 'Couples', minutes: '{count} min', edit: 'Open', notPaid: 'Not paid yet', showing: 'Showing {shown} of {total} bookings',
    updateFailed: 'Could not update this booking. Please try again.',
    cancelConfirm: 'Cancel {name}’s booking on {date}?',
    deleteConfirm: 'Delete this booking permanently? It will disappear from reports and history. To keep a record, cancel it instead.',
    noShowConfirm: 'Mark {name} as a no-show?',
    noShowFeeNote: 'We’ll try to charge the {fee} fee to their saved card. If there isn’t one, the fee goes to No-Show Fees for you to resolve.',
    noShowFailed: 'Failed to mark as no-show: {message}',
    noShowCharged: 'No-show marked. Charged {amount} to the card on file.',
  },
  de: {
    filterNeedsAction: 'Handlungsbedarf', filterUpcoming: 'Anstehend', filterPast: 'Vergangen',
    filterCancelled: 'Storniert & No-Shows', filterAll: 'Alle',
    title: 'Buchungen',
    needsDecisionOne: '{count} Buchung wartet auf eine Entscheidung. Jede Zeile zeigt den nächsten Schritt; alles Weitere unter ⋯.',
    needsDecisionMany: '{count} Buchungen warten auf eine Entscheidung. Jede Zeile zeigt den nächsten Schritt; alles Weitere unter ⋯.',
    nothingNeedsDecision: 'Aktuell ist nichts zu entscheiden. Jede Zeile zeigt den nächsten Schritt, sobald einer fällig ist.',
    filterLabel: 'Buchungen filtern', searchPlaceholder: 'Nach Kundenname oder E-Mail suchen …',
    colCustomer: 'Kunde', colAppointment: 'Termin', colPrice: 'Preis', colStatus: 'Status', colNextStep: 'Nächster Schritt',
    allCaughtUp: 'Alles erledigt – nichts wartet auf eine Entscheidung.', noBookings: 'Keine Buchungen gefunden',
    couples: 'Paar', minutes: '{count} Min.', edit: 'Bearbeiten', notPaid: 'Noch nicht bezahlt', showing: '{shown} von {total} Buchungen',
    updateFailed: 'Die Buchung konnte nicht aktualisiert werden. Bitte erneut versuchen.',
    cancelConfirm: 'Buchung von {name} am {date} stornieren?',
    deleteConfirm: 'Buchung endgültig löschen? Sie verschwindet aus Berichten und Verlauf. Um sie zu behalten, stattdessen stornieren.',
    noShowConfirm: '{name} als No-Show markieren?',
    noShowFeeNote: 'Die Gebühr von {fee} wird von der hinterlegten Karte eingezogen. Ist keine hinterlegt, landet die Gebühr unter No-Show-Gebühren zur Klärung.',
    noShowFailed: 'Markieren als No-Show fehlgeschlagen: {message}',
    noShowCharged: 'Als No-Show markiert. {amount} wurden von der hinterlegten Karte eingezogen.',
  },
  th: {
    filterNeedsAction: 'ต้องดำเนินการ', filterUpcoming: 'กำลังจะมาถึง', filterPast: 'ที่ผ่านมา',
    filterCancelled: 'ยกเลิกและไม่มาตามนัด', filterAll: 'ทั้งหมด',
    title: 'การจอง',
    needsDecisionOne: 'มี {count} การจองที่รอการตัดสินใจ แต่ละแถวแสดงขั้นตอนถัดไป ส่วนอื่นๆ อยู่ใน ⋯',
    needsDecisionMany: 'มี {count} การจองที่รอการตัดสินใจ แต่ละแถวแสดงขั้นตอนถัดไป ส่วนอื่นๆ อยู่ใน ⋯',
    nothingNeedsDecision: 'ตอนนี้ยังไม่มีอะไรต้องตัดสินใจ แต่ละแถวจะแสดงขั้นตอนถัดไปเมื่อถึงเวลา',
    filterLabel: 'กรองการจอง', searchPlaceholder: 'ค้นหาตามชื่อหรืออีเมลลูกค้า...',
    colCustomer: 'ลูกค้า', colAppointment: 'นัดหมาย', colPrice: 'ราคา', colStatus: 'สถานะ', colNextStep: 'ขั้นตอนถัดไป',
    allCaughtUp: 'เรียบร้อยแล้ว ไม่มีอะไรรอการตัดสินใจ', noBookings: 'ไม่พบการจอง',
    couples: 'คู่', minutes: '{count} นาที', edit: 'แก้ไข', notPaid: 'ยังไม่ชำระ', showing: 'แสดง {shown} จาก {total} การจอง',
    updateFailed: 'อัปเดตการจองไม่สำเร็จ กรุณาลองอีกครั้ง',
    cancelConfirm: 'ยกเลิกการจองของ {name} วันที่ {date} ใช่หรือไม่?',
    deleteConfirm: 'ลบการจองนี้ถาวรหรือไม่? การจองจะหายไปจากรายงานและประวัติ หากต้องการเก็บบันทึกไว้ ให้ยกเลิกการจองแทน',
    noShowConfirm: 'ทำเครื่องหมาย {name} ว่าไม่มาตามนัดหรือไม่?',
    noShowFeeNote: 'ระบบจะพยายามเรียกเก็บค่าธรรมเนียม {fee} จากบัตรที่บันทึกไว้ หากไม่มีบัตร ค่าธรรมเนียมจะไปอยู่ที่ ค่าธรรมเนียมไม่มาตามนัด เพื่อให้คุณจัดการ',
    noShowFailed: 'ทำเครื่องหมายไม่มาตามนัดไม่สำเร็จ: {message}',
    noShowCharged: 'ทำเครื่องหมายไม่มาตามนัดแล้ว เรียกเก็บ {amount} จากบัตรที่บันทึกไว้',
  },
};

type BookingsText = (typeof TEXT)['en'];

const FILTERS: { id: ViewFilter; labelKey: keyof BookingsText }[] = [
  { id: 'needs-action', labelKey: 'filterNeedsAction' },
  { id: 'upcoming', labelKey: 'filterUpcoming' },
  { id: 'past', labelKey: 'filterPast' },
  { id: 'cancelled', labelKey: 'filterCancelled' },
  { id: 'all', labelKey: 'filterAll' },
];

const feeResolutionOf = (booking: Booking): FeeResolution | null => {
  const fee = Array.isArray(booking.fees) ? booking.fees[0] : booking.fees;
  return fee?.resolution_status ?? null;
};

const stateOf = (booking: Booking, text: BookingStateText = BOOKING_STATE_TEXT.en): BookingState =>
  deriveBookingState({
    status: booking.status,
    no_show: booking.no_show,
    booking_date: booking.booking_date,
    start_time: booking.start_time,
    hasNoShowFee: (booking.service?.no_show_fee || 0) > 0,
    feeResolution: feeResolutionOf(booking),
  }, new Date(), text);

const matchesFilter = (filter: ViewFilter, state: BookingState): boolean => {
  if (filter === 'all') return true;
  if (filter === 'needs-action') return state.needsAction;
  if (filter === 'upcoming') return state.stage === 'upcoming' || state.stage === 'needs-confirmation';
  if (filter === 'past') return state.stage === 'completed' || state.stage === 'awaiting-checkout';
  return state.stage === 'cancelled' || state.stage === 'no-show';
};

export default function BookingsView({ onNavigate }: BookingsViewProps) {
  const { formatPrice } = useCurrency();
  const { businessId } = useTenant();
  const { t, lang, locale } = useAdminText(TEXT);
  const stateText = BOOKING_STATE_TEXT[lang];
  const specialistNames = useSpecialistNames(businessId);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [filteredBookings, setFilteredBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [viewFilter, setViewFilter] = useState<ViewFilter>('needs-action');
  const [hasChosenFilter, setHasChosenFilter] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [movingBooking, setMovingBooking] = useState<Booking | null>(null);
  const [restaffingBooking, setRestaffingBooking] = useState<Booking | null>(null);
  const [invoicingBooking, setInvoicingBooking] = useState<Booking | null>(null);
  const [openBookingId, setOpenBookingId] = useState<string | null>(null);

  useEffect(() => {
    fetchBookings();
  }, [businessId]);

  useEffect(() => {
    filterBookings();
  }, [searchTerm, viewFilter, bookings]);

  const fetchBookings = async () => {
    if (!businessId) {
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from('bookings')
      .select(`
        *,
        service:services(name, no_show_fee),
        duration:service_durations(duration_minutes, price_cents),
        specialist:specialists(name),
        fees:no_show_fees(resolution_status),
        payments:booking_payments(method, amount_cents, voided_at, gift_card_id)
      `)
      .eq('business_id', businessId)
      .order('booking_date', { ascending: false });

    if (error) {
      console.error('Error fetching bookings:', error);
    } else {
      const rows = (data || []) as unknown as Booking[];
      setBookings(rows);
      if (!hasChosenFilter && !rows.some((booking) => stateOf(booking).needsAction)) {
        setViewFilter('all');
      }
    }
    setLoading(false);
  };

  const filterBookings = () => {
    let filtered = bookings;

    if (searchTerm) {
      filtered = filtered.filter(
        (b) =>
          b.customer_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          b.customer_email.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    filtered = filtered.filter((b) => matchesFilter(viewFilter, stateOf(b)));

    setFilteredBookings(filtered);
  };

  const updateBookingStatus = async (bookingId: string, newStatus: string) => {
    if (!businessId) return;

    const booking = bookings.find((b) => b.id === bookingId);
    if (!booking) return;

    setBusyId(bookingId);
    try {
      await setBookingStatus(bookingId, newStatus as BookingStatus);
      await fetchBookings();
    } catch (statusError) {
      console.error('Could not update booking status:', statusError);
      alert(t.updateFailed);
    }
    setBusyId(null);
  };

  const deleteBooking = async (bookingId: string) => {
    if (!confirm(t.deleteConfirm)) return;

    const { error } = await supabase
      .from('bookings')
      .delete()
      .eq('id', bookingId);

    if (!error) {
      setOpenBookingId(null);
      fetchBookings();
    }
  };

  const addFee = async (booking: Booking) => {
    if (!businessId) return;
    setBusyId(booking.id);
    const { error } = await createUnpaidNoShowFees(businessId, [{
      id: booking.id,
      customer_email: booking.customer_email,
      booking_date: booking.booking_date,
      start_time: booking.start_time,
      serviceName: booking.service.name,
      feeCents: booking.service.no_show_fee,
    }]);
    setBusyId(null);
    if (error) {
      alert(error);
      return;
    }
    onNavigate?.('fees');
  };

  const formatDate = (dateString: string) => {
    const date = new Date(`${dateString}T00:00:00`);
    return date.toLocaleDateString(locale, {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const detailOf = (booking: Booking) => (
    <>
      {booking.service.name} · {fillText(t.minutes, { count: booking.duration.duration_minutes })} · {therapistLabel(booking, specialistNames)}
      {booking.is_pair_booking && (
        <span className="ml-2 rounded-full bg-stone-900/[0.06] px-2 py-0.5 text-[11px] font-medium text-stone-700">{t.couples}</span>
      )}
    </>
  );

  const priceNoteOf = (booking: Booking) => (
    openCentsOf(booking) > 0 && booking.status !== 'cancelled' && !booking.no_show ? (
      <p className="mt-1 text-xs font-semibold text-amber-800">{t.notPaid}</p>
    ) : (
      <PaymentSummary booking={booking} onOpen={() => setOpenBookingId(booking.id)} />
    )
  );

  const openBooking = openBookingId ? bookings.find((b) => b.id === openBookingId) ?? null : null;
  const countFor = (filter: ViewFilter) => bookings.filter((b) => matchesFilter(filter, stateOf(b))).length;

  const chooseFilter = (filter: ViewFilter) => {
    setHasChosenFilter(true);
    setViewFilter(filter);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-8 h-8 border-2 border-stone-300 border-t-stone-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  const needsActionCount = countFor('needs-action');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1A1714] mb-1">{t.title}</h1>
        <p className="text-sm text-stone-500">
          {needsActionCount > 0
            ? fillText(needsActionCount === 1 ? t.needsDecisionOne : t.needsDecisionMany, { count: needsActionCount })
            : t.nothingNeedsDecision}
        </p>
      </div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className={`${ADMIN_SEGMENTED_CONTROL} overflow-x-auto`} role="tablist" aria-label={t.filterLabel}>
          {FILTERS.map((filter) => {
            const count = countFor(filter.id);
            const isActive = viewFilter === filter.id;
            return (
              <button
                key={filter.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => chooseFilter(filter.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors ${isActive ? ADMIN_SEGMENT_ACTIVE : ADMIN_SEGMENT_INACTIVE}`}
              >
                {t[filter.labelKey]}
                <span className={`rounded-full px-1.5 text-[11px] tabular-nums ${isActive ? 'bg-white/20' : filter.id === 'needs-action' && count > 0 ? 'bg-amber-100 text-amber-800' : 'bg-stone-900/[0.06]'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            placeholder={t.searchPlaceholder}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className={`${ADMIN_INPUT} pl-10`}
          />
        </div>
      </div>

      <div className={`${ADMIN_SURFACE} overflow-hidden`}>
        <div className="divide-y divide-stone-100 lg:hidden">
          {filteredBookings.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-stone-500">
              {viewFilter === 'needs-action' ? t.allCaughtUp : t.noBookings}
            </p>
          ) : (
            filteredBookings.map((booking) => {
              const state = stateOf(booking, stateText);
              return (
                <BookingCard
                  key={booking.id}
                  customerName={booking.customer_name}
                  when={`${formatDate(booking.booking_date)} · ${formatStartTime(booking.start_time)}`}
                  detail={detailOf(booking)}
                  price={formatPrice(booking.final_amount_cents ?? booking.duration.price_cents)}
                  priceNote={priceNoteOf(booking)}
                  state={state}
                  isClosed={state.stage === 'cancelled'}
                  editLabel={t.edit}
                  onOpen={() => setOpenBookingId(booking.id)}
                />
              );
            })
          )}
        </div>
        <div className="hidden overflow-x-auto lg:block">
          <table className="w-full">
            <thead className="border-b border-stone-200/70 bg-[#F9F7F4]/80">
              <tr>
                {[t.colCustomer, t.colAppointment, t.colPrice, t.colStatus].map((heading) => (
                  <th key={heading} className="px-5 py-3.5 text-left text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    {heading}
                  </th>
                ))}
                <th className="px-5 py-3.5 text-right text-[11px] font-semibold uppercase tracking-wider text-stone-500">{t.colNextStep}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filteredBookings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-12 text-center text-sm text-stone-500">
                    {viewFilter === 'needs-action' ? t.allCaughtUp : t.noBookings}
                  </td>
                </tr>
              ) : (
                filteredBookings.map((booking) => {
                  const state = stateOf(booking, stateText);
                  const isClosed = state.stage === 'cancelled';
                  return (
                    <tr key={booking.id} className={`transition-colors hover:bg-stone-50/70 ${state.needsAction ? 'bg-amber-50/25' : ''}`}>
                      <td className="px-5 py-4">
                        <div className={`text-sm font-semibold ${isClosed ? 'text-stone-500' : 'text-[#1A1714]'}`}>{booking.customer_name}</div>
                        <div className="mt-0.5 text-xs text-stone-500">{booking.customer_email}</div>
                        <div className="text-xs text-stone-400">{booking.customer_phone}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className={`text-sm font-medium ${isClosed ? 'text-stone-500 line-through decoration-stone-300' : 'text-[#1A1714]'}`}>
                          {formatDate(booking.booking_date)} · {formatStartTime(booking.start_time)}
                        </div>
                        <div className="mt-0.5 text-xs text-stone-500">{detailOf(booking)}</div>
                      </td>
                      <td className={`px-5 py-4 text-sm font-semibold tabular-nums ${isClosed ? 'text-stone-400' : 'text-[#1A1714]'}`}>
                        {formatPrice(booking.final_amount_cents ?? booking.duration.price_cents)}
                        {priceNoteOf(booking)}
                      </td>
                      <td className="px-5 py-4">
                        <span className={`${ADMIN_STATUS_PILL} ${TONE_CLASSES[state.tone]}`}>
                          <span className={`h-1.5 w-1.5 rounded-full ${DOT_CLASSES[state.tone]}`} />
                          {state.label}
                        </span>
                        <div className="mt-1 text-[11px] text-stone-400">{state.hint}</div>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex justify-end">
                          <button type="button" onClick={() => setOpenBookingId(booking.id)} className={ADMIN_SECONDARY_BUTTON}>{t.edit}</button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="text-xs text-stone-400">
        {fillText(t.showing, { shown: filteredBookings.length, total: bookings.length })}
      </div>
      {openBooking && (
        <BookingTaskModal
          bookingId={openBooking.id}
          onClose={() => setOpenBookingId(null)}
          onChanged={fetchBookings}
          moreActions={(
            <BookingMoreActions
              state={stateOf(openBooking, stateText)}
              isBusy={busyId === openBooking.id}
              onResolveFee={() => { setOpenBookingId(null); onNavigate?.('fees'); }}
              onAddFee={() => addFee(openBooking)}
              onRestore={() => updateBookingStatus(openBooking.id, 'confirmed')}
              onMove={() => { setOpenBookingId(null); setMovingBooking(openBooking); }}
              onChangeStaff={() => { setOpenBookingId(null); setRestaffingBooking(openBooking); }}
              onInvoice={() => { setOpenBookingId(null); setInvoicingBooking(openBooking); }}
              onDelete={() => deleteBooking(openBooking.id)}
            />
          )}
        />
      )}

      {invoicingBooking && (
        <InvoiceModal
          booking={{
            id: invoicingBooking.id,
            customer_name: invoicingBooking.customer_name,
            priceCents: invoicingBooking.total_price_cents ?? invoicingBooking.final_amount_cents ?? invoicingBooking.duration.price_cents,
          }}
          onClose={() => setInvoicingBooking(null)}
        />
      )}

      {restaffingBooking && (
        <ChangeSpecialistModal
          booking={restaffingBooking}
          onClose={() => setRestaffingBooking(null)}
          onChanged={() => {
            setRestaffingBooking(null);
            fetchBookings();
          }}
        />
      )}

      {movingBooking && (
        <RescheduleModal
          booking={movingBooking}
          onClose={() => setMovingBooking(null)}
          onMoved={() => {
            setMovingBooking(null);
            fetchBookings();
          }}
        />
      )}
    </div>
  );
}

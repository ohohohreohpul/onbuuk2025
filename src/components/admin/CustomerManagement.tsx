import { useState, useEffect } from 'react';
import { supabase } from '../../lib/supabase';
import { User, Calendar, DollarSign, FileText, X } from 'lucide-react';
import { useCurrency } from '../../lib/currencyContext';
import { EMPTY_CUSTOMER_STATS, fetchCustomerStats, type CustomerStats } from '../../lib/customerStats';
import { useAdminText } from '../../lib/adminLanguage';
import { fillText, Translations } from '../../lib/bookingLanguage';
import CustomerBlockSection from './customers/CustomerBlockSection';
import AlsoKnownAs from './customers/AlsoKnownAs';

interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  business_id: string;
  created_at: string;
  blocked_at: string | null;
  blocked_reason: string | null;
}

interface Booking {
  id: string;
  booking_date: string;
  start_time: string;
  status: string;
  no_show: boolean;
  service: { name: string };
  duration: { duration_minutes: number; price_cents: number };
}

interface NoShowFee {
  id: string;
  amount: number;
  reason: string;
  charged_at: string;
  paid: boolean;
  resolution_status: 'unpaid' | 'paid' | 'waived';
  notes: string | null;
}

interface CustomerNote {
  id: string;
  note: string;
  created_by: string;
  created_at: string;
}

type SidebarTab = 'info' | 'bookings' | 'fees' | 'notes';

const TEXT: Translations<{
  close: string; tabInfo: string; tabBookings: string; tabFees: string; tabNotes: string; unpaidCount: string;
  contactInfo: string; email: string; phone: string; notProvided: string; statistics: string;
  visits: string; noShows: string; cancelled: string; upcoming: string; totalOne: string; totalMany: string;
  spentOnVisits: string; firstVisit: string; lastVisit: string; bookingHistory: string; noBookings: string;
  minutes: string; dateAtTime: string; noShowBadge: string; statusConfirmed: string; statusPending: string;
  statusCompleted: string; statusCancelled: string; feesTitle: string; noFees: string; reasonNoShow: string;
  reasonLateCancel: string; paid: string; waived: string; unpaid: string; notesTitle: string;
  notePlaceholder: string; add: string; noNotes: string; byAuthor: string;
}> = {
  en: {
    close: 'Close', tabInfo: 'Customer Info', tabBookings: 'Bookings', tabFees: 'Fees', tabNotes: 'Notes',
    unpaidCount: '{count} unpaid', contactInfo: 'Contact Information', email: 'Email', phone: 'Phone',
    notProvided: 'Not provided', statistics: 'Statistics', visits: 'Visits', noShows: 'No-shows',
    cancelled: 'Cancelled', upcoming: 'Upcoming',
    totalOne: '{count} booking in total, matching the Bookings tab.',
    totalMany: '{count} bookings in total, matching the Bookings tab.',
    spentOnVisits: 'Spent on visits', firstVisit: 'First visit', lastVisit: 'Last visit',
    bookingHistory: 'Booking History', noBookings: 'No bookings found', minutes: '{count} minutes',
    dateAtTime: '{date} at {time}', noShowBadge: 'No-show', statusConfirmed: 'Confirmed',
    statusPending: 'Pending', statusCompleted: 'Completed', statusCancelled: 'Cancelled',
    feesTitle: 'No-Show Fees', noFees: 'No fees found', reasonNoShow: 'No-Show', reasonLateCancel: 'Late Cancel',
    paid: 'Paid', waived: 'Waived', unpaid: 'Unpaid', notesTitle: 'Customer Notes',
    notePlaceholder: 'Add a note about this customer...', add: 'Add', noNotes: 'No notes yet', byAuthor: 'By {name}',
  },
  de: {
    close: 'Schließen', tabInfo: 'Kundendaten', tabBookings: 'Buchungen', tabFees: 'Gebühren', tabNotes: 'Notizen',
    unpaidCount: '{count} offen', contactInfo: 'Kontaktdaten', email: 'E-Mail', phone: 'Telefon',
    notProvided: 'Nicht angegeben', statistics: 'Statistik', visits: 'Besuche', noShows: 'No-Shows',
    cancelled: 'Storniert', upcoming: 'Anstehend',
    totalOne: '{count} Buchung insgesamt, wie im Tab „Buchungen“.',
    totalMany: '{count} Buchungen insgesamt, wie im Tab „Buchungen“.',
    spentOnVisits: 'Umsatz aus Besuchen', firstVisit: 'Erster Besuch', lastVisit: 'Letzter Besuch',
    bookingHistory: 'Buchungsverlauf', noBookings: 'Keine Buchungen gefunden', minutes: '{count} Minuten',
    dateAtTime: '{date} um {time}', noShowBadge: 'No-Show', statusConfirmed: 'Bestätigt',
    statusPending: 'Ausstehend', statusCompleted: 'Abgeschlossen', statusCancelled: 'Storniert',
    feesTitle: 'No-Show-Gebühren', noFees: 'Keine Gebühren gefunden', reasonNoShow: 'No-Show',
    reasonLateCancel: 'Späte Stornierung', paid: 'Bezahlt', waived: 'Erlassen', unpaid: 'Offen',
    notesTitle: 'Kundennotizen', notePlaceholder: 'Notiz zu diesem Kunden hinzufügen...', add: 'Hinzufügen',
    noNotes: 'Noch keine Notizen', byAuthor: 'Von {name}',
  },
  th: {
    close: 'ปิด', tabInfo: 'ข้อมูลลูกค้า', tabBookings: 'การจอง', tabFees: 'ค่าธรรมเนียม', tabNotes: 'บันทึก',
    unpaidCount: 'ค้างชำระ {count}', contactInfo: 'ข้อมูลติดต่อ', email: 'อีเมล', phone: 'เบอร์โทร',
    notProvided: 'ไม่ได้ระบุ', statistics: 'สถิติ', visits: 'การเข้าใช้บริการ', noShows: 'ไม่มาตามนัด',
    cancelled: 'ยกเลิกแล้ว', upcoming: 'กำลังจะมาถึง',
    totalOne: 'รวม {count} การจอง ตรงกับแท็บการจอง',
    totalMany: 'รวม {count} การจอง ตรงกับแท็บการจอง',
    spentOnVisits: 'ยอดใช้จ่ายจากการเข้าใช้บริการ', firstVisit: 'เข้าใช้บริการครั้งแรก', lastVisit: 'เข้าใช้บริการล่าสุด',
    bookingHistory: 'ประวัติการจอง', noBookings: 'ไม่พบการจอง', minutes: '{count} นาที',
    dateAtTime: '{date} เวลา {time}', noShowBadge: 'ไม่มาตามนัด', statusConfirmed: 'ยืนยันแล้ว',
    statusPending: 'รอดำเนินการ', statusCompleted: 'เสร็จสิ้น', statusCancelled: 'ยกเลิกแล้ว',
    feesTitle: 'ค่าธรรมเนียมไม่มาตามนัด', noFees: 'ไม่พบค่าธรรมเนียม', reasonNoShow: 'ไม่มาตามนัด',
    reasonLateCancel: 'ยกเลิกล่าช้า', paid: 'ชำระแล้ว', waived: 'ยกเว้นแล้ว', unpaid: 'ค้างชำระ',
    notesTitle: 'บันทึกลูกค้า', notePlaceholder: 'เพิ่มบันทึกเกี่ยวกับลูกค้ารายนี้...', add: 'เพิ่ม',
    noNotes: 'ยังไม่มีบันทึก', byAuthor: 'โดย {name}',
  },
};

type CustomerText = (typeof TEXT)['en'];

/** Displayed label for a booking status; unknown statuses are shown as stored. */
function statusLabel(status: string, t: CustomerText): string {
  const labels: Record<string, string> = {
    confirmed: t.statusConfirmed,
    pending: t.statusPending,
    completed: t.statusCompleted,
    cancelled: t.statusCancelled,
  };
  return labels[status] ?? status;
}

/** A YYYY-MM-DD calendar date in the admin's language, without time-zone shifts. */
function formatDay(value: string | null, locale: string): string {
  if (!value) return '—';
  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  return new Date(year, month - 1, day).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' });
}

/**
 * An exact, case-insensitive ILIKE value inside a PostgREST or() filter:
 * %, _ and \ are escaped for LIKE, then the value is quoted (which unescapes once).
 */
function quotedLikeValue(email: string): string {
  const literal = email.trim().replace(/[\\%_]/g, (ch) => `\\${ch}`);
  return `"${literal.replace(/[\\"]/g, (ch) => `\\${ch}`)}"`;
}

interface CustomerManagementProps {
  customerId: string;
  onClose: () => void;
}

export default function CustomerManagement({ customerId, onClose }: CustomerManagementProps) {
  const { formatPrice } = useCurrency();
  const { t, locale } = useAdminText(TEXT);
  const [activeTab, setActiveTab] = useState<SidebarTab>('info');
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [stats, setStats] = useState<CustomerStats>({ customer_id: customerId, ...EMPTY_CUSTOMER_STATS });
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [fees, setFees] = useState<NoShowFee[]>([]);
  const [notes, setNotes] = useState<CustomerNote[]>([]);
  const [newNote, setNewNote] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCustomerData();
  }, [customerId]);

  const fetchCustomerData = async () => {
    setLoading(true);

    const { data: customerData, error: customerError } = await supabase
      .from('customers')
      .select('*')
      .eq('id', customerId)
      .single();

    if (customerError || !customerData) {
      console.error('Error loading customer:', customerError);
      setLoading(false);
      return;
    }
    setCustomer(customerData);

    try {
      setStats(await fetchCustomerStats(customerId));
    } catch (err) {
      console.error(err);
    }

    // Same matching rule as the customer_stats view: this business, case-insensitive email,
    // including emails of customers that were merged into this one.
    const { data: aliasRows, error: aliasError } = await supabase
      .from('customer_email_aliases').select('email_key').eq('customer_id', customerId);
    if (aliasError) console.error('Error loading merged emails:', aliasError);
    const emailFilter = [customerData.email, ...((aliasRows ?? []) as { email_key: string }[]).map((row) => row.email_key)]
      .map((email) => `customer_email.ilike.${quotedLikeValue(email)}`)
      .join(',');
    const { data: bookingsData, error: bookingsError } = await supabase
      .from('bookings')
      .select(`
        *,
        service:services(name),
        duration:service_durations(duration_minutes, price_cents)
      `)
      .eq('business_id', customerData.business_id)
      .or(emailFilter)
      .order('booking_date', { ascending: false });

    if (bookingsError) {
      console.error('Error loading customer bookings:', bookingsError);
    }
    const customerBookings = (bookingsData || []) as unknown as Booking[];
    setBookings(customerBookings);

    const bookingIds = customerBookings.map((booking) => booking.id);
    const { data: feesData, error: feesError } = bookingIds.length
      ? await supabase
          .from('no_show_fees')
          .select('*')
          .in('booking_id', bookingIds)
          .order('charged_at', { ascending: false })
      : { data: [], error: null };

    if (feesError) {
      console.error('Error loading customer fees:', feesError);
    }
    setFees((feesData || []) as NoShowFee[]);

    const { data: notesData } = await supabase
      .from('customer_notes')
      .select('*')
      .eq('customer_id', customerId)
      .order('created_at', { ascending: false });

    if (notesData) {
      setNotes(notesData);
    }

    setLoading(false);
  };

  const addNote = async () => {
    if (!newNote.trim()) return;

    const { error } = await supabase.from('customer_notes').insert({
      customer_id: customerId,
      note: newNote,
      created_by: 'Admin',
    });

    if (!error) {
      setNewNote('');
      fetchCustomerData();
    }
  };



  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString(locale, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A1714]/50 backdrop-blur-sm">
        <div className="rounded-3xl bg-white p-6 shadow-[0_24px_80px_rgba(26,23,20,0.35)]">
          <div className="w-8 h-8 border-2 border-stone-300 border-t-stone-800 rounded-full animate-spin"></div>
        </div>
      </div>
    );
  }

  if (!customer) {
    return null;
  }

  const unpaidFees = fees.filter((f) => f.resolution_status === 'unpaid').length;
  const tabs: { id: SidebarTab; label: string; icon: typeof User; badge?: string; isAlert?: boolean }[] = [
    { id: 'info', label: t.tabInfo, icon: User },
    { id: 'bookings', label: t.tabBookings, icon: Calendar, badge: String(bookings.length) },
    { id: 'fees', label: t.tabFees, icon: DollarSign, badge: unpaidFees ? fillText(t.unpaidCount, { count: unpaidFees }) : undefined, isAlert: true },
    { id: 'notes', label: t.tabNotes, icon: FileText, badge: String(notes.length) },
  ];
  const initials = customer.name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');

  return (
    // Phones: a full-screen sheet with the sections as a chip row on top. From lg up: a dialog with a side menu.
    <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-[#1A1714]/50 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="flex h-full w-full max-w-6xl flex-col overflow-hidden bg-[#F7F5F2] sm:h-[90vh] sm:rounded-[28px] sm:shadow-[0_24px_80px_rgba(26,23,20,0.35)]">
        <div
          className="flex items-center gap-3 border-b border-stone-200/80 bg-white px-4 pb-4 sm:px-6 sm:pt-5"
          style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}
        >
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#1A1714] text-sm font-semibold text-white" aria-hidden="true">
            {initials}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-lg font-semibold tracking-tight text-[#1A1714] sm:text-2xl">{customer.name}</h2>
            <p className="truncate text-sm text-stone-500">{customer.email}</p>
          </div>
          <button
            onClick={onClose}
            aria-label={t.close}
            title={t.close}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-stone-100 text-stone-600 transition-colors hover:bg-stone-200 active:bg-stone-300"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <CustomerBlockSection customer={customer} onChanged={fetchCustomerData} />
        <AlsoKnownAs businessId={customer.business_id} customerId={customer.id} onChanged={fetchCustomerData} />

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
          <nav
            aria-label={t.tabInfo}
            className="flex shrink-0 gap-2 overflow-x-auto border-b border-stone-200/80 bg-white px-4 py-3 [scrollbar-width:none] lg:w-64 lg:flex-col lg:overflow-visible lg:border-b-0 lg:border-r lg:p-4"
          >
            {tabs.map(({ id, label, icon: Icon, badge, isAlert }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex min-h-10 shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-colors lg:w-full lg:gap-3 lg:rounded-xl lg:py-3 ${
                    isActive ? 'bg-[#1A1714] text-white' : 'bg-stone-100 text-stone-600 hover:bg-stone-200 lg:bg-transparent lg:hover:bg-stone-100'
                  }`}
                >
                  <Icon className="h-4 w-4 lg:h-5 lg:w-5" aria-hidden="true" />
                  <span className="whitespace-nowrap lg:flex-1 lg:text-left">{label}</span>
                  {badge && (
                    <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                      isAlert ? 'bg-orange-100 text-orange-800' : isActive ? 'bg-white/20 text-white' : 'bg-stone-200 text-stone-700'
                    }`}>
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex-1 overflow-y-auto p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6">
            {activeTab === 'info' && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-medium text-stone-800 mb-4">{t.contactInfo}</h3>
                  <div className="divide-y divide-stone-200/70 overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
                    <a href={`mailto:${customer.email}`} className="block px-4 py-3 transition-colors hover:bg-stone-50 active:bg-stone-100">
                      <span className="block text-xs text-stone-500">{t.email}</span>
                      <span className="block truncate text-[15px] text-[#1A1714]">{customer.email}</span>
                    </a>
                    {customer.phone ? (
                      <a href={`tel:${customer.phone.replace(/\s+/g, '')}`} className="block px-4 py-3 transition-colors hover:bg-stone-50 active:bg-stone-100">
                        <span className="block text-xs text-stone-500">{t.phone}</span>
                        <span className="block text-[15px] tabular-nums text-[#1A1714]">{customer.phone}</span>
                      </a>
                    ) : (
                      <div className="px-4 py-3">
                        <span className="block text-xs text-stone-500">{t.phone}</span>
                        <span className="block text-[15px] text-stone-500">{t.notProvided}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-medium text-stone-800 mb-4">{t.statistics}</h3>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4">
                    {[
                      { key: 'visits', label: t.visits, value: stats.visits_count },
                      { key: 'noShows', label: t.noShows, value: stats.no_show_count },
                      { key: 'cancelled', label: t.cancelled, value: stats.cancelled_count },
                      { key: 'upcoming', label: t.upcoming, value: stats.upcoming_count },
                    ].map((item) => (
                      <div key={item.key} className="rounded-2xl border border-stone-200/80 bg-white p-4">
                        <p className="text-sm text-stone-600 mb-1">{item.label}</p>
                        <p className="text-2xl font-light text-stone-800 tabular-nums">{item.value}</p>
                      </div>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-stone-400">
                    {fillText(stats.total_count === 1 ? t.totalOne : t.totalMany, { count: stats.total_count })}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
                    <div className="col-span-2 rounded-2xl border border-stone-200/80 bg-white p-4 sm:col-span-1">
                      <p className="text-sm text-stone-600 mb-1">{t.spentOnVisits}</p>
                      <p className="text-2xl font-light text-stone-800">{formatPrice(stats.spent_cents)}</p>
                    </div>
                    <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
                      <p className="text-sm text-stone-600 mb-1">{t.firstVisit}</p>
                      <p className="text-sm text-stone-800">{formatDay(stats.first_visit_date, locale)}</p>
                    </div>
                    <div className="rounded-2xl border border-stone-200/80 bg-white p-4">
                      <p className="text-sm text-stone-600 mb-1">{t.lastVisit}</p>
                      <p className="text-sm text-stone-800">{formatDay(stats.last_visit_date, locale)}</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'bookings' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-stone-800">{t.bookingHistory}</h3>
                {bookings.length === 0 ? (
                  <p className="text-stone-500 text-center py-8">{t.noBookings}</p>
                ) : (
                  <div className="divide-y divide-stone-200/70 overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
                    {bookings.map((booking) => (
                      <div key={booking.id} className="px-4 py-3.5">
                        <div className="mb-1 flex items-start justify-between gap-3">
                          <div>
                            <h4 className="font-medium text-stone-800">{booking.service.name}</h4>
                            <p className="text-sm text-stone-600">
                              {fillText(t.minutes, { count: booking.duration.duration_minutes })}
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium text-stone-800">
                              {formatPrice(booking.duration.price_cents)}
                            </p>
                            <span
                              className={`inline-flex px-2 py-1 text-xs rounded-full font-medium ${
                                booking.status === 'confirmed'
                                  ? 'bg-green-100 text-green-800'
                                  : booking.status === 'pending'
                                  ? 'bg-yellow-100 text-yellow-800'
                                  : booking.status === 'completed'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-red-100 text-red-800'
                              }`}
                            >
                              {statusLabel(booking.status, t)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center justify-between text-sm text-stone-600">
                          <span>
                            {fillText(t.dateAtTime, { date: formatDay(booking.booking_date, locale), time: booking.start_time.slice(0, 5) })}
                          </span>
                          {booking.no_show && (
                            <span className="text-xs px-2 py-1 bg-orange-100 text-orange-800 rounded-full font-medium">
                              {t.noShowBadge}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'fees' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-stone-800">{t.feesTitle}</h3>
                {fees.length === 0 ? (
                  <p className="text-stone-500 text-center py-8">{t.noFees}</p>
                ) : (
                  <div className="divide-y divide-stone-200/70 overflow-hidden rounded-2xl border border-stone-200/80 bg-white">
                    {fees.map((fee) => (
                      <div
                        key={fee.id}
                        className="px-4 py-3.5"
                      >
                        <div className="flex items-start justify-between mb-2">
                          <div>
                            <span
                              className={`inline-flex px-2 py-1 text-xs rounded-full font-medium ${
                                fee.reason === 'no_show'
                                  ? 'bg-orange-100 text-orange-800'
                                  : 'bg-yellow-100 text-yellow-800'
                              }`}
                            >
                              {fee.reason === 'no_show' ? t.reasonNoShow : t.reasonLateCancel}
                            </span>
                            {fee.notes && (
                              <p className="text-sm text-stone-600 mt-2">{fee.notes}</p>
                            )}
                          </div>
                          <div className="text-right">
                            <p className="font-medium text-stone-800">{formatPrice(fee.amount)}</p>
                            <span
                              className={`inline-flex px-2 py-1 text-xs rounded-full font-medium ${
                                fee.resolution_status === 'paid'
                                  ? 'bg-green-100 text-green-800'
                                  : fee.resolution_status === 'waived'
                                    ? 'bg-stone-100 text-stone-600'
                                    : 'bg-orange-100 text-orange-800'
                              }`}
                            >
                              {fee.resolution_status === 'paid' ? t.paid : fee.resolution_status === 'waived' ? t.waived : t.unpaid}
                            </span>
                          </div>
                        </div>
                        <p className="text-sm text-stone-600">{formatDate(fee.charged_at)}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="space-y-4">
                <h3 className="text-lg font-medium text-stone-800">{t.notesTitle}</h3>
                <div className="space-y-3">
                  <div className="flex space-x-2">
                    <textarea
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder={t.notePlaceholder}
                      rows={3}
                      className="flex-1 resize-none rounded-2xl border border-stone-200 bg-white px-4 py-3 focus:border-stone-800 focus:outline-none"
                    />
                    <button
                      onClick={addNote}
                      className="rounded-2xl bg-[#1A1714] px-5 text-sm font-medium text-white transition-colors hover:bg-stone-700 active:bg-stone-800"
                    >
                      {t.add}
                    </button>
                  </div>
                  {notes.length === 0 ? (
                    <p className="text-stone-500 text-center py-8">{t.noNotes}</p>
                  ) : (
                    <div className="space-y-3">
                      {notes.map((note) => (
                        <div key={note.id} className="rounded-2xl border border-stone-200/80 bg-white p-4">
                          <p className="text-stone-800 mb-2">{note.note}</p>
                          <div className="flex items-center justify-between text-xs text-stone-500">
                            <span>{fillText(t.byAuthor, { name: note.created_by })}</span>
                            <span>{formatDate(note.created_at)}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

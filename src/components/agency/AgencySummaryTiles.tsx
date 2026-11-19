import { useAdminText } from '../../lib/adminLanguage';
import { fillText } from '../../lib/bookingLanguage';
import { AGENCY_TEXT } from './agencyText';
import type { Agency, AgencyClient } from './agencyApi';
import { agencySummary, formatEuro } from './agencyMetrics';

/** Example retail price used in the earnings hint; the agency sets its own. */
const EXAMPLE_PRICE_CENTS = 19_900;
const MIN_CLIENTS_FOR_HINT = 3;

export default function AgencySummaryTiles({ agency, clients }: { agency: Agency; clients: AgencyClient[] }) {
  const { t, locale } = useAdminText(AGENCY_TEXT);
  const summary = agencySummary(agency, clients);
  const number = new Intl.NumberFormat(locale);
  const hintClients = Math.max(summary.activeClients, MIN_CLIENTS_FOR_HINT);
  const feeHint = summary.includedClients === null
    ? t.monthlyFeeUnlimited
    : fillText(t.monthlyFeeHint, { included: summary.includedClients, extra: summary.extraClients });

  return (
    <section aria-label={t.monthlyFee}>
      <div className="grid grid-cols-3 gap-2 sm:gap-3 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="col-span-3 rounded-3xl bg-[#1A1714] p-5 text-white lg:col-span-1">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-white/50">{t.monthlyFee}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{formatEuro(summary.monthlyFeeCents, locale)}</p>
          <p className="mt-1 text-xs text-white/60">{feeHint}</p>
        </div>
        <Tile label={t.activeClients} value={number.format(summary.activeClients)} />
        <Tile label={t.needsSetup} value={number.format(summary.needsSetup)} isAlert={summary.needsSetup > 0} />
        <Tile label={t.bookings30d} value={number.format(summary.bookings30d)} />
      </div>
      <p className="mt-4 text-sm text-stone-500">
        {fillText(t.earnHint, { count: hintClients, revenue: formatEuro(hintClients * EXAMPLE_PRICE_CENTS, locale) })}
      </p>
    </section>
  );
}

function Tile({ label, value, isAlert = false }: { label: string; value: string; isAlert?: boolean }) {
  return (
    <div className="min-w-0 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-stone-200/60 sm:p-5">
      <p className="text-[10px] font-semibold uppercase leading-snug tracking-[0.12em] text-stone-400 sm:text-[11px]">{label}</p>
      <p className={`mt-2 text-2xl font-semibold tabular-nums tracking-tight ${isAlert ? 'text-amber-700' : 'text-[#1A1714]'}`}>{value}</p>
    </div>
  );
}

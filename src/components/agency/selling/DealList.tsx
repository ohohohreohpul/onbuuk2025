import { formatEuro } from '../agencyMetrics';
import { DealStagePill, QuoteStatusPill } from './SellingPills';
import type { Deal, Quote } from './sellingTypes';
import { useSellingText } from './useSellingText';

/** One row per lead: name, stage, value, latest quote state and one "Edit" button (popup). */
export default function DealList({ deals, quotes, onEdit }: { deals: Deal[]; quotes: Quote[]; onEdit: (deal: Deal) => void }) {
  const { t, locale } = useSellingText();
  const latestQuote = (dealId: string) => quotes.find((quote) => quote.deal_id === dealId) ?? null;
  return (
    <ul className="divide-y divide-stone-100">
      {deals.map((deal) => {
        const quote = latestQuote(deal.id);
        return (
          <li key={deal.id} className="flex items-center gap-3 px-4 py-3.5 sm:px-6">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#1A1714]">{deal.company_name}</p>
              <p className="mt-0.5 truncate text-xs text-stone-500">
                {[deal.contact_name, quote?.quote_number].filter(Boolean).join(' · ') || deal.contact_email || '—'}
              </p>
            </div>
            <div className="hidden flex-col items-end gap-1 sm:flex">
              <DealStagePill stage={deal.stage} />
              {quote && quote.display_status !== 'accepted' && <QuoteStatusPill status={quote.display_status} />}
            </div>
            <p className="w-24 shrink-0 text-right text-sm font-semibold tabular-nums text-[#1A1714]">{formatEuro(Number(deal.value_cents), locale)}</p>
            <button type="button" onClick={() => onEdit(deal)}
              className="shrink-0 rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-sm font-medium text-stone-700 transition hover:border-stone-300 hover:bg-stone-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714]">
              {t.edit}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

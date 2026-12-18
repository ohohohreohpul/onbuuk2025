import { quoteTotals } from './sellingRules';
import type { QuoteItem } from './sellingTypes';
import { fill, formatMoney } from './quoteDocText';
import { useSellingText } from './useSellingText';

/** One-time and monthly sums (net, VAT, total) of a quote. */
export default function QuoteTotalsBox({ items, vatBps, isSmallBusiness }: { items: QuoteItem[]; vatBps: number; isSmallBusiness: boolean }) {
  const { t, locale } = useSellingText();
  const totals = quoteTotals(items, vatBps, isSmallBusiness);
  const money = (cents: number) => formatMoney(cents, locale);
  const columns = [
    { label: t.oneTimeTotal, net: totals.oneTimeNet, vat: totals.oneTimeVat, gross: totals.oneTimeGross },
    { label: t.monthlyTotal, net: totals.monthlyNet, vat: totals.monthlyVat, gross: totals.monthlyGross },
  ];
  return (
    <div className="grid grid-cols-2 gap-2">
      {columns.map((column) => (
        <div key={column.label} className="rounded-2xl bg-[#F6F3EE]/70 p-4 ring-1 ring-inset ring-stone-200/70">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">{column.label}</p>
          <p className="mt-1 text-xl font-semibold tabular-nums text-[#1A1714]">{money(column.gross)}</p>
          <p className="mt-0.5 text-xs text-stone-500">
            {isSmallBusiness ? t.smallBusiness : `${money(column.net)} ${t.net} + ${fill(t.vat, { rate: vatBps / 100 })}`}
          </p>
        </div>
      ))}
    </div>
  );
}

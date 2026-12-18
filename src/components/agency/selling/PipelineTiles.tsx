import { formatEuro } from '../agencyMetrics';
import { fill } from './quoteDocText';
import { pipelineSummary } from './sellingRules';
import type { Deal } from './sellingTypes';
import { useSellingText } from './useSellingText';

/** "How much is in the pipeline": open value, expected (weighted by stage) and won this month. */
export default function PipelineTiles({ deals }: { deals: Deal[] }) {
  const { t, locale } = useSellingText();
  const summary = pipelineSummary(deals);
  const euro = (cents: number) => formatEuro(cents, locale);
  return (
    <div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 sm:gap-3">
        <Tile label={t.pipelineOpen} value={euro(summary.openCents)} hint={fill(t.pipelineOpenHint, { count: summary.openCount })} />
        <Tile label={t.pipelineWeighted} value={euro(summary.weightedCents)} hint={t.pipelineWeightedHint} />
        <Tile label={t.pipelineWon} value={euro(summary.wonThisMonthCents)} hint={fill(t.pipelineWonHint, { count: summary.wonThisMonthCount })} isGood />
      </div>
      <p className="mt-2 text-xs text-stone-400">{t.valueHint}</p>
    </div>
  );
}

function Tile({ label, value, hint, isGood = false }: { label: string; value: string; hint: string; isGood?: boolean }) {
  return (
    <div className="min-w-0 rounded-2xl bg-[#F6F3EE]/70 p-4 ring-1 ring-inset ring-stone-200/70">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-stone-400">{label}</p>
      <p className={`mt-1.5 text-2xl font-semibold tabular-nums tracking-tight ${isGood ? 'text-emerald-700' : 'text-[#1A1714]'}`}>{value}</p>
      <p className="mt-0.5 text-xs text-stone-500">{hint}</p>
    </div>
  );
}

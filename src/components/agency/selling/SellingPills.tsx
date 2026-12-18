import type { DealStage, QuoteDisplayStatus } from './sellingTypes';
import { useSellingText } from './useSellingText';

const PILL = 'inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset';

const QUOTE_STYLE: Record<QuoteDisplayStatus, string> = {
  draft: 'bg-stone-100 text-stone-600 ring-stone-200',
  sent: 'bg-amber-50 text-amber-800 ring-amber-200',
  accepted: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  declined: 'bg-stone-100 text-stone-500 ring-stone-200',
  expired: 'bg-red-50 text-red-700 ring-red-200',
};

const STAGE_STYLE: Record<DealStage, string> = {
  lead: 'bg-sky-50 text-sky-800 ring-sky-200',
  talking: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  proposal: 'bg-amber-50 text-amber-800 ring-amber-200',
  negotiation: 'bg-orange-50 text-orange-800 ring-orange-200',
  won: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  lost: 'bg-stone-100 text-stone-500 ring-stone-200',
};

export function QuoteStatusPill({ status }: { status: QuoteDisplayStatus }) {
  const { t } = useSellingText();
  return <span className={`${PILL} ${QUOTE_STYLE[status]}`}>{t[`status_${status}`]}</span>;
}

export function DealStagePill({ stage }: { stage: DealStage }) {
  const { t } = useSellingText();
  return <span className={`${PILL} ${STAGE_STYLE[stage]}`}>{t[`stage_${stage}`]}</span>;
}

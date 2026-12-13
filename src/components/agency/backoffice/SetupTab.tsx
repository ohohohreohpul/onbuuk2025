import { ArrowUpRight, CheckCircle2, Circle } from 'lucide-react';
import { fillText } from '../../../lib/bookingLanguage';
import type { AgencyClient } from '../agencyApi';
import { useBackofficeText } from './useBackofficeText';
import { setupChecklist, setupProgress } from './setupChecklist';

interface SetupTabProps {
  client: AgencyClient;
  canOpen: boolean;
  /** Opens the shop's admin at this path (agency "open shop" mechanism). */
  onOpenAt: (adminPath: string) => void;
}

/** Setup checklist; every step is checked from the shop's data and opens where it's done. */
export default function SetupTab({ client, canOpen, onOpenAt }: SetupTabProps) {
  const { t } = useBackofficeText();
  const items = setupChecklist(client);
  const { done, total } = setupProgress(items);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-semibold text-[#1A1714]">{fillText(t.setupProgress, { done, total })}</p>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
          <div className="h-full origin-left rounded-full bg-[var(--brand,#1A1714)] transition-transform duration-500"
            style={{ transform: `scaleX(${total ? done / total : 0})` }} />
        </div>
      </div>
      <ol className="divide-y divide-stone-100 rounded-2xl border border-stone-200">
        {items.map((item) => (
          <li key={item.step} className="flex items-center gap-3 px-4 py-3.5">
            {item.isDone
              ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
              : <Circle className="h-5 w-5 shrink-0 text-stone-300" aria-hidden="true" />}
            <div className="min-w-0 flex-1">
              <p className={`text-sm font-semibold ${item.isDone ? 'text-stone-500' : 'text-[#1A1714]'}`}>
                {t[`step_${item.step}`]}
                <span className="sr-only"> · {item.isDone ? t.stepDone : ''}</span>
              </p>
              <p className="text-xs text-stone-500">{t[`stepHint_${item.step}`]}</p>
            </div>
            <button type="button" onClick={() => onOpenAt(item.adminPath)} disabled={!canOpen}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stone-200 px-3.5 py-1.5 text-sm font-semibold text-stone-700 transition hover:border-[#1A1714] hover:text-[#1A1714] disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714]">
              {t.stepOpen}<ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ol>
    </div>
  );
}

import { useBackofficeText } from './useBackofficeText';
import { STATUS_FILTERS, type StatusFilter } from './clientStatus';

interface StatusFilterBarProps {
  value: StatusFilter;
  counts: Record<StatusFilter, number>;
  onChange: (filter: StatusFilter) => void;
}

/** Segmented control above the customer list: Alle / Aktiv / Pausiert / Gekündigt. */
export default function StatusFilterBar({ value, counts, onChange }: StatusFilterBarProps) {
  const { t } = useBackofficeText();
  return (
    <div role="radiogroup" aria-label={t.statusFilter}
      className="flex gap-1 overflow-x-auto border-b border-stone-100 px-4 py-2.5 [scrollbar-width:none] sm:px-6">
      {STATUS_FILTERS.map((filter) => {
        const isSelected = filter === value;
        return (
          <button key={filter} type="button" role="radio" aria-checked={isSelected} onClick={() => onChange(filter)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714] ${
              isSelected ? 'bg-stone-900/[0.06] text-[#1A1714]' : 'text-stone-500 hover:bg-stone-50 hover:text-stone-800'
            }`}>
            {filter === 'all' ? t.filter_all : t[`status_${filter}`]}
            <span className="tabular-nums text-xs text-stone-400">{counts[filter]}</span>
          </button>
        );
      })}
    </div>
  );
}

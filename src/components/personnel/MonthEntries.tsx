import { AlertTriangle } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import { formatDay, formatTime } from './personnelFormat';
import { dayWarnings, formatMinutes, groupByDay } from './personnelRules';
import { fill, PERSONNEL_TEXT } from './personnelText';
import type { MonthData, TimeEntry } from './personnelTypes';

interface MonthEntriesProps {
  data: MonthData;
  canEdit: boolean;
  onEdit: (entry: TimeEntry) => void;
}

/** A month's entries by day, with break/10-hour warnings and the change log. */
export default function MonthEntries({ data, canEdit, onEdit }: MonthEntriesProps) {
  const { t, locale } = useAdminText(PERSONNEL_TEXT);
  const days = groupByDay(data.entries);

  if (days.length === 0) return <p className="rounded-xl bg-stone-50 px-4 py-6 text-center text-sm text-stone-500">{t.noEntries}</p>;

  return (
    <div className="space-y-3">
      <ul className="divide-y divide-stone-900/[0.06] rounded-2xl ring-1 ring-stone-200">
        {days.map(({ day, entries }) => {
          const warnings = dayWarnings(entries);
          return (
            <li key={day} className="px-4 py-3">
              <div className="flex items-baseline justify-between gap-3">
                <p className="text-sm font-semibold text-[#1A1714]">{formatDay(day, locale)}</p>
                <p className="text-sm tabular-nums text-stone-600">{formatMinutes(entries.reduce((sum, entry) => sum + entry.minutes, 0))} h</p>
              </div>
              <ul className="mt-1 space-y-1">
                {entries.map((entry) => (
                  <li key={entry.id} className={`flex flex-wrap items-center gap-x-3 gap-y-1 text-sm ${entry.voided_at ? 'text-stone-400 line-through' : 'text-stone-700'}`}>
                    <span className="tabular-nums">
                      {formatTime(entry.started_at, locale)}–{entry.ended_at ? formatTime(entry.ended_at, locale) : t.running}
                    </span>
                    {entry.break_minutes > 0 && <span className="text-xs text-stone-500">{fill(t.breakShort, { minutes: entry.break_minutes })}</span>}
                    {entry.source === 'manual' && <span className="text-xs text-stone-500">{t.manual}</span>}
                    {entry.voided_at && <span className="text-xs no-underline">{t.voided}{entry.void_reason ? `: ${entry.void_reason}` : ''}</span>}
                    {entry.note && <span className="text-xs text-stone-500">· {entry.note}</span>}
                    {canEdit && !entry.voided_at && entry.ended_at && (
                      <button type="button" onClick={() => onEdit(entry)} className={`${ADMIN_TERTIARY_BUTTON} ml-auto px-2 py-1`}>{t.edit}</button>
                    )}
                  </li>
                ))}
              </ul>
              {warnings.length > 0 && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-amber-800">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />{warnings.map((warning) => t[`warn_${warning}`]).join(' · ')}
                </p>
              )}
            </li>
          );
        })}
      </ul>

      {data.changes.length > 0 && (
        <details className="rounded-xl bg-stone-50 px-4 py-3 text-xs text-stone-600">
          <summary className="cursor-pointer font-medium text-stone-700">{fill(t.changesTitle, { count: data.changes.length })}</summary>
          <ul className="mt-2 space-y-1.5">
            {data.changes.map((change, index) => (
              <li key={`${change.entry_id}-${index}`}>
                {new Date(change.changed_at).toLocaleString(locale)} · {t[`action_${change.action}`]}
                {change.before && ` · ${formatTime(change.before.started_at, locale)}–${change.before.ended_at ? formatTime(change.before.ended_at, locale) : '…'}`}
                {change.after && ` → ${formatTime(change.after.started_at, locale)}–${change.after.ended_at ? formatTime(change.after.ended_at, locale) : '…'}`}
                {change.reason && ` · „${change.reason}“`}
                {change.changed_by && ` · ${change.changed_by}`}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

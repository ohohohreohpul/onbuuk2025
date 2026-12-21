import { useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Lock, Plus } from 'lucide-react';
import { useTenant } from '../../lib/tenantContext';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import ClockButton from './ClockButton';
import EntryModal from './EntryModal';
import MonthEntries from './MonthEntries';
import { signMonth } from './personnelApi';
import { errorText, formatDate, formatMonth } from './personnelFormat';
import { formatMinutes, shiftMonth } from './personnelRules';
import { fill, PERSONNEL_TEXT } from './personnelText';
import type { Employee, TimeEntry } from './personnelTypes';
import { useMonthData } from './usePersonnel';

interface TimeTabProps {
  employee: Employee;
  startMonth: string;
  canManage: boolean;
  onChanged: () => void;
}

/** One person's month: clock, entries by day, corrections (managers), sign-off and timesheet PDF. */
export default function TimeTab({ employee, startMonth, canManage, onChanged }: TimeTabProps) {
  const { t, lang, locale } = useAdminText(PERSONNEL_TEXT);
  const { businessName } = useTenant();
  const [month, setMonth] = useState(startMonth);
  const { data, status, reload, setData } = useMonthData(employee.id, month);
  const [editing, setEditing] = useState<{ entry: TimeEntry | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isSigned = Boolean(data?.signoff);
  const total = data?.entries.reduce((sum, entry) => sum + entry.minutes, 0) ?? 0;

  const changed = () => {
    reload();
    onChanged();
  };

  const sign = async () => {
    if (!window.confirm(fill(t.signConfirm, { month: formatMonth(month, locale), name: employee.full_name }))) return;
    setError(null);
    try {
      setData(await signMonth(employee.id, month));
      onChanged();
    } catch (signError) {
      setError(errorText(signError, t));
    }
  };

  const downloadPdf = async () => {
    if (!data) return;
    const { timesheetPdf } = await import('./timesheetPdf');
    const blob = await timesheetPdf({ employee, month: data, shopName: businessName ?? '', language: lang });
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: `${employee.full_name}-${month.slice(0, 7)}.pdf` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  return (
    <div className="space-y-5">
      {!employee.archived_at && <ClockButton employee={employee} onClocked={changed} />}

      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setMonth((value) => shiftMonth(value, -1))} aria-label={t.monthPrev} className={ADMIN_TERTIARY_BUTTON}>
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="min-w-[8rem] text-center text-sm font-semibold capitalize text-[#1A1714]">{formatMonth(month, locale)}</p>
        <button type="button" onClick={() => setMonth((value) => shiftMonth(value, 1))} aria-label={t.monthNext} className={ADMIN_TERTIARY_BUTTON}>
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <p className="ml-auto text-sm text-stone-600">
          {t.pdfTotal} <strong className="tabular-nums text-[#1A1714]">{formatMinutes(total)} h</strong>
        </p>
      </div>

      {data?.signoff && (
        <p className="flex items-center gap-2 rounded-xl bg-stone-100 px-4 py-2.5 text-sm text-stone-700">
          <Lock className="h-4 w-4" aria-hidden="true" />{fill(t.signedOn, { date: formatDate(data.signoff.signed_at, locale) })}
        </p>
      )}

      {status === 'error' && <p role="alert" className="text-sm text-red-700">{t.loadError}</p>}
      {data && <MonthEntries data={data} canEdit={canManage && !isSigned} onEdit={(entry) => setEditing({ entry })} />}
      {status === 'loading' && !data && <p className="text-sm text-stone-400">…</p>}

      <p className="text-xs text-stone-500">{t.retention}</p>
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="flex flex-wrap gap-2 border-t border-stone-900/[0.06] pt-4">
        {canManage && !isSigned && (
          <button type="button" onClick={() => setEditing({ entry: null })} className={ADMIN_SECONDARY_BUTTON}>
            <Plus className="h-4 w-4" aria-hidden="true" />{t.addEntry}
          </button>
        )}
        <button type="button" onClick={downloadPdf} disabled={!data} className={ADMIN_SECONDARY_BUTTON}>
          <Download className="h-4 w-4" aria-hidden="true" />{t.pdf}
        </button>
        {canManage && !isSigned && data && data.entries.length > 0 && (
          <button type="button" onClick={sign} className={`${ADMIN_PRIMARY_BUTTON} sm:ml-auto`}>
            <Lock className="h-4 w-4" aria-hidden="true" />{t.signMonth}
          </button>
        )}
      </div>

      {editing && (
        <EntryModal employeeId={employee.id} entry={editing.entry} onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); changed(); }} />
      )}
    </div>
  );
}

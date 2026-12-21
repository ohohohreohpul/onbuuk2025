import { useState, type FormEvent } from 'react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_INPUT, ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import LegalModalShell from '../legal/LegalModalShell';
import { saveEntry, voidEntry } from './personnelApi';
import { errorText } from './personnelFormat';
import { entryProblem, fromLocalInput, toLocalInput } from './personnelRules';
import { PERSONNEL_TEXT } from './personnelText';
import type { TimeEntry } from './personnelTypes';

interface EntryModalProps {
  employeeId: string;
  entry: TimeEntry | null;
  onClose: () => void;
  onSaved: () => void;
}

const LABEL = 'block text-xs font-semibold uppercase tracking-[0.12em] text-stone-500';
const MIN_REASON_LENGTH = 3;

/** Add a missed time, or correct one (a reason is required and the change is logged). */
export default function EntryModal({ employeeId, entry, onClose, onSaved }: EntryModalProps) {
  const { t } = useAdminText(PERSONNEL_TEXT);
  const [start, setStart] = useState(entry ? toLocalInput(entry.started_at) : '');
  const [end, setEnd] = useState(entry?.ended_at ? toLocalInput(entry.ended_at) : '');
  const [breakText, setBreakText] = useState(String(entry?.break_minutes ?? 0));
  const [note, setNote] = useState(entry?.note ?? '');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const startedAt = fromLocalInput(start);
  const endedAt = fromLocalInput(end);
  const breakMinutes = Number(breakText || '0');
  const problem = entryProblem(startedAt, endedAt, breakMinutes, new Date());
  const needsReason = entry !== null && reason.trim().length < MIN_REASON_LENGTH;

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
      onSaved();
    } catch (actionError) {
      setError(errorText(actionError, t));
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (problem || needsReason || busy || !startedAt || !endedAt) return;
    run(() => saveEntry({ entryId: entry?.id ?? null, employeeId, startedAt, endedAt, breakMinutes, note, reason }));
  };

  const markVoid = () => {
    if (!entry) return;
    const voidReason = window.prompt(t.voidPrompt)?.trim();
    if (!voidReason) return;
    run(() => voidEntry(entry.id, voidReason));
  };

  return (
    <LegalModalShell title={entry ? t.entryEdit : t.entryNew} closeLabel={t.close} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block"><span className={LABEL}>{t.start}</span>
            <input type="datetime-local" required className={`${ADMIN_INPUT} mt-1.5`} value={start} onChange={(e) => setStart(e.target.value)} />
          </label>
          <label className="block"><span className={LABEL}>{t.end}</span>
            <input type="datetime-local" required className={`${ADMIN_INPUT} mt-1.5`} value={end} onChange={(e) => setEnd(e.target.value)} />
          </label>
          <label className="block"><span className={LABEL}>{t.breakMinutes}</span>
            <input type="number" min={0} max={600} step={5} className={`${ADMIN_INPUT} mt-1.5`} value={breakText} onChange={(e) => setBreakText(e.target.value)} />
          </label>
          <label className="block"><span className={LABEL}>{t.note}</span>
            <input maxLength={500} className={`${ADMIN_INPUT} mt-1.5`} value={note} onChange={(e) => setNote(e.target.value)} />
          </label>
        </div>
        {entry && (
          <label className="block"><span className={LABEL}>{t.reason}</span>
            <input required minLength={MIN_REASON_LENGTH} maxLength={300} className={`${ADMIN_INPUT} mt-1.5`} value={reason} onChange={(e) => setReason(e.target.value)} />
            <span className="mt-1.5 block text-xs text-stone-500">{t.reasonHint}</span>
          </label>
        )}
        {problem && (start || end) && <p className="text-sm text-amber-700">{t[`entryProblem_${problem}`]}</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="flex flex-col-reverse gap-2 border-t border-stone-900/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-end">
          {entry && <button type="button" onClick={markVoid} disabled={busy} className={`${ADMIN_TERTIARY_BUTTON} text-red-700 sm:mr-auto`}>{t.voidButton}</button>}
          <button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON}>{t.cancel}</button>
          <button type="submit" disabled={Boolean(problem) || needsReason || busy} className={ADMIN_PRIMARY_BUTTON}>{busy ? t.saving : t.save}</button>
        </div>
      </form>
    </LegalModalShell>
  );
}

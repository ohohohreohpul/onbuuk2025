import { useState } from 'react';
import { LogIn, LogOut } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { clock } from './personnelApi';
import { errorText, formatTime } from './personnelFormat';
import { fill, PERSONNEL_TEXT } from './personnelText';
import type { Employee } from './personnelTypes';

/** Big "Kommen" / "Gehen" button with the current state. */
export default function ClockButton({ employee, onClocked }: { employee: Employee; onClocked: () => void }) {
  const { t, locale } = useAdminText(PERSONNEL_TEXT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isIn = Boolean(employee.open_entry);

  const press = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await clock(employee.id);
      onClocked();
    } catch (clockError) {
      setError(errorText(clockError, t));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-white/70 p-4 ring-1 ring-stone-200">
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-2 text-sm font-medium text-[#1A1714]" aria-live="polite">
          <span className={`h-2 w-2 rounded-full ${isIn ? 'bg-emerald-500' : 'bg-stone-300'}`} aria-hidden="true" />
          {isIn && employee.open_entry ? fill(t.statusIn, { time: formatTime(employee.open_entry.started_at, locale) }) : employee.full_name}
        </p>
        {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
      </div>
      <button type="button" onClick={press} disabled={busy}
        className={`inline-flex min-w-[9rem] items-center justify-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition active:translate-y-px disabled:opacity-50 ${isIn ? 'bg-[#1A1714] hover:bg-[#2E2926]' : 'bg-emerald-700 hover:bg-emerald-800'}`}>
        {isIn ? <LogOut className="h-4 w-4" aria-hidden="true" /> : <LogIn className="h-4 w-4" aria-hidden="true" />}
        {isIn ? t.clockOut : t.clockIn}
      </button>
    </div>
  );
}

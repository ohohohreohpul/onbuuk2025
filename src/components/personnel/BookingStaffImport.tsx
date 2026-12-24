import { useEffect, useState } from 'react';
import { CalendarDays, Check } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_PRIMARY_BUTTON, ADMIN_SURFACE } from '../admin/adminUi';
import { importBookingStaff, loadBookingStaff, type BookingStaff } from './personnelApi';
import { fill, PERSONNEL_TEXT } from './personnelText';

/** People already in the booking calendar: take them over once instead of typing them again. */
export default function BookingStaffImport({ refreshKey, confirmAdd, onImported }: {
  refreshKey: number;
  confirmAdd: (adding: number) => boolean;
  onImported: () => void;
}) {
  const { t } = useAdminText(PERSONNEL_TEXT);
  const [staff, setStaff] = useState<BookingStaff[]>([]);
  const [chosen, setChosen] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let isCurrent = true;
    loadBookingStaff()
      .then((rows) => {
        if (!isCurrent) return;
        setStaff(rows);
        setChosen(new Set(rows.map((row) => row.id)));
      })
      .catch((loadError) => console.error('Booking staff failed', loadError));
    return () => { isCurrent = false; };
  }, [refreshKey]);

  if (staff.length === 0) return null;

  const toggle = (id: string) => setChosen((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const takeOver = async () => {
    if (!confirmAdd(chosen.size)) return;
    setBusy(true);
    setError('');
    try {
      await importBookingStaff([...chosen]);
      onImported();
    } catch (importError) {
      console.error('Import booking staff failed', importError);
      setError(t.importFailed);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`${ADMIN_SURFACE} p-5`} aria-labelledby="booking-staff-title">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-stone-900/[0.04] text-stone-600">
          <CalendarDays className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="booking-staff-title" className="text-sm font-semibold text-[#1A1714]">{t.importTitle}</h2>
          <p className="mt-0.5 text-sm text-stone-500">{t.importHint}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {staff.map((person) => {
              const isOn = chosen.has(person.id);
              return (
                <button key={person.id} type="button" onClick={() => toggle(person.id)} aria-pressed={isOn}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition ${isOn ? 'bg-[#1A1714] text-white' : 'bg-white text-stone-600 ring-1 ring-inset ring-stone-200 hover:bg-stone-50'}`}>
                  {isOn && <Check className="h-3.5 w-3.5" aria-hidden="true" />}{person.name}
                </button>
              );
            })}
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
        </div>
        <button type="button" onClick={takeOver} disabled={busy || chosen.size === 0} className={`${ADMIN_PRIMARY_BUTTON} shrink-0`}>
          {fill(t.importButton, { count: chosen.size })}
        </button>
      </div>
    </section>
  );
}

import { useState, type FormEvent } from 'react';
import { KeyRound } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_INPUT, ADMIN_PRIMARY_BUTTON, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import { setPin } from './personnelApi';
import { errorText } from './personnelFormat';
import { PERSONNEL_TEXT } from './personnelText';
import type { Employee } from './personnelTypes';
import { STAFF_TOOLS_TEXT } from './staffToolsText';

const PIN_PATTERN = /^\d{4}$/;

/** The person's 4-digit PIN for the salon clock: set, change, remove. The PIN itself is never shown again. */
export default function PinCard({ employee, onChanged }: { employee: Employee; onChanged: () => void }) {
  const { t } = useAdminText(STAFF_TOOLS_TEXT);
  const { t: base } = useAdminText(PERSONNEL_TEXT);
  const [isEditing, setIsEditing] = useState(!employee.has_pin);
  const [pin, setPinValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const run = async (value: string | null) => {
    setBusy(true);
    setMessage(null);
    try {
      await setPin(employee.id, value);
      setPinValue('');
      setIsEditing(value === null);
      setMessage(value ? { text: t.pinSaved, isError: false } : null);
      onChanged();
    } catch (pinError) {
      setMessage({ text: errorText(pinError, base), isError: true });
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (PIN_PATTERN.test(pin)) run(pin);
  };

  return (
    <section className="mb-5 rounded-2xl bg-white/70 p-4 ring-1 ring-inset ring-stone-900/[0.06]" aria-labelledby="pin-title">
      <div className="flex flex-wrap items-center gap-3">
        <KeyRound className="h-4 w-4 text-stone-400" aria-hidden="true" />
        <h3 id="pin-title" className="text-sm font-semibold text-[#1A1714]">{t.pinTitle}</h3>
        {employee.has_pin && !isEditing && (
          <>
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-800 ring-1 ring-inset ring-emerald-200/70">{t.pinSet}</span>
            <div className="ml-auto flex gap-1">
              <button type="button" onClick={() => setIsEditing(true)} className={ADMIN_TERTIARY_BUTTON}>{t.pinChange}</button>
              <button type="button" onClick={() => run(null)} disabled={busy} className={ADMIN_TERTIARY_BUTTON}>{t.pinRemove}</button>
            </div>
          </>
        )}
      </div>
      {!employee.has_pin && <p className="mt-1.5 text-sm text-stone-500">{t.pinMissing}</p>}
      {isEditing && (
        <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2">
          <input value={pin} onChange={(e) => setPinValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
            inputMode="numeric" autoComplete="off" placeholder={t.pinPlaceholder} aria-label={t.pinTitle}
            className={`${ADMIN_INPUT} w-36 tracking-[0.4em]`} />
          <button type="submit" disabled={busy || !PIN_PATTERN.test(pin)} className={ADMIN_PRIMARY_BUTTON}>{t.pinSave}</button>
          {employee.has_pin && <button type="button" onClick={() => setIsEditing(false)} className={ADMIN_TERTIARY_BUTTON}>{t.cancel}</button>}
        </form>
      )}
      {message && <p role={message.isError ? 'alert' : 'status'} className={`mt-2 text-sm ${message.isError ? 'text-red-700' : 'text-emerald-800'}`}>{message.text}</p>}
    </section>
  );
}

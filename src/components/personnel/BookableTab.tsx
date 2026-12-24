import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, CalendarOff, CalendarPlus, Check } from 'lucide-react';
import { useTenant } from '../../lib/tenantContext';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON } from '../admin/adminUi';
import TimeBlocksModal from '../admin/TimeBlocksModal';
import WorkingHoursModal from '../admin/WorkingHoursModal';
import { loadBookable, setBookableActive, setBookableService, type BookableState } from './bookableApi';
import { makeBookable } from './personnelApi';
import type { Employee } from './personnelTypes';
import { STAFF_TOOLS_TEXT } from './staffToolsText';

/** The calendar side of a person inside Personal: bookable online, treatments, working hours, time off. */
export default function BookableTab({ employee, onChanged }: { employee: Employee; onChanged: () => void }) {
  const { t } = useAdminText(STAFF_TOOLS_TEXT);
  const { businessId } = useTenant();
  const [specialistId, setSpecialistId] = useState(employee.specialist_id ?? null);
  const [state, setState] = useState<BookableState | null>(null);
  const [dialog, setDialog] = useState<'hours' | 'blocks' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reload = useCallback(() => {
    if (!businessId || !specialistId) return;
    loadBookable(businessId, specialistId).then(setState).catch((loadError) => {
      console.error('Bookable load failed', loadError);
      setError(t.bookableError);
    });
  }, [businessId, specialistId, t.bookableError]);

  useEffect(() => { reload(); }, [reload]);

  const guard = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (actionError) {
      console.error('Bookable change failed', actionError);
      setError(t.bookableError);
      reload();
    } finally {
      setBusy(false);
    }
  };

  const create = () => guard(async () => {
    setSpecialistId(await makeBookable(employee.id));
    onChanged();
  });

  const toggleActive = () => guard(async () => {
    if (!businessId || !specialistId || !state) return;
    const next = !state.isActive;
    setState({ ...state, isActive: next });
    await setBookableActive(businessId, specialistId, next);
  });

  const toggleService = (serviceId: string) => guard(async () => {
    if (!businessId || !specialistId || !state) return;
    const isOn = !state.chosen.includes(serviceId);
    setState({ ...state, chosen: isOn ? [...state.chosen, serviceId] : state.chosen.filter((id) => id !== serviceId) });
    await setBookableService(businessId, specialistId, serviceId, isOn);
  });

  if (!specialistId) {
    return (
      <div className="space-y-4">
        <p className="text-sm leading-6 text-stone-600">{t.bookableIntro}</p>
        <div className="rounded-2xl bg-white/70 p-5 text-center ring-1 ring-inset ring-stone-900/[0.06]">
          <p className="text-sm text-stone-600">{t.bookableNot}</p>
          <button type="button" onClick={create} disabled={busy} className={`${ADMIN_PRIMARY_BUTTON} mt-3`}>
            <CalendarPlus className="h-4 w-4" aria-hidden="true" />{t.bookableMake}
          </button>
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <p className="text-sm leading-6 text-stone-600">{t.bookableIntro}</p>
      {state && (
        <>
          <label className="flex items-center justify-between gap-3 rounded-2xl bg-white/70 p-4 ring-1 ring-inset ring-stone-900/[0.06]">
            <span className="text-sm font-medium text-[#1A1714]">{t.bookableActive}</span>
            <input type="checkbox" role="switch" checked={state.isActive} onChange={toggleActive} disabled={busy} className="h-5 w-5 accent-[#1A1714]" />
          </label>

          <fieldset>
            <legend className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">{t.bookableServices}</legend>
            {state.services.length === 0 && <p className="text-sm text-stone-500">{t.bookableNoServices}</p>}
            <div className="flex flex-wrap gap-2">
              {state.services.map((service) => {
                const isOn = state.chosen.includes(service.id);
                return (
                  <button key={service.id} type="button" onClick={() => toggleService(service.id)} aria-pressed={isOn} disabled={busy}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition ${isOn ? 'bg-[#1A1714] text-white' : 'bg-white text-stone-600 ring-1 ring-inset ring-stone-200 hover:bg-stone-50'}`}>
                    {isOn && <Check className="h-3.5 w-3.5" aria-hidden="true" />}{service.name}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setDialog('hours')} className={ADMIN_SECONDARY_BUTTON}>
              <CalendarClock className="h-4 w-4" aria-hidden="true" />{t.bookableHours}
            </button>
            <button type="button" onClick={() => setDialog('blocks')} className={ADMIN_SECONDARY_BUTTON}>
              <CalendarOff className="h-4 w-4" aria-hidden="true" />{t.bookableBlocks}
            </button>
          </div>
        </>
      )}
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {/* Portal: the calendar popups must sit above this popup, not inside its blurred layer. */}
      {dialog && createPortal(
        <div className="relative z-[120]">
          {dialog === 'hours'
            ? <WorkingHoursModal specialistId={specialistId} specialistName={employee.full_name} onClose={() => setDialog(null)} />
            : <TimeBlocksModal specialistId={specialistId} specialistName={employee.full_name} onClose={() => setDialog(null)} />}
        </div>,
        document.body,
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { UserRoundCog, X } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useTenant } from '../../../lib/tenantContext';
import { useAdminText } from '../../../lib/adminLanguage';
import { fillText, type Translations } from '../../../lib/bookingLanguage';
import { ADMIN_MODAL_BACKDROP, ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON, ADMIN_SELECT } from '../adminUi';

export interface StaffableBooking {
  id: string;
  specialist_id: string | null;
  customer_name: string;
}

interface ChangeSpecialistModalProps {
  booking: StaffableBooking;
  onClose: () => void;
  onChanged: () => void;
}

interface Specialist { id: string; name: string }

const TEXT: Translations<{
  title: string; close: string; quietNotice: string; specialist: string; cancel: string; saving: string;
  save: string; slotUnavailable: string; saveFailed: string; loadFailed: string;
}> = {
  en: {
    title: 'Change staff', close: 'Close',
    quietNotice: 'Only your team sees this change. {name} gets no email.',
    specialist: 'Staff member', cancel: 'Cancel', saving: 'Saving…', save: 'Change staff',
    slotUnavailable: 'This person is not free at that time. Pick someone else.',
    saveFailed: 'Could not change the staff member. Please try again.',
    loadFailed: 'Could not load your team. Please try again.',
  },
  de: {
    title: 'Mitarbeiter ändern', close: 'Schließen',
    quietNotice: 'Nur Ihr Team sieht diese Änderung. {name} bekommt keine E-Mail.',
    specialist: 'Mitarbeiter', cancel: 'Abbrechen', saving: 'Wird gespeichert…', save: 'Mitarbeiter ändern',
    slotUnavailable: 'Diese Person ist zu der Zeit nicht frei. Bitte jemand anderen wählen.',
    saveFailed: 'Der Mitarbeiter konnte nicht geändert werden. Bitte erneut versuchen.',
    loadFailed: 'Das Team konnte nicht geladen werden. Bitte erneut versuchen.',
  },
  th: {
    title: 'เปลี่ยนพนักงาน', close: 'ปิด',
    quietNotice: 'การเปลี่ยนนี้เห็นเฉพาะทีมของคุณ {name} จะไม่ได้รับอีเมล',
    specialist: 'พนักงาน', cancel: 'ยกเลิก', saving: 'กำลังบันทึก…', save: 'เปลี่ยนพนักงาน',
    slotUnavailable: 'พนักงานคนนี้ไม่ว่างในเวลานั้น กรุณาเลือกคนอื่น',
    saveFailed: 'เปลี่ยนพนักงานไม่สำเร็จ กรุณาลองอีกครั้ง',
    loadFailed: 'โหลดรายชื่อทีมไม่สำเร็จ กรุณาลองอีกครั้ง',
  },
};

/**
 * Give a booking to another staff member. Back-office only: the database sends
 * customer emails on status/date/time changes, never on a staff change.
 */
export default function ChangeSpecialistModal({ booking, onClose, onChanged }: ChangeSpecialistModalProps) {
  const { businessId } = useTenant();
  const { t } = useAdminText(TEXT);
  const [specialists, setSpecialists] = useState<Specialist[]>([]);
  const [specialistId, setSpecialistId] = useState(booking.specialist_id ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!businessId) return;
    let isCancelled = false;
    supabase.from('specialists').select('id, name').eq('business_id', businessId).eq('is_active', true).order('name')
      .then(({ data, error: loadError }) => {
        if (isCancelled) return;
        if (loadError) {
          console.error('Could not load specialists:', loadError);
          setError(t.loadFailed);
          return;
        }
        setSpecialists((data ?? []) as Specialist[]);
      });
    return () => { isCancelled = true; };
  }, [businessId, t.loadFailed]);

  const save = async () => {
    if (!specialistId) return;
    setIsSaving(true);
    setError(null);
    const { error: saveError } = await supabase.from('bookings').update({ specialist_id: specialistId }).eq('id', booking.id);
    setIsSaving(false);
    if (saveError) {
      console.error('Could not change specialist:', saveError);
      setError(saveError.message.includes('SLOT_UNAVAILABLE') ? t.slotUnavailable : t.saveFailed);
      return;
    }
    onChanged();
  };

  return (
    <div className={ADMIN_MODAL_BACKDROP} role="dialog" aria-modal="true" aria-labelledby="change-staff-title">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <UserRoundCog className="h-5 w-5 text-stone-600" aria-hidden="true" />
            <h2 id="change-staff-title" className="text-lg font-semibold text-[#1A1714]">{t.title}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label={t.close} className="text-stone-400 hover:text-stone-700">
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="mb-4 text-sm text-stone-500">{fillText(t.quietNotice, { name: booking.customer_name })}</p>

        <label htmlFor="change-staff-select" className="block text-sm font-medium text-stone-700">{t.specialist}</label>
        <select
          id="change-staff-select"
          className={`${ADMIN_SELECT} mt-1.5`}
          value={specialistId}
          onChange={(e) => setSpecialistId(e.target.value)}
        >
          {specialists.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>

        {error && <p role="alert" className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-6 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON}>{t.cancel}</button>
          <button
            type="button"
            onClick={save}
            disabled={isSaving || !specialistId || specialistId === booking.specialist_id}
            className={ADMIN_PRIMARY_BUTTON}
          >
            {isSaving ? t.saving : t.save}
          </button>
        </div>
      </div>
    </div>
  );
}

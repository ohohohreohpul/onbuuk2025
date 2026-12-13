import { useState } from 'react';
import { useAdminText } from '../../lib/adminLanguage';
import { saveLegalProfile } from '../../lib/legal/legalApi';
import { parseLegalProfile, validateLegalProfile, type LegalProfile, type LegalProfileError } from '../../lib/legal/legalProfile';
import { ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON } from '../admin/adminUi';
import LegalModalShell from './LegalModalShell';
import LegalProfileForm from './LegalProfileForm';
import { LEGAL_PROFILE_TEXT } from './legalProfileText';

interface LegalProfileModalProps {
  businessId: string;
  initialProfile: LegalProfile;
  onClose: () => void;
  onSaved: (profile: LegalProfile) => void;
}

/** Popup with the questions; saves only complete, valid answers. */
export default function LegalProfileModal({ businessId, initialProfile, onClose, onSaved }: LegalProfileModalProps) {
  const { t } = useAdminText(LEGAL_PROFILE_TEXT);
  const [profile, setProfile] = useState(initialProfile);
  const [errors, setErrors] = useState<LegalProfileError[]>([]);
  const [hasTriedSave, setHasTriedSave] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const change = (next: LegalProfile) => {
    setProfile(next);
    if (hasTriedSave) setErrors(validateLegalProfile(parseLegalProfile(next)));
  };

  const save = async () => {
    const cleaned = parseLegalProfile(profile);
    const found = validateLegalProfile(cleaned);
    setHasTriedSave(true);
    setErrors(found);
    if (found.length > 0) return;

    setIsSaving(true);
    setSaveError(null);
    try {
      await saveLegalProfile(businessId, cleaned);
      onSaved(cleaned);
    } catch {
      setSaveError(t.saveError);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <LegalModalShell
      title={t.title}
      closeLabel={t.cancel}
      onClose={onClose}
      footer={(
        <>
          {(saveError || errors.length > 0) && (
            <p role="alert" className="mr-auto text-sm text-red-700">{saveError ?? t.fixErrors}</p>
          )}
          <button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON}>{t.cancel}</button>
          <button type="button" onClick={save} disabled={isSaving} className={ADMIN_PRIMARY_BUTTON}>
            {isSaving ? t.saving : t.save}
          </button>
        </>
      )}
    >
      <LegalProfileForm profile={profile} errors={errors} onChange={change} />
    </LegalModalShell>
  );
}

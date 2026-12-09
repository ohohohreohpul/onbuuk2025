import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { BOOKING_LANGUAGES, fillText } from '../../lib/bookingLanguage';
import AgencyModal, { fieldInput, fieldLabel, primaryButton, secondaryButton } from './AgencyModal';
import { AGENCY_TEXT } from './agencyText';
import { createClient, type ClientPlan } from './agencyApi';
import PlanChoice from './PlanChoice';

interface NewClientModalProps {
  agencyId: string;
  onClose: () => void;
  onCreated: (businessId: string) => void;
}

const MIN_NAME = 2;
const MAX_NAME = 80;

export default function NewClientModal({ agencyId, onClose, onCreated }: NewClientModalProps) {
  const { t, lang } = useAdminText(AGENCY_TEXT);
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<ClientPlan>('social');
  const [language, setLanguage] = useState<string>(lang === 'th' ? 'de' : lang);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = name.trim();
  const isValid = trimmed.length >= MIN_NAME && trimmed.length <= MAX_NAME;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValid || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      onCreated(await createClient(agencyId, trimmed, plan, language));
    } catch (createError) {
      console.error('Could not create client shop:', createError);
      setError(fillText(t.createFailed, { error: createError instanceof Error ? createError.message : '' }));
      setIsSaving(false);
    }
  };

  return (
    <AgencyModal title={t.newClientTitle} subtitle={t.newClientBody} closeLabel={t.close} onClose={onClose}
      footer={(
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>{t.cancel}</button>
          <button type="submit" form="new-client-form" disabled={!isValid || isSaving} className={primaryButton}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSaving ? t.creating : t.create}
          </button>
        </>
      )}>
      <form id="new-client-form" onSubmit={submit} className="space-y-5">
        <label className="block">
          <span className={fieldLabel}>{t.shopName}</span>
          <input autoFocus value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_NAME}
            placeholder={t.shopNamePlaceholder} className={fieldInput} />
        </label>
        <fieldset>
          <legend className={fieldLabel}>{t.plan}</legend>
          <PlanChoice value={plan} onChange={setPlan} />
        </fieldset>
        <label className="block">
          <span className={fieldLabel}>{t.bookingLanguage}</span>
          <select value={language} onChange={(event) => setLanguage(event.target.value)} className={fieldInput}>
            {BOOKING_LANGUAGES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </form>
    </AgencyModal>
  );
}

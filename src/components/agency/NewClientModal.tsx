import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { BOOKING_LANGUAGES, fillText } from '../../lib/bookingLanguage';
import AgencyModal, { fieldInput, fieldLabel, primaryButton, secondaryButton } from './AgencyModal';
import { useAgencyText } from './useAgencyText';
import type { ClientPlan } from './agencyApi';
import PlanChoice from './PlanChoice';
import { createCustomer } from './backoffice/backofficeApi';
import { useBackofficeText } from './backoffice/useBackofficeText';
import { CustomerFields, NotesField, PackageFields } from './backoffice/ProfileFields';
import { useProfileForm } from './backoffice/useProfileForm';

interface NewClientModalProps {
  agencyId: string;
  isOwner: boolean;
  onClose: () => void;
  onCreated: (businessId: string) => void;
}

const MIN_NAME = 2;
const MAX_NAME = 80;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h3 className="text-sm font-semibold text-[#1A1714]">{title}</h3>
      {children}
    </section>
  );
}

/** New customer: the shop plus its full customer record; the customer number is assigned by the database. */
export default function NewClientModal({ agencyId, isOwner, onClose, onCreated }: NewClientModalProps) {
  const { t, lang } = useAgencyText();
  const { t: bo } = useBackofficeText();
  const [name, setName] = useState('');
  const [plan, setPlan] = useState<ClientPlan>('social');
  const [language, setLanguage] = useState<string>(lang === 'th' ? 'de' : lang);
  const profileForm = useProfileForm(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = name.trim();
  const isNameValid = trimmed.length >= MIN_NAME && trimmed.length <= MAX_NAME;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isNameValid || isSaving) return;
    const profile = profileForm.checkedPayload();
    if (!profile) {
      setError(bo.fixErrors);
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      onCreated(await createCustomer(agencyId, trimmed, plan, language, profile));
    } catch (createError) {
      console.error('Could not create the customer:', createError);
      setError(fillText(t.createFailed, { error: createError instanceof Error ? createError.message : '' }));
      setIsSaving(false);
    }
  };

  return (
    <AgencyModal wide title={bo.newCustomerTitle} subtitle={bo.newCustomerBody} closeLabel={t.close} onClose={onClose}
      footer={(
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>{t.cancel}</button>
          <button type="submit" form="new-client-form" disabled={!isNameValid || isSaving} className={primaryButton}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSaving ? t.creating : t.create}
          </button>
        </>
      )}>
      <form id="new-client-form" onSubmit={submit} noValidate className="space-y-8">
        <Section title={bo.sectionShop}>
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
        </Section>
        <Section title={bo.sectionCustomer}>
          <p className="text-xs text-stone-500">{bo.customerNumber}: {bo.customerNumberAuto}</p>
          <CustomerFields form={profileForm.form} errors={profileForm.errors} onChange={profileForm.update} />
          <NotesField form={profileForm.form} errors={profileForm.errors} onChange={profileForm.update} />
        </Section>
        <Section title={bo.sectionPackage}>
          <PackageFields form={profileForm.form} errors={profileForm.errors} onChange={profileForm.update} isOwner={isOwner} />
        </Section>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </form>
    </AgencyModal>
  );
}

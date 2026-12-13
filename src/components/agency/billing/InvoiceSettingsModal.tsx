import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fillText } from '../../../lib/bookingLanguage';
import AgencyModal, { primaryButton, secondaryButton } from '../AgencyModal';
import { saveInvoiceSettings } from './billingApi';
import { formatInvoiceNumber } from './billingRules';
import InvoiceSettingsFields from './InvoiceSettingsFields';
import type { InvoiceSettings } from './invoiceTypes';
import { formFromSettings, toSettingsPayload, validateSettingsForm, type SettingsField, type SettingsForm } from './settingsForm';
import { useBillingText } from './useBillingText';

interface InvoiceSettingsModalProps {
  agencyId: string;
  settings: InvoiceSettings | null;
  onClose: () => void;
  onSaved: (settings: InvoiceSettings) => void;
}

/** "Rechnungsdaten": who the invoices come from. Only the owner opens it; the database checks that too. */
export default function InvoiceSettingsModal({ agencyId, settings, onClose, onSaved }: InvoiceSettingsModalProps) {
  const { t } = useBillingText();
  const [form, setForm] = useState<SettingsForm>(() => formFromSettings(settings));
  const [isChecked, setIsChecked] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const errors = isChecked ? validateSettingsForm(form) : {};
  const prefix = form.number_prefix.trim().toUpperCase() || 'RE';
  const numberExample = fillText(t.numberPreview, { example: formatInvoiceNumber(prefix, new Date().getFullYear(), 1) });

  const update = (field: SettingsField, value: string) => setForm((current) => ({ ...current, [field]: value }));

  const save = async () => {
    if (isSaving) return;
    setIsChecked(true);
    if (Object.keys(validateSettingsForm(form)).length > 0) {
      setError(t.fixErrors);
      return;
    }
    setIsSaving(true);
    setError(null);
    try {
      onSaved(await saveInvoiceSettings(agencyId, toSettingsPayload(form)));
      onClose();
    } catch (saveError) {
      console.error('Could not save the invoice details:', saveError);
      setError(fillText(t.actionFailed, { error: saveError instanceof Error ? saveError.message : String(saveError) }));
    } finally {
      setIsSaving(false);
    }
  };

  const footer = (
    <>
      <button type="button" onClick={onClose} className={secondaryButton}>{t.cancel}</button>
      <button type="button" onClick={save} disabled={isSaving} className={primaryButton}>
        {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
        {isSaving ? t.saving : t.save}
      </button>
    </>
  );

  return (
    <AgencyModal wide title={t.settingsTitle} subtitle={t.settingsBody} closeLabel={t.close} onClose={onClose} footer={footer}>
      <div className="space-y-5">
        <InvoiceSettingsFields form={form} errors={errors} disabled={isSaving} onChange={update} numberExample={numberExample}
          onSmallBusiness={(value) => setForm((current) => ({ ...current, is_small_business: value }))} />
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </div>
    </AgencyModal>
  );
}

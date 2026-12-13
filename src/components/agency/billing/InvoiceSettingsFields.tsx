import { useId, type HTMLInputTypeAttribute } from 'react';
import { fieldInput, fieldLabel } from '../AgencyModal';
import type { SettingsErrors, SettingsField, SettingsForm } from './settingsForm';
import { useBillingText } from './useBillingText';

interface FieldsProps {
  form: SettingsForm;
  errors: SettingsErrors;
  disabled: boolean;
  onChange: (field: SettingsField, value: string) => void;
}

interface TextFieldProps extends FieldsProps {
  field: SettingsField;
  label: string;
  type?: HTMLInputTypeAttribute;
  inputMode?: 'text' | 'email' | 'tel' | 'decimal' | 'numeric';
  placeholder?: string;
  hint?: string;
  className?: string;
}

function TextField({ form, errors, disabled, onChange, field, label, type = 'text', inputMode, placeholder, hint, className }: TextFieldProps) {
  const { t } = useBillingText();
  const id = useId();
  const error = errors[field];
  const message = error ? t[`err_${error}`] : null;
  return (
    <label className={`block ${className ?? ''}`} htmlFor={id}>
      <span className={fieldLabel}>{label}</span>
      <input id={id} type={type} inputMode={inputMode} value={form[field]} placeholder={placeholder} disabled={disabled}
        onChange={(event) => onChange(field, event.target.value)} aria-invalid={Boolean(message)}
        aria-describedby={message || hint ? `${id}-note` : undefined}
        className={`${fieldInput} disabled:bg-stone-50 disabled:text-stone-500 ${message ? 'border-red-300 focus:border-red-500 focus:ring-red-500/10' : ''}`} />
      {(message || hint) && (
        <span id={`${id}-note`} className={`mt-1.5 block text-xs ${message ? 'text-red-700' : 'text-stone-500'}`}>{message ?? hint}</span>
      )}
    </label>
  );
}

const sectionTitle = 'text-sm font-semibold text-[#1A1714]';

/** Sender, bank account, tax and terms of the agency's invoices. */
export default function InvoiceSettingsFields(props: FieldsProps & { onSmallBusiness: (value: boolean) => void; numberExample: string }) {
  const { t } = useBillingText();
  const { form, disabled, onSmallBusiness, numberExample } = props;
  return (
    <div className="space-y-6">
      <fieldset className="grid gap-4 sm:grid-cols-6">
        <legend className={`${sectionTitle} mb-3`}>{t.sectionSeller}</legend>
        <TextField {...props} field="legal_name" label={t.legalName} placeholder={t.legalNamePlaceholder} className="sm:col-span-6" />
        <TextField {...props} field="street" label={t.street} className="sm:col-span-6" />
        <TextField {...props} field="zip" label={t.zip} inputMode="numeric" className="sm:col-span-2" />
        <TextField {...props} field="city" label={t.city} className="sm:col-span-4" />
        <TextField {...props} field="email" label={t.email} type="email" inputMode="email" className="sm:col-span-3" />
        <TextField {...props} field="phone" label={t.phone} type="tel" inputMode="tel" className="sm:col-span-3" />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-6">
        <legend className={`${sectionTitle} mb-3`}>{t.sectionBank}</legend>
        <TextField {...props} field="iban" label={t.iban} placeholder="DE00 0000 0000 0000 0000 00" className="sm:col-span-6" />
        <TextField {...props} field="bic" label={t.bic} className="sm:col-span-2" />
        <TextField {...props} field="bank_name" label={t.bankName} className="sm:col-span-4" />
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-6">
        <legend className={`${sectionTitle} mb-3`}>{t.sectionTerms}</legend>
        <TextField {...props} field="tax_number" label={t.taxNumber} placeholder="12/345/67890" hint={t.taxHint} className="sm:col-span-3" />
        <TextField {...props} field="vat_id" label={t.vatId} placeholder="DE123456789" className="sm:col-span-3" />
        <label className="flex items-start gap-3 rounded-2xl bg-stone-50 px-4 py-3 sm:col-span-6">
          <input type="checkbox" checked={form.is_small_business} disabled={disabled}
            onChange={(event) => onSmallBusiness(event.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#1A1714] focus:ring-[#1A1714]/20" />
          <span>
            <span className="block text-sm font-semibold text-[#1A1714]">{t.smallBusiness}</span>
            <span className="block text-xs text-stone-500">{t.smallBusinessHint}</span>
          </span>
        </label>
        {!form.is_small_business && (
          <TextField {...props} field="vat_rate" label={t.vatRate} inputMode="decimal" className="sm:col-span-2" />
        )}
        <TextField {...props} field="payment_term_days" label={t.paymentTerm} inputMode="numeric" className="sm:col-span-2" />
        <TextField {...props} field="number_prefix" label={t.numberPrefix} hint={numberExample} className="sm:col-span-2" />
      </fieldset>
    </div>
  );
}

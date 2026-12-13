import { useId, type HTMLInputTypeAttribute } from 'react';
import { fieldInput, fieldLabel } from '../AgencyModal';
import { useBackofficeText } from './useBackofficeText';
import type { ProfileErrors, ProfileField, ProfileForm } from './clientProfile';

type Text = ReturnType<typeof useBackofficeText>['t'];

interface FieldsProps {
  form: ProfileForm;
  errors: ProfileErrors;
  onChange: (field: ProfileField, value: string) => void;
}

interface TextFieldProps extends FieldsProps {
  field: ProfileField;
  label: string;
  type?: HTMLInputTypeAttribute;
  inputMode?: 'text' | 'email' | 'tel' | 'decimal' | 'numeric';
  placeholder?: string;
  hint?: string;
  disabled?: boolean;
  className?: string;
}

const errorText = (t: Text, errors: ProfileErrors, field: ProfileField): string | null => {
  const error = errors[field];
  return error ? t[`err_${error}`] : null;
};

function TextField({ form, errors, onChange, field, label, type = 'text', inputMode, placeholder, hint, disabled, className }: TextFieldProps) {
  const { t } = useBackofficeText();
  const id = useId();
  const message = errorText(t, errors, field);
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

/** Address, contact and tax data of the customer. */
export function CustomerFields(props: FieldsProps) {
  const { t } = useBackofficeText();
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <TextField {...props} field="owner_name" label={t.ownerName} className="sm:col-span-2" />
      <TextField {...props} field="email" label={t.email} type="email" inputMode="email" />
      <TextField {...props} field="phone" label={t.phone} type="tel" inputMode="tel" />
      <TextField {...props} field="street" label={t.street} className="sm:col-span-2" />
      <TextField {...props} field="zip" label={t.zip} />
      <TextField {...props} field="city" label={t.city} />
      <TextField {...props} field="country" label={t.country} />
      <TextField {...props} field="vat_id" label={t.vatId} placeholder="DE123456789" />
      <TextField {...props} field="tax_number" label={t.taxNumber} className="sm:col-span-2" />
    </div>
  );
}

export function NotesField({ form, errors, onChange }: FieldsProps) {
  const { t } = useBackofficeText();
  const id = useId();
  const message = errorText(t, errors, 'notes');
  return (
    <label className="block" htmlFor={id}>
      <span className={fieldLabel}>{t.notes}</span>
      <textarea id={id} rows={3} value={form.notes} onChange={(event) => onChange('notes', event.target.value)}
        aria-invalid={Boolean(message)} className={`${fieldInput} resize-y`} />
      {message && <span className="mt-1.5 block text-xs text-red-700">{message}</span>}
    </label>
  );
}

/** Package name, fees and billing day. Read-only for agency staff (prices are the owner's call). */
export function PackageFields({ isOwner, ...props }: FieldsProps & { isOwner: boolean }) {
  const { t } = useBackofficeText();
  return (
    <div className="space-y-3">
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField {...props} field="package_name" label={t.packageName} placeholder={t.packagePlaceholder}
          disabled={!isOwner} className="sm:col-span-2" />
        <TextField {...props} field="setup_fee" label={t.setupFee} inputMode="decimal" placeholder="0" disabled={!isOwner} />
        <TextField {...props} field="monthly_fee" label={t.monthlyFee} inputMode="decimal" placeholder="0" disabled={!isOwner} />
        <TextField {...props} field="billing_day" label={t.billingDay} type="number" inputMode="numeric"
          hint={t.billingDayHint} disabled={!isOwner} />
      </div>
      {!isOwner && <p className="text-xs text-stone-500">{t.pricesOwnerOnly}</p>}
    </div>
  );
}

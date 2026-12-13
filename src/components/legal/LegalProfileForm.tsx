import { useAdminText } from '../../lib/adminLanguage';
import {
  LEGAL_FORMS, PAYMENT_PROVIDERS, SERVICE_TYPES, needsCommercialRegister,
  type LegalProfile, type LegalProfileError,
} from '../../lib/legal/legalProfile';
import { PAYMENT_PROVIDER_DETAILS } from '../../lib/legal/templates/parts';
import { CheckboxField, ChoiceChips, FormSection, NumberField, SelectField, TextField } from './LegalFormFields';
import { LEGAL_PROFILE_TEXT } from './legalProfileText';

const MAX_CANCELLATION_HOURS = 168;
const MAX_FEE_PERCENT = 100;

interface LegalProfileFormProps {
  profile: LegalProfile;
  errors: readonly LegalProfileError[];
  onChange: (profile: LegalProfile) => void;
}

/** The questions behind the legal texts. Pure form: every change returns a new profile. */
export default function LegalProfileForm({ profile, errors, onChange }: LegalProfileFormProps) {
  const { t } = useAdminText(LEGAL_PROFILE_TEXT);
  const set = <K extends keyof LegalProfile>(key: K) => (value: LegalProfile[K]) => onChange({ ...profile, [key]: value });
  const errorFor = (field: LegalProfileError) => (errors.includes(field) ? t[`error_${field}`] : undefined);
  const withOptional = (label: string) => `${label} (${t.optional})`;
  const isRegisterRequired = needsCommercialRegister(profile.legalForm);

  return (
    <div className="space-y-7">
      <FormSection title={t.sectionCompany}>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={t.companyName} value={profile.companyName} onChange={set('companyName')} error={errorFor('companyName')} maxLength={120} />
          <SelectField label={t.legalForm} value={profile.legalForm} onChange={set('legalForm')}
            options={LEGAL_FORMS.map((form) => ({ value: form, label: t[`form_${form}`] }))} />
          <TextField label={t.ownerName} value={profile.ownerName} onChange={set('ownerName')} error={errorFor('ownerName')} maxLength={160} />
          <TextField label={t.street} value={profile.street} onChange={set('street')} error={errorFor('street')} maxLength={120} />
          <TextField label={t.postalCode} value={profile.postalCode} onChange={set('postalCode')} error={errorFor('postalCode')} inputMode="numeric" maxLength={5} />
          <TextField label={t.city} value={profile.city} onChange={set('city')} error={errorFor('city')} maxLength={80} />
        </div>
      </FormSection>

      <FormSection title={t.sectionContact}>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={t.email} type="email" value={profile.email} onChange={set('email')} error={errorFor('email')} maxLength={160} />
          <TextField label={withOptional(t.phone)} type="tel" value={profile.phone} onChange={set('phone')} maxLength={40} />
        </div>
      </FormSection>

      <FormSection title={t.sectionRegister}>
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField label={isRegisterRequired ? t.registerCourt : withOptional(t.registerCourt)} value={profile.registerCourt}
            onChange={set('registerCourt')} error={errorFor('register')} maxLength={80} />
          <TextField label={isRegisterRequired ? t.registerNumber : withOptional(t.registerNumber)} value={profile.registerNumber}
            onChange={set('registerNumber')} maxLength={40} />
          <TextField label={withOptional(t.vatId)} value={profile.vatId} onChange={set('vatId')} error={errorFor('vatId')} maxLength={14} />
          <TextField label={withOptional(t.supervisoryAuthority)} value={profile.supervisoryAuthority} onChange={set('supervisoryAuthority')}
            hint={t.supervisoryHint} maxLength={300} />
        </div>
        <TextField label={withOptional(t.professionalInfo)} value={profile.professionalInfo} onChange={set('professionalInfo')} maxLength={600} isMultiline />
      </FormSection>

      <FormSection title={t.sectionServices}>
        <ChoiceChips label={t.sectionServices} selected={profile.services} onChange={set('services')} error={errorFor('services')}
          options={SERVICE_TYPES.map((service) => ({ value: service, label: t[`service_${service}`] }))} />
        <CheckboxField label={t.asksHealthInfo} isChecked={profile.asksHealthInfo} onChange={set('asksHealthInfo')} />
      </FormSection>

      <FormSection title={t.sectionPayments}>
        <CheckboxField label={t.hasOnlinePayment} isChecked={profile.hasOnlinePayment} onChange={set('hasOnlinePayment')} />
        {profile.hasOnlinePayment && (
          <ChoiceChips label={t.hasOnlinePayment} selected={profile.paymentProviders} onChange={set('paymentProviders')}
            error={errorFor('paymentProviders')}
            options={PAYMENT_PROVIDERS.map((provider) => ({ value: provider, label: PAYMENT_PROVIDER_DETAILS[provider].name }))} />
        )}
        <CheckboxField label={t.sellsVouchers} isChecked={profile.sellsVouchers} onChange={set('sellsVouchers')} />
        <CheckboxField label={t.sendsNewsletter} isChecked={profile.sendsNewsletter} onChange={set('sendsNewsletter')} />
        <TextField label={withOptional(t.bookingSystemProvider)} value={profile.bookingSystemProvider} onChange={set('bookingSystemProvider')}
          hint={t.bookingSystemHint} maxLength={300} />
      </FormSection>

      <FormSection title={t.sectionCancellation}>
        <div className="grid gap-3 sm:grid-cols-2">
          <NumberField label={t.freeCancellationHours} value={profile.freeCancellationHours} min={0} max={MAX_CANCELLATION_HOURS}
            onChange={set('freeCancellationHours')} />
          <NumberField label={t.lateCancellationFeePercent} value={profile.lateCancellationFeePercent} min={0} max={MAX_FEE_PERCENT}
            onChange={set('lateCancellationFeePercent')} hint={t.feeHint} />
        </div>
      </FormSection>
    </div>
  );
}

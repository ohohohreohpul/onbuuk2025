/**
 * Customer record of an agency client shop (agency_client_profiles), the form the
 * portal edits it with, and the checks that mirror agency_save_client_profile.
 */

export type ClientStatus = 'active' | 'suspended' | 'cancelled';

export interface ClientProfile {
  business_id: string;
  customer_number: number;
  customer_label: string;
  owner_name: string | null;
  email: string | null;
  phone: string | null;
  street: string | null;
  zip: string | null;
  city: string | null;
  country: string;
  tax_number: string | null;
  vat_id: string | null;
  package_name: string | null;
  setup_fee_cents: number;
  monthly_fee_cents: number;
  billing_day: number;
  status: ClientStatus;
  status_changed_at: string;
  owner_invited_at: string | null;
  notes: string | null;
  /** When the record was created; billing periods that started earlier are not billed. */
  created_at?: string;
}

/** What the inputs hold: strings, amounts in euros as typed ("49,90"). */
export interface ProfileForm {
  owner_name: string;
  email: string;
  phone: string;
  street: string;
  zip: string;
  city: string;
  country: string;
  tax_number: string;
  vat_id: string;
  package_name: string;
  setup_fee: string;
  monthly_fee: string;
  billing_day: string;
  notes: string;
}

export type ProfileField = keyof ProfileForm;
export type ProfileError = 'email' | 'phone' | 'country' | 'vat_id' | 'amount' | 'billing_day' | 'too_long';
export type ProfileErrors = Partial<Record<ProfileField, ProfileError>>;

/** Body for agency_save_client_profile / agency_create_customer. */
export interface ProfilePayload {
  owner_name: string;
  email: string;
  phone: string;
  street: string;
  zip: string;
  city: string;
  country: string;
  tax_number: string;
  vat_id: string;
  package_name: string;
  setup_fee_cents: number;
  monthly_fee_cents: number;
  billing_day: number;
  notes: string;
}

export const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_PATTERN = /^[0-9+()/ .-]{5,30}$/;
const COUNTRY_PATTERN = /^[A-Z]{2}$/;
const VAT_PATTERN = /^[A-Z]{2}[0-9A-Z]{2,13}$/;
const EURO_PATTERN = /^\d{1,6}([.,]\d{1,2})?$/;
const MAX_CENTS = 10_000_000;
const MIN_BILLING_DAY = 1;
const MAX_BILLING_DAY = 28;

/** Same limits as the table's CHECKs. */
const MAX_LENGTH: Partial<Record<ProfileField, number>> = {
  owner_name: 120, email: 254, street: 120, zip: 12, city: 80, tax_number: 30, package_name: 80, notes: 2000,
};

export const EMPTY_PROFILE_FORM: ProfileForm = {
  owner_name: '', email: '', phone: '', street: '', zip: '', city: '', country: 'DE',
  tax_number: '', vat_id: '', package_name: '', setup_fee: '', monthly_fee: '', billing_day: '1', notes: '',
};

/** "de 123.456-789" -> "DE123456789". */
export const normalizeVatId = (value: string): string => value.replace(/[\s.-]/g, '').toUpperCase();

/** "49,90" or "49.9" -> 4990; null when not a valid amount. Empty means 0. */
export function parseEuroToCents(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return 0;
  if (!EURO_PATTERN.test(trimmed)) return null;
  const cents = Math.round(Number(trimmed.replace(',', '.')) * 100);
  return cents <= MAX_CENTS ? cents : null;
}

/** 4990 -> "49,90", 4900 -> "49", 0 -> "" (an empty input). */
export function centsToEuroInput(cents: number): string {
  if (!cents) return '';
  const euros = Math.floor(cents / 100);
  const rest = cents % 100;
  return rest === 0 ? String(euros) : `${euros},${String(rest).padStart(2, '0')}`;
}

export function formFromProfile(profile: ClientProfile | null): ProfileForm {
  if (!profile) return EMPTY_PROFILE_FORM;
  return {
    owner_name: profile.owner_name ?? '',
    email: profile.email ?? '',
    phone: profile.phone ?? '',
    street: profile.street ?? '',
    zip: profile.zip ?? '',
    city: profile.city ?? '',
    country: profile.country || 'DE',
    tax_number: profile.tax_number ?? '',
    vat_id: profile.vat_id ?? '',
    package_name: profile.package_name ?? '',
    setup_fee: centsToEuroInput(profile.setup_fee_cents),
    monthly_fee: centsToEuroInput(profile.monthly_fee_cents),
    billing_day: String(profile.billing_day || MIN_BILLING_DAY),
    notes: profile.notes ?? '',
  };
}

function fieldError(field: ProfileField, raw: string): ProfileError | null {
  const value = raw.trim();
  const maxLength = MAX_LENGTH[field];
  if (maxLength !== undefined && value.length > maxLength) return 'too_long';
  if (value === '') return field === 'country' ? 'country' : null;
  switch (field) {
    case 'email': return EMAIL_PATTERN.test(value) ? null : 'email';
    case 'phone': return PHONE_PATTERN.test(value) ? null : 'phone';
    case 'country': return COUNTRY_PATTERN.test(value.toUpperCase()) ? null : 'country';
    case 'vat_id': return VAT_PATTERN.test(normalizeVatId(value)) ? null : 'vat_id';
    case 'setup_fee':
    case 'monthly_fee': return parseEuroToCents(value) === null ? 'amount' : null;
    case 'billing_day': {
      const day = Number(value);
      return Number.isInteger(day) && day >= MIN_BILLING_DAY && day <= MAX_BILLING_DAY ? null : 'billing_day';
    }
    default: return null;
  }
}

export function validateProfileForm(form: ProfileForm): ProfileErrors {
  return (Object.keys(form) as ProfileField[]).reduce<ProfileErrors>((errors, field) => {
    const error = fieldError(field, form[field]);
    return error ? { ...errors, [field]: error } : errors;
  }, {});
}

export const hasErrors = (errors: ProfileErrors): boolean => Object.keys(errors).length > 0;

/** Only call with a form that validateProfileForm accepted. */
export function toProfilePayload(form: ProfileForm): ProfilePayload {
  return {
    owner_name: form.owner_name.trim(),
    email: form.email.trim().toLowerCase(),
    phone: form.phone.trim(),
    street: form.street.trim(),
    zip: form.zip.trim(),
    city: form.city.trim(),
    country: form.country.trim().toUpperCase(),
    tax_number: form.tax_number.trim(),
    vat_id: normalizeVatId(form.vat_id),
    package_name: form.package_name.trim(),
    setup_fee_cents: parseEuroToCents(form.setup_fee) ?? 0,
    monthly_fee_cents: parseEuroToCents(form.monthly_fee) ?? 0,
    billing_day: Number(form.billing_day.trim() || MIN_BILLING_DAY),
    notes: form.notes.trim(),
  };
}

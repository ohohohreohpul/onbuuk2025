/**
 * The invoice details form ("Rechnungsdaten") and the checks that mirror
 * agency_save_invoice_settings, so mistakes show at the field before saving.
 */
import { EMAIL_PATTERN, normalizeVatId } from '../backoffice/clientProfile';
import type { InvoiceSettings } from './invoiceTypes';

export interface SettingsForm {
  legal_name: string;
  street: string;
  zip: string;
  city: string;
  tax_number: string;
  vat_id: string;
  email: string;
  phone: string;
  iban: string;
  bic: string;
  bank_name: string;
  is_small_business: boolean;
  /** Percent as typed, e.g. "19" or "7". */
  vat_rate: string;
  payment_term_days: string;
  number_prefix: string;
}

export type SettingsField = Exclude<keyof SettingsForm, 'is_small_business'>;
export type SettingsError = 'required' | 'zip' | 'tax_number' | 'vat_id' | 'tax_id_missing' | 'email' | 'phone'
  | 'iban' | 'bic' | 'vat_rate' | 'payment_term' | 'prefix' | 'too_long';
export type SettingsErrors = Partial<Record<SettingsField, SettingsError>>;

/** Body for agency_save_invoice_settings. */
export interface SettingsPayload {
  legal_name: string;
  street: string;
  zip: string;
  city: string;
  tax_number: string;
  vat_id: string;
  email: string;
  phone: string;
  iban: string;
  bic: string;
  bank_name: string;
  is_small_business: boolean;
  vat_rate_bps: number;
  payment_term_days: number;
  number_prefix: string;
}

const ZIP_PATTERN = /^[0-9]{5}$/;
const TAX_NUMBER_PATTERN = /^[0-9][0-9 /]{6,18}[0-9]$/;
const VAT_PATTERN = /^[A-Z]{2}[0-9A-Z]{2,13}$/;
const PHONE_PATTERN = /^[0-9+()/ .-]{5,30}$/;
const IBAN_PATTERN = /^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$/;
const BIC_PATTERN = /^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
const PREFIX_PATTERN = /^[A-Z0-9]{1,10}$/;
const PERCENT_PATTERN = /^\d{1,2}([.,]\d{1,2})?$/;
const DE_IBAN_LENGTH = 22;
const MAX_VAT_BPS = 2500;
const MAX_TERM_DAYS = 90;
const IBAN_MODULUS = 97;
const LETTER_OFFSET = 55; // 'A' -> 10

const MAX_LENGTH: Partial<Record<SettingsField, number>> = {
  legal_name: 120, street: 120, city: 80, tax_number: 30, email: 254, bank_name: 80,
};
const REQUIRED: readonly SettingsField[] = ['legal_name', 'street', 'zip', 'city', 'iban'];

export const DEFAULT_SETTINGS_FORM: SettingsForm = {
  legal_name: '', street: '', zip: '', city: '', tax_number: '', vat_id: '', email: '', phone: '',
  iban: '', bic: '', bank_name: '', is_small_business: false, vat_rate: '19', payment_term_days: '14', number_prefix: 'RE',
};

export const compact = (value: string): string => value.replace(/\s/g, '').toUpperCase();

/** ISO 13616 mod-97 check; German IBANs have 22 characters. */
export function isValidIban(value: string): boolean {
  const iban = compact(value);
  if (!IBAN_PATTERN.test(iban)) return false;
  if (iban.startsWith('DE') && iban.length !== DE_IBAN_LENGTH) return false;
  const digits = `${iban.slice(4)}${iban.slice(0, 4)}`
    .split('')
    .map((char) => (/[A-Z]/.test(char) ? String(char.charCodeAt(0) - LETTER_OFFSET) : char))
    .join('');
  return digits.split('').reduce((rest, digit) => (rest * 10 + Number(digit)) % IBAN_MODULUS, 0) === 1;
}

/** "19" -> 1900, "7,5" -> 750; null when not a rate from 0 to 25 %. */
export function percentToBps(value: string): number | null {
  const trimmed = value.trim();
  if (!PERCENT_PATTERN.test(trimmed)) return null;
  const bps = Math.round(Number(trimmed.replace(',', '.')) * 100);
  return bps <= MAX_VAT_BPS ? bps : null;
}

/** 1900 -> "19", 750 -> "7,5". */
export const bpsToPercent = (bps: number): string => String(bps / 100).replace('.', ',');

function termDays(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,2}$/.test(trimmed)) return null;
  const days = Number(trimmed);
  return days <= MAX_TERM_DAYS ? days : null;
}

function fieldError(field: SettingsField, raw: string): SettingsError | null {
  const value = raw.trim();
  const maxLength = MAX_LENGTH[field];
  if (maxLength !== undefined && value.length > maxLength) return 'too_long';
  if (value === '') return REQUIRED.includes(field) ? 'required' : null;
  switch (field) {
    case 'legal_name': return value.length >= 2 ? null : 'required';
    case 'zip': return ZIP_PATTERN.test(value) ? null : 'zip';
    case 'tax_number': return TAX_NUMBER_PATTERN.test(value) ? null : 'tax_number';
    case 'vat_id': return VAT_PATTERN.test(normalizeVatId(value)) ? null : 'vat_id';
    case 'email': return EMAIL_PATTERN.test(value) ? null : 'email';
    case 'phone': return PHONE_PATTERN.test(value) ? null : 'phone';
    case 'iban': return isValidIban(value) ? null : 'iban';
    case 'bic': return BIC_PATTERN.test(compact(value)) ? null : 'bic';
    case 'vat_rate': return percentToBps(value) === null ? 'vat_rate' : null;
    case 'payment_term_days': return termDays(value) === null ? 'payment_term' : null;
    case 'number_prefix': return PREFIX_PATTERN.test(value.toUpperCase()) ? null : 'prefix';
    default: return null;
  }
}

export function validateSettingsForm(form: SettingsForm): SettingsErrors {
  const fields = (Object.keys(form) as (keyof SettingsForm)[]).filter((key): key is SettingsField => key !== 'is_small_business');
  const errors = fields.reduce<SettingsErrors>((found, field) => {
    const error = fieldError(field, form[field]);
    return error ? { ...found, [field]: error } : found;
  }, {});
  // § 14 UStG: Steuernummer or USt-IdNr.
  const hasTaxId = form.tax_number.trim() !== '' || form.vat_id.trim() !== '';
  return hasTaxId || errors.tax_number ? errors : { ...errors, tax_number: 'tax_id_missing' };
}

export function formFromSettings(settings: InvoiceSettings | null): SettingsForm {
  if (!settings) return DEFAULT_SETTINGS_FORM;
  return {
    legal_name: settings.legal_name, street: settings.street, zip: settings.zip, city: settings.city,
    tax_number: settings.tax_number ?? '', vat_id: settings.vat_id ?? '', email: settings.email ?? '',
    phone: settings.phone ?? '', iban: settings.iban, bic: settings.bic ?? '', bank_name: settings.bank_name ?? '',
    is_small_business: settings.is_small_business, vat_rate: bpsToPercent(settings.vat_rate_bps),
    payment_term_days: String(settings.payment_term_days), number_prefix: settings.number_prefix,
  };
}

/** Only call with a form that validateSettingsForm accepted. */
export function toSettingsPayload(form: SettingsForm): SettingsPayload {
  return {
    legal_name: form.legal_name.trim(), street: form.street.trim(), zip: form.zip.trim(), city: form.city.trim(),
    tax_number: form.tax_number.trim(), vat_id: normalizeVatId(form.vat_id), email: form.email.trim().toLowerCase(),
    phone: form.phone.trim(), iban: compact(form.iban), bic: compact(form.bic), bank_name: form.bank_name.trim(),
    is_small_business: form.is_small_business, vat_rate_bps: percentToBps(form.vat_rate) ?? 0,
    payment_term_days: termDays(form.payment_term_days) ?? 0, number_prefix: form.number_prefix.trim().toUpperCase(),
  };
}

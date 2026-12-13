/**
 * The shop's answers for the Rechtstexte app (stored in legal_profiles.answers).
 * Everything coming from the database or the form goes through parseLegalProfile /
 * validateLegalProfile before a template sees it.
 */

export const LEGAL_KINDS = ['impressum', 'datenschutz', 'agb', 'widerruf'] as const;
export type LegalKind = (typeof LEGAL_KINDS)[number];

export const LEGAL_FORMS = ['einzelunternehmen', 'gbr', 'ug', 'gmbh', 'ek'] as const;
export type LegalForm = (typeof LEGAL_FORMS)[number];

export const SERVICE_TYPES = ['massage', 'wellness', 'kosmetik', 'nails', 'hair', 'hair_removal'] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export const PAYMENT_PROVIDERS = ['stripe', 'paypal'] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export interface LegalProfile {
  companyName: string;
  legalForm: LegalForm;
  ownerName: string;
  street: string;
  postalCode: string;
  city: string;
  email: string;
  phone: string;
  registerCourt: string;
  registerNumber: string;
  vatId: string;
  supervisoryAuthority: string;
  professionalInfo: string;
  services: readonly ServiceType[];
  asksHealthInfo: boolean;
  hasOnlinePayment: boolean;
  paymentProviders: readonly PaymentProvider[];
  sellsVouchers: boolean;
  sendsNewsletter: boolean;
  bookingSystemProvider: string;
  freeCancellationHours: number;
  lateCancellationFeePercent: number;
}

export const EMPTY_LEGAL_PROFILE: LegalProfile = {
  companyName: '',
  legalForm: 'einzelunternehmen',
  ownerName: '',
  street: '',
  postalCode: '',
  city: '',
  email: '',
  phone: '',
  registerCourt: '',
  registerNumber: '',
  vatId: '',
  supervisoryAuthority: '',
  professionalInfo: '',
  services: ['massage'],
  asksHealthInfo: true,
  hasOnlinePayment: false,
  paymentProviders: [],
  sellsVouchers: false,
  sendsNewsletter: false,
  bookingSystemProvider: '',
  freeCancellationHours: 24,
  lateCancellationFeePercent: 0,
};

/** Text fields and their maximum length. */
const TEXT_LIMITS: Readonly<Record<string, number>> = {
  companyName: 120, ownerName: 160, street: 120, postalCode: 5, city: 80, email: 160, phone: 40,
  registerCourt: 80, registerNumber: 40, vatId: 14, supervisoryAuthority: 300, professionalInfo: 600,
  bookingSystemProvider: 300,
};

const MAX_CANCELLATION_HOURS = 168;
const MAX_FEE_PERCENT = 100;

const asText = (value: unknown, max: number): string =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';

const asBoolean = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

const asInteger = (value: unknown, fallback: number, max: number): number => {
  const number = typeof value === 'number' ? value : Number.NaN;
  return Number.isFinite(number) ? Math.min(max, Math.max(0, Math.round(number))) : fallback;
};

function asOneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return options.includes(value as T) ? (value as T) : fallback;
}

function asListOf<T extends string>(value: unknown, options: readonly T[]): T[] {
  if (!Array.isArray(value)) return [];
  return options.filter((option) => value.includes(option));
}

/** Turns stored or untrusted data into a complete profile; unknown values fall back to defaults. */
export function parseLegalProfile(raw: unknown): LegalProfile {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const text = (key: keyof LegalProfile) => asText(source[key], TEXT_LIMITS[key] ?? 0);
  return {
    companyName: text('companyName'),
    legalForm: asOneOf(source.legalForm, LEGAL_FORMS, EMPTY_LEGAL_PROFILE.legalForm),
    ownerName: text('ownerName'),
    street: text('street'),
    postalCode: text('postalCode'),
    city: text('city'),
    email: text('email'),
    phone: text('phone'),
    registerCourt: text('registerCourt'),
    registerNumber: text('registerNumber'),
    vatId: text('vatId').replace(/\s+/g, '').toUpperCase(),
    supervisoryAuthority: text('supervisoryAuthority'),
    professionalInfo: text('professionalInfo'),
    services: asListOf(source.services, SERVICE_TYPES),
    asksHealthInfo: asBoolean(source.asksHealthInfo, EMPTY_LEGAL_PROFILE.asksHealthInfo),
    hasOnlinePayment: asBoolean(source.hasOnlinePayment, false),
    paymentProviders: asListOf(source.paymentProviders, PAYMENT_PROVIDERS),
    sellsVouchers: asBoolean(source.sellsVouchers, false),
    sendsNewsletter: asBoolean(source.sendsNewsletter, false),
    bookingSystemProvider: text('bookingSystemProvider'),
    freeCancellationHours: asInteger(source.freeCancellationHours, EMPTY_LEGAL_PROFILE.freeCancellationHours, MAX_CANCELLATION_HOURS),
    lateCancellationFeePercent: asInteger(source.lateCancellationFeePercent, 0, MAX_FEE_PERCENT),
  };
}

export type LegalProfileError =
  | 'companyName' | 'ownerName' | 'street' | 'postalCode' | 'city' | 'email'
  | 'register' | 'vatId' | 'services' | 'paymentProviders';

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const POSTAL_CODE_PATTERN = /^\d{5}$/;
const VAT_ID_PATTERN = /^DE\d{9}$/;

export const needsCommercialRegister = (form: LegalForm): boolean =>
  form === 'ug' || form === 'gmbh' || form === 'ek';

/** Fields that stop the texts from being generated; empty list = ready. */
export function validateLegalProfile(profile: LegalProfile): LegalProfileError[] {
  const checks: ReadonlyArray<[LegalProfileError, boolean]> = [
    ['companyName', profile.companyName.length >= 2],
    ['ownerName', profile.ownerName.length >= 3],
    ['street', profile.street.length >= 3],
    ['postalCode', POSTAL_CODE_PATTERN.test(profile.postalCode)],
    ['city', profile.city.length >= 2],
    ['email', EMAIL_PATTERN.test(profile.email)],
    ['register', !needsCommercialRegister(profile.legalForm) || (profile.registerCourt.length > 1 && profile.registerNumber.length > 1)],
    ['vatId', profile.vatId === '' || VAT_ID_PATTERN.test(profile.vatId)],
    ['services', profile.services.length > 0],
    ['paymentProviders', !profile.hasOnlinePayment || profile.paymentProviders.length > 0],
  ];
  return checks.filter(([, isValid]) => !isValid).map(([field]) => field);
}

/** Widerrufsbelehrung is needed once consumers pay or buy vouchers online (Fernabsatz). */
export function relevantLegalKinds(profile: LegalProfile): LegalKind[] {
  const needsWithdrawal = profile.hasOnlinePayment || profile.sellsVouchers;
  return LEGAL_KINDS.filter((kind) => kind !== 'widerruf' || needsWithdrawal);
}

export const isLegalKind = (value: unknown): value is LegalKind =>
  LEGAL_KINDS.includes(value as LegalKind);

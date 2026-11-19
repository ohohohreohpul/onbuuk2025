import type { AgencyBranding } from './agencyApi';

/** Form values are plain strings; empty optional fields are saved as null. Mirrors the agencies table checks. */
export interface BrandingForm {
  name: string;
  logo_url: string;
  favicon_url: string;
  primary_color: string;
  sender_name: string;
  support_email: string;
  terms_url: string;
  privacy_url: string;
}

export type BrandingError = 'name' | 'url' | 'email' | 'color';

const HEX = /^#[0-9A-Fa-f]{6}$/;
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const URL_FIELDS = ['logo_url', 'favicon_url', 'terms_url', 'privacy_url'] as const;
const NAME_MIN = 2;
const NAME_MAX = 80;

export function brandingErrors(form: BrandingForm): Partial<Record<keyof BrandingForm, BrandingError>> {
  const errors: Partial<Record<keyof BrandingForm, BrandingError>> = {};
  const name = form.name.trim();
  if (name.length < NAME_MIN || name.length > NAME_MAX) errors.name = 'name';
  const sender = form.sender_name.trim();
  if (sender && (sender.length < NAME_MIN || sender.length > NAME_MAX)) errors.sender_name = 'name';
  if (!HEX.test(form.primary_color.trim())) errors.primary_color = 'color';
  const email = form.support_email.trim();
  if (email && !EMAIL.test(email)) errors.support_email = 'email';
  for (const key of URL_FIELDS) {
    const value = form[key].trim();
    if (value && !value.startsWith('https://')) errors[key] = 'url';
  }
  return errors;
}

const orNull = (value: string): string | null => value.trim() || null;

export function toBranding(form: BrandingForm): AgencyBranding {
  return {
    name: form.name.trim(),
    logo_url: orNull(form.logo_url),
    favicon_url: orNull(form.favicon_url),
    primary_color: form.primary_color.trim(),
    sender_name: orNull(form.sender_name),
    support_email: orNull(form.support_email),
    terms_url: orNull(form.terms_url),
    privacy_url: orNull(form.privacy_url),
  };
}

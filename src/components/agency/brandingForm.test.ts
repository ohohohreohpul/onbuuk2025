import { describe, expect, it } from 'vitest';
import { brandingErrors, toBranding, type BrandingForm } from './brandingForm';

const form = (overrides: Partial<BrandingForm> = {}): BrandingForm => ({
  name: 'Glow Partners',
  logo_url: '',
  favicon_url: '',
  primary_color: '#0F766E',
  sender_name: '',
  support_email: '',
  terms_url: '',
  privacy_url: '',
  ...overrides,
});

describe('brandingErrors', () => {
  it('accepts a minimal brand', () => {
    expect(brandingErrors(form())).toEqual({});
  });

  it('flags plain-http links, bad emails, bad colours and too-short names', () => {
    expect(brandingErrors(form({
      name: 'G',
      logo_url: 'http://glow.de/logo.png',
      support_email: 'help@',
      primary_color: 'teal',
    }))).toEqual({ name: 'name', logo_url: 'url', support_email: 'email', primary_color: 'color' });
  });
});

describe('toBranding', () => {
  it('trims values and saves empty optional fields as null', () => {
    expect(toBranding(form({ name: '  Glow  ', support_email: ' hi@glow.de ', logo_url: '  ' }))).toEqual({
      name: 'Glow',
      logo_url: null,
      favicon_url: null,
      primary_color: '#0F766E',
      sender_name: null,
      support_email: 'hi@glow.de',
      terms_url: null,
      privacy_url: null,
    });
  });
});

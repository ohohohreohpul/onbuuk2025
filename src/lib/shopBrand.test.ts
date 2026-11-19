import { describe, expect, it, vi } from 'vitest';

vi.mock('./supabase', () => ({ supabase: {} }));
import { brandIconDataUrl, brandInitials, brandPageDefaults, type ShopBrand } from './shopBrand';

const brand: ShopBrand = {
  agency_id: 'a', name: 'Glow Partners', logo_url: null, favicon_url: null, primary_color: '#0F766E',
  support_email: null, sender_name: 'Glow Partners', terms_url: null, privacy_url: null,
};

describe('shop brand', () => {
  it('makes initials from one or more words', () => {
    expect(brandInitials('Glow Partners')).toBe('GP');
    expect(brandInitials('Glow')).toBe('GL');
  });

  it('never falls back to Zenno for page defaults', () => {
    const defaults = brandPageDefaults(brand, 'Lotus Massage');
    expect(defaults.title).toBe('Lotus Massage');
    expect(defaults.description).toBe('Lotus Massage · Glow Partners');
    expect(defaults.favicon.startsWith('data:image/svg+xml,')).toBe(true);
    expect(JSON.stringify(defaults)).not.toMatch(/zenno/i);
  });

  it('prefers the favicon, then the logo, for the tab icon', () => {
    expect(brandPageDefaults({ ...brand, logo_url: 'https://glow.de/l.png' }, null).favicon).toBe('https://glow.de/l.png');
    expect(brandPageDefaults({ ...brand, favicon_url: 'https://glow.de/f.png', logo_url: 'https://glow.de/l.png' }, null).favicon).toBe('https://glow.de/f.png');
  });

  it('keeps only safe characters in the generated icon', () => {
    expect(decodeURIComponent(brandIconDataUrl({ name: '<b> x', primary_color: '#000000' }))).not.toContain('<b>');
  });
});

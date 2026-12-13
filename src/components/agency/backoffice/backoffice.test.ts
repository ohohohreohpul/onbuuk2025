import { describe, expect, it } from 'vitest';
import {
  EMPTY_PROFILE_FORM, centsToEuroInput, formFromProfile, hasErrors, normalizeVatId, parseEuroToCents,
  toProfilePayload, validateProfileForm, type ClientProfile,
} from './clientProfile';
import { clientStatusOf, countByStatus, filterClientsByStatus } from './clientStatus';
import { setupChecklist, setupProgress } from './setupChecklist';
import { customerDataText, formatCustomerNumber } from './customerDataText';

const profile: ClientProfile = {
  business_id: 'b1', customer_number: 7, customer_label: 'K-0007', owner_name: 'Anna Lotus',
  email: 'anna@lotus.de', phone: '+49 40 123456', street: 'Hauptstr. 1', zip: '22765', city: 'Hamburg',
  country: 'DE', tax_number: '', vat_id: 'DE123456789', package_name: 'Start', setup_fee_cents: 19_900,
  monthly_fee_cents: 4_990, billing_day: 15, status: 'active', status_changed_at: '2026-12-13T00:00:00Z',
  owner_invited_at: null, notes: null,
};

describe('formatCustomerNumber', () => {
  it('pads to four digits', () => {
    expect(formatCustomerNumber(1)).toBe('K-0001');
    expect(formatCustomerNumber(42)).toBe('K-0042');
  });

  it('keeps every digit above 9999', () => {
    expect(formatCustomerNumber(12345)).toBe('K-12345');
  });
});

describe('euro amounts', () => {
  it('parses German and English decimals into cents', () => {
    expect(parseEuroToCents('49,90')).toBe(4990);
    expect(parseEuroToCents('49.9')).toBe(4990);
    expect(parseEuroToCents('199')).toBe(19900);
    expect(parseEuroToCents('')).toBe(0);
  });

  it('rejects negative, malformed and huge amounts', () => {
    expect(parseEuroToCents('-5')).toBeNull();
    expect(parseEuroToCents('12,345')).toBeNull();
    expect(parseEuroToCents('abc')).toBeNull();
    expect(parseEuroToCents('100001')).toBeNull();
  });

  it('turns cents back into what the input shows', () => {
    expect(centsToEuroInput(4990)).toBe('49,90');
    expect(centsToEuroInput(4900)).toBe('49');
    expect(centsToEuroInput(5)).toBe('0,05');
    expect(centsToEuroInput(0)).toBe('');
  });
});

describe('validateProfileForm', () => {
  it('accepts an empty record (only the country is preset)', () => {
    expect(hasErrors(validateProfileForm(EMPTY_PROFILE_FORM))).toBe(false);
  });

  it('flags a bad email, VAT ID, phone, amount and billing day', () => {
    const errors = validateProfileForm({
      ...EMPTY_PROFILE_FORM, email: 'anna@', vat_id: 'X1', phone: 'call me', monthly_fee: '-1', billing_day: '29',
    });
    expect(errors).toEqual({ email: 'email', vat_id: 'vat_id', phone: 'phone', monthly_fee: 'amount', billing_day: 'billing_day' });
  });

  it('needs a two-letter country', () => {
    expect(validateProfileForm({ ...EMPTY_PROFILE_FORM, country: '' }).country).toBe('country');
    expect(validateProfileForm({ ...EMPTY_PROFILE_FORM, country: 'Deutschland' }).country).toBe('country');
    expect(validateProfileForm({ ...EMPTY_PROFILE_FORM, country: 'at' }).country).toBeUndefined();
  });

  it('accepts VAT IDs with spaces and dots', () => {
    expect(normalizeVatId('de 123.456-789')).toBe('DE123456789');
    expect(validateProfileForm({ ...EMPTY_PROFILE_FORM, vat_id: 'de 123 456 789' }).vat_id).toBeUndefined();
  });

  it('limits text length like the database', () => {
    expect(validateProfileForm({ ...EMPTY_PROFILE_FORM, city: 'x'.repeat(81) }).city).toBe('too_long');
  });
});

describe('profile form round trip', () => {
  it('builds the payload the RPC expects without touching the form', () => {
    const form = formFromProfile(profile);
    const payload = toProfilePayload({ ...form, email: ' Anna@Lotus.DE ', country: 'de' });
    expect(payload).toMatchObject({
      email: 'anna@lotus.de', country: 'DE', setup_fee_cents: 19_900, monthly_fee_cents: 4_990, billing_day: 15,
    });
    expect(form.email).toBe('anna@lotus.de');
  });

  it('starts empty without a profile', () => {
    expect(formFromProfile(null)).toEqual(EMPTY_PROFILE_FORM);
  });
});

describe('client status', () => {
  const clients = [
    { id: 'a', subscription_status: 'active', profile: { status: 'active' as const } },
    { id: 'b', subscription_status: 'canceled', profile: { status: 'cancelled' as const } },
    { id: 'c', subscription_status: 'canceled', profile: null },
    { id: 'd', subscription_status: 'active', profile: null },
  ];

  it('falls back to the subscription when there is no record yet', () => {
    expect(clientStatusOf(clients[2])).toBe('suspended');
    expect(clientStatusOf(clients[3])).toBe('active');
  });

  it('filters and counts by status', () => {
    expect(filterClientsByStatus(clients, 'active').map((client) => client.id)).toEqual(['a', 'd']);
    expect(filterClientsByStatus(clients, 'all')).toHaveLength(4);
    expect(countByStatus(clients)).toEqual({ all: 4, active: 2, suspended: 1, cancelled: 1 });
  });
});

describe('setupChecklist', () => {
  it('checks every step from shop data', () => {
    const items = setupChecklist({ has_logo: true, services_count: 3, specialists_count: 2, has_hours: false, online_bookings: 0 });
    expect(items.map((item) => [item.step, item.isDone])).toEqual([
      ['profile', true], ['services', true], ['team', false], ['widget', false],
    ]);
    expect(setupProgress(items)).toEqual({ done: 2, total: 4 });
    expect(items[3].adminPath).toBe('/admin?view=settings&tab=widget');
  });
});

describe('customerDataText', () => {
  const labels = {
    customerNumber: 'Kundennummer', vatId: 'USt-IdNr.', taxNumber: 'Steuernummer', package: 'Paket',
    setupFee: 'Einrichtung', monthlyFee: 'Monatlich', billingDay: 'Abrechnungstag',
  };
  const euro = (cents: number) => `${(cents / 100).toFixed(2)} €`;

  it('lists the address and billing data and skips empty fields', () => {
    const text = customerDataText('Lotus Spa', profile, labels, euro);
    expect(text).toContain('Lotus Spa\nAnna Lotus\nHauptstr. 1\n22765 Hamburg\nDE');
    expect(text).toContain('Kundennummer: K-0007');
    expect(text).toContain('Monatlich: 49.90 €');
    expect(text).not.toContain('Steuernummer');
  });
});

describe.each([
  ['BACKOFFICE_TEXT', async () => (await import('./backofficeText')).BACKOFFICE_TEXT],
  ['BILLING_TEXT', async () => (await import('../billing/billingText')).BILLING_TEXT],
])('%s', (_name, load) => {
  it('has the same keys in every language and never names the platform', async () => {
    const texts: Record<string, Record<string, string>> = await load();
    const keys = Object.keys(texts.en).sort();
    for (const text of Object.values(texts)) {
      expect(Object.keys(text).sort()).toEqual(keys);
      for (const [key, value] of Object.entries(text)) {
        expect(value, key).not.toMatch(/zenno/i);
        expect(value.trim(), key).not.toBe('');
      }
    }
  });
});

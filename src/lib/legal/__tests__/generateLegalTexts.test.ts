import { describe, expect, it } from 'vitest';
import { generateAllLegalTexts, generateLegalText } from '../generateLegalTexts';
import { EMPTY_LEGAL_PROFILE, parseLegalProfile, relevantLegalKinds, validateLegalProfile, type LegalProfile } from '../legalProfile';
import { parseLegalMarkup, toHtml, toPlainText } from '../legalMarkup';
import { legalKindFromPath } from '../legalPaths';

const studio: LegalProfile = {
  ...EMPTY_LEGAL_PROFILE,
  companyName: 'Thai Massage Sabai',
  ownerName: 'Anna Beispiel',
  street: 'Hauptstraße 1',
  postalCode: '10115',
  city: 'Berlin',
  email: 'hallo@sabai.example',
  phone: '030 123456',
  services: ['massage', 'wellness'],
};

const textOf = (kind: Parameters<typeof generateLegalText>[0], profile: LegalProfile): string => {
  const result = generateLegalText(kind, profile);
  if (!result.ok) throw new Error(`not generated: ${result.errors.join(', ')}`);
  return result.text;
};

describe('validateLegalProfile', () => {
  it('accepts a complete studio', () => {
    expect(validateLegalProfile(studio)).toEqual([]);
  });

  it('names every missing required answer', () => {
    expect(validateLegalProfile(EMPTY_LEGAL_PROFILE)).toEqual(['companyName', 'ownerName', 'street', 'postalCode', 'city', 'email']);
  });

  it('requires the commercial register for a GmbH', () => {
    expect(validateLegalProfile({ ...studio, legalForm: 'gmbh' })).toContain('register');
  });

  it('rejects a malformed VAT id and a missing payment provider', () => {
    expect(validateLegalProfile({ ...studio, vatId: 'DE12', hasOnlinePayment: true })).toEqual(['vatId', 'paymentProviders']);
  });
});

describe('parseLegalProfile', () => {
  it('falls back to safe defaults for untrusted data', () => {
    const profile = parseLegalProfile({ legalForm: 'aktiengesellschaft', services: ['massage', 'hacking'], freeCancellationHours: -5, lateCancellationFeePercent: 500 });
    expect(profile.legalForm).toBe('einzelunternehmen');
    expect(profile.services).toEqual(['massage']);
    expect(profile.freeCancellationHours).toBe(0);
    expect(profile.lateCancellationFeePercent).toBe(100);
  });

  it('returns an empty profile for non-objects', () => {
    expect(parseLegalProfile(null).companyName).toBe('');
    expect(parseLegalProfile(['x']).services).toEqual([]);
  });
});

describe('generateLegalText', () => {
  it('refuses while answers are missing', () => {
    expect(generateLegalText('impressum', EMPTY_LEGAL_PROFILE)).toMatchObject({ ok: false });
  });

  it('builds an Impressum with the studio data and no register for a sole trader', () => {
    const text = textOf('impressum', studio);
    expect(text).toContain('Angaben gemäß § 5 DDG');
    expect(text).toContain('Thai Massage Sabai\nHauptstraße 1\n10115 Berlin');
    expect(text).toContain('Telefon: 030 123456');
    expect(text).not.toContain('Registergericht');
    expect(text).not.toContain('Umsatzsteuer');
  });

  it('adds register, VAT id and authority when given, and the legal form once', () => {
    const text = textOf('impressum', parseLegalProfile({
      ...studio, companyName: 'Sabai GmbH', legalForm: 'gmbh', registerCourt: 'Amtsgericht Charlottenburg',
      registerNumber: 'HRB 12345', vatId: 'de 123456789', supervisoryAuthority: 'Gewerbeamt Berlin-Mitte',
    }));
    expect(text).toContain('DE123456789');
    expect(text).toContain('Sabai GmbH\n');
    expect(text).not.toContain('GmbH GmbH');
    expect(text).toContain('Registernummer: HRB 12345');
    expect(text).toContain('Vertreten durch die Geschäftsführung');
    expect(text).toContain('Gewerbeamt Berlin-Mitte');
  });

  it('appends the legal form when the owner left it out', () => {
    expect(textOf('impressum', { ...studio, legalForm: 'ug', registerCourt: 'AG Berlin', registerNumber: 'HRB 1' }))
      .toContain('Thai Massage Sabai UG (haftungsbeschränkt)');
  });

  it('mentions health data, payment providers and newsletter only when they apply', () => {
    const plain = textOf('datenschutz', { ...studio, asksHealthInfo: false });
    expect(plain).not.toContain('Art. 9');
    expect(plain).not.toContain('Stripe');
    expect(plain).not.toContain('Newsletter');

    const full = textOf('datenschutz', { ...studio, hasOnlinePayment: true, paymentProviders: ['stripe', 'paypal'], sendsNewsletter: true });
    expect(full).toContain('Art. 9 Abs. 2 lit. a DSGVO');
    expect(full).toContain('Stripe Payments Europe');
    expect(full).toContain('PayPal (Europe)');
    expect(full).toContain('Newsletter');
  });

  it('never names the booking platform unless the owner entered it (white label)', () => {
    expect(textOf('datenschutz', studio)).not.toMatch(/zenno/i);
    expect(textOf('datenschutz', { ...studio, bookingSystemProvider: 'Beispiel GmbH, Berlin' })).toContain('Anbieter: Beispiel GmbH, Berlin');
  });

  it('writes the cancellation fee with the counter-proof consumers are entitled to', () => {
    const text = textOf('agb', { ...studio, freeCancellationHours: 24, lateCancellationFeePercent: 50 });
    expect(text).toContain('bis 24 Stunden vor Terminbeginn kostenfrei');
    expect(text).toContain('50 % des Preises');
    expect(text).toContain('Nachweis gestattet');
  });

  it('has no fee clause without a fee, and numbers voucher sections in order', () => {
    const noFee = textOf('agb', studio);
    expect(noFee).not.toContain('Ausfallgebühr');
    expect(noFee).toContain('§ 7 Haftung');

    const withVouchers = textOf('agb', { ...studio, sellsVouchers: true });
    expect(withVouchers).toContain('§ 7 Gutscheine');
    expect(withVouchers).toContain('§ 8 Haftung');
    expect(withVouchers).toContain('§ 9 Schlussbestimmungen');
  });

  it('builds the statutory withdrawal notice with the model form and the studio address', () => {
    const text = textOf('widerruf', { ...studio, sellsVouchers: true });
    expect(text).toContain('binnen vierzehn Tagen');
    expect(text).toContain('Muster-Widerrufsformular');
    expect(text).toContain('hallo@sabai.example');
  });
});

describe('relevantLegalKinds / generateAllLegalTexts', () => {
  it('needs no withdrawal notice when nothing is paid or sold online', () => {
    expect(relevantLegalKinds(studio)).toEqual(['impressum', 'datenschutz', 'agb']);
  });

  it('adds the withdrawal notice for online payment or vouchers', () => {
    expect(relevantLegalKinds({ ...studio, sellsVouchers: true })).toContain('widerruf');
    expect(Object.keys(generateAllLegalTexts({ ...studio, hasOnlinePayment: true, paymentProviders: ['stripe'] }))).toEqual(['impressum', 'datenschutz', 'agb', 'widerruf']);
  });

  it('generates nothing from incomplete answers', () => {
    expect(generateAllLegalTexts(EMPTY_LEGAL_PROFILE)).toEqual({});
  });
});

describe('legal markup', () => {
  it('splits headings and paragraphs, keeping line breaks', () => {
    expect(parseLegalMarkup('## Impressum\nAngaben\n\nA\nB')).toEqual([
      { type: 'heading', text: 'Impressum' },
      { type: 'paragraph', lines: ['Angaben'] },
      { type: 'paragraph', lines: ['A', 'B'] },
    ]);
  });

  it('escapes owner text in HTML exports', () => {
    expect(toHtml('## Titel\n\n<script>alert(1)</script>')).toBe('<h1>Titel</h1>\n<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>');
  });

  it('drops the heading marks in plain text', () => {
    expect(toPlainText('## Titel\n\nText')).toBe('Titel\n\nText');
  });
});

describe('legalKindFromPath', () => {
  it('reads the kind on shop hosts and old permalink links', () => {
    expect(legalKindFromPath('/rechtliches/impressum')).toBe('impressum');
    expect(legalKindFromPath('/salon-a/rechtliches/agb/')).toBe('agb');
    expect(legalKindFromPath('/rechtliches/unknown')).toBeNull();
    expect(legalKindFromPath('/admin')).toBeNull();
  });
});

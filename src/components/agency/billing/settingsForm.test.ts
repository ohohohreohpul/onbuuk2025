import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SETTINGS_FORM, bpsToPercent, formFromSettings, isValidIban, percentToBps, toSettingsPayload, validateSettingsForm,
  type SettingsForm,
} from './settingsForm';

const valid: SettingsForm = {
  ...DEFAULT_SETTINGS_FORM,
  legal_name: 'Rerd Solutions GbR', street: 'Hafenstraße 1', zip: '20095', city: 'Hamburg',
  tax_number: '12/345/67890', iban: 'DE89 3704 0044 0532 0130 00', bic: 'cobadeffxxx',
};

describe('isValidIban', () => {
  it('accepts a correct IBAN with spaces and lower case', () => {
    expect(isValidIban('de89 3704 0044 0532 0130 00')).toBe(true);
    expect(isValidIban('GB82 WEST 1234 5698 7654 32')).toBe(true);
  });

  it('rejects a wrong check digit or a German IBAN of the wrong length', () => {
    expect(isValidIban('DE88370400440532013000')).toBe(false);
    expect(isValidIban('DE8937040044053201300')).toBe(false);
    expect(isValidIban('hello')).toBe(false);
  });
});

describe('percentToBps', () => {
  it('reads German and English decimals', () => {
    expect(percentToBps('19')).toBe(1900);
    expect(percentToBps('7,5')).toBe(750);
    expect(percentToBps('0')).toBe(0);
  });

  it('rejects rates above 25 % and text', () => {
    expect(percentToBps('26')).toBeNull();
    expect(percentToBps('abc')).toBeNull();
    expect(bpsToPercent(750)).toBe('7,5');
  });
});

describe('validateSettingsForm', () => {
  it('accepts complete details', () => {
    expect(validateSettingsForm(valid)).toEqual({});
  });

  it('requires name, address and IBAN', () => {
    const errors = validateSettingsForm(DEFAULT_SETTINGS_FORM);
    expect(errors).toMatchObject({ legal_name: 'required', street: 'required', zip: 'required', city: 'required', iban: 'required' });
  });

  it('needs the tax number or the VAT ID', () => {
    expect(validateSettingsForm({ ...valid, tax_number: '' }).tax_number).toBe('tax_id_missing');
    expect(validateSettingsForm({ ...valid, tax_number: '', vat_id: 'DE 123 456 789' })).toEqual({});
  });

  it('checks formats', () => {
    const errors = validateSettingsForm({
      ...valid, zip: '2009', tax_number: 'abc', iban: 'DE00', bic: 'XX', vat_rate: '30', payment_term_days: '120', number_prefix: 'RE-',
    });
    expect(errors).toEqual({
      zip: 'zip', tax_number: 'tax_number', iban: 'iban', bic: 'bic', vat_rate: 'vat_rate', payment_term_days: 'payment_term', number_prefix: 'prefix',
    });
  });
});

describe('toSettingsPayload / formFromSettings', () => {
  it('normalizes values for the database and reads them back', () => {
    const payload = toSettingsPayload({ ...valid, vat_rate: '7', payment_term_days: '30', number_prefix: 're' });
    expect(payload).toMatchObject({
      iban: 'DE89370400440532013000', bic: 'COBADEFFXXX', vat_rate_bps: 700, payment_term_days: 30, number_prefix: 'RE',
    });
    const form = formFromSettings({
      ...payload, tax_number: payload.tax_number, vat_id: null, email: null, phone: null, bank_name: null,
    });
    expect(form.vat_rate).toBe('7');
    expect(form.vat_id).toBe('');
  });
});

import { describe, expect, it } from 'vitest';
import { withProductName } from '../../lib/productName';
import { AGENCY_TEXT } from './agencyText';

describe('withProductName', () => {
  it('names the plans after the agency on white label', () => {
    const t = withProductName(AGENCY_TEXT.en, 'RERD');
    expect(t.planPro).toBe('RERD');
    expect(t.planSocial).toBe('RERD Social');
    expect(t.planSocialHint).toContain('Everything in RERD');
  });

  it('leaves no Zenno or placeholder in any language once a name is set', () => {
    for (const text of Object.values(AGENCY_TEXT)) {
      const filled = withProductName(text, 'RERD');
      for (const [key, value] of Object.entries(filled)) {
        expect(value, key).not.toContain('{product}');
        if (key !== 'noAgencyHint') expect(value, key).not.toMatch(/zenno/i);
      }
    }
  });
});

import { describe, expect, it } from 'vitest';
import { parseFlag, resolveFlags } from '../shopFlags';

describe('parseFlag', () => {
  it('reads every stored form of true and false', () => {
    expect(parseFlag('true')).toBe(true);
    expect(parseFlag('"true"')).toBe(true);
    expect(parseFlag(true)).toBe(true);
    expect(parseFlag('false')).toBe(false);
    expect(parseFlag('"False"')).toBe(false);
    expect(parseFlag(false)).toBe(false);
  });

  it('returns null for anything it does not understand', () => {
    expect(parseFlag('off')).toBeNull();
    expect(parseFlag('')).toBeNull();
    expect(parseFlag(null)).toBeNull();
  });
});

describe('resolveFlags', () => {
  it('turns every switch off when the settings could not be read', () => {
    expect(resolveFlags(['onlinePayment', 'specialistChoice'], { rows: null, failed: true }))
      .toEqual({ onlinePayment: false, specialistChoice: false });
  });

  it('uses each switch default when the shop never stored it', () => {
    expect(resolveFlags(['onlinePayment', 'paypal'], { rows: [], failed: false }))
      .toEqual({ onlinePayment: true, paypal: false });
  });

  it('follows stored values and treats unreadable ones as off', () => {
    const rows = [
      { key: 'booking_online_payment', value: 'false' },
      { key: 'paypal_enabled', value: 'true' },
      { key: 'allowSpecialistChoice', value: 'maybe' },
    ];
    expect(resolveFlags(['onlinePayment', 'paypal', 'specialistChoice'], { rows, failed: false }))
      .toEqual({ onlinePayment: false, paypal: true, specialistChoice: false });
  });
});

import { describe, it, expect, vi } from 'vitest';

vi.mock('../supabase', () => ({ supabase: {} }));

import { cardOffered } from '../cardPayments';

describe('cardOffered', () => {
  it('offers card only when switched on and Stripe can charge', () => {
    expect(cardOffered(true, true)).toBe(true);
  });
  it('hides card when the shop has no working Stripe account', () => {
    expect(cardOffered(true, false)).toBe(false);
  });
  it('hides card when the shop switched it off', () => {
    expect(cardOffered(false, true)).toBe(false);
  });
});

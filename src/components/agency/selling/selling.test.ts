import { describe, expect, it } from 'vitest';
import { parseEuroInput, pipelineSummary, quoteProblem, quoteTotals, centsToInput } from './sellingRules';
import type { Deal, QuoteDraft } from './sellingTypes';

const deal = (overrides: Partial<Deal>): Deal => ({
  id: crypto.randomUUID(), agency_id: 'a', business_id: null, company_name: 'Studio', contact_name: null, contact_email: null,
  contact_phone: null, stage: 'lead', value_cents: 0, expected_close: null, notes: null, won_at: null, lost_at: null,
  created_at: '2026-12-01T10:00:00Z', updated_at: '2026-12-01T10:00:00Z', ...overrides,
});

const draft = (overrides: Partial<QuoteDraft> = {}): QuoteDraft => ({
  deal_id: null, business_id: null, language: 'de', valid_until: '2027-01-17', intro: '',
  recipient: { company_name: 'Neues Studio', email: 'chef@studio.de' },
  items: [{ label: 'Paket', kind: 'monthly', quantity: 1, unit_cents: 4900 }],
  ...overrides,
});

describe('pipelineSummary', () => {
  it('sums open deals, weights them by stage and counts deals won this Berlin month', () => {
    // Arrange
    const now = new Date('2026-12-18T12:00:00Z');
    const deals = [
      deal({ stage: 'lead', value_cents: 100_000 }),
      deal({ stage: 'proposal', value_cents: 50_000 }),
      deal({ stage: 'won', value_cents: 80_000, won_at: '2026-12-02T09:00:00Z' }),
      deal({ stage: 'won', value_cents: 99_000, won_at: '2026-11-30T23:30:00Z' }), // 00:30 on 1 Dec in Berlin
      deal({ stage: 'won', value_cents: 10_000, won_at: '2026-11-15T09:00:00Z' }),
      deal({ stage: 'lost', value_cents: 70_000 }),
    ];

    // Act
    const summary = pipelineSummary(deals, now);

    // Assert
    expect(summary.openCount).toBe(2);
    expect(summary.openCents).toBe(150_000);
    expect(summary.weightedCents).toBe(10_000 + 25_000);
    expect(summary.wonThisMonthCents).toBe(179_000);
    expect(summary.wonThisMonthCount).toBe(2);
  });

  it('returns zeros for an empty pipeline', () => {
    expect(pipelineSummary([])).toEqual({ openCount: 0, openCents: 0, weightedCents: 0, wonThisMonthCents: 0, wonThisMonthCount: 0 });
  });
});

describe('quoteTotals', () => {
  const items = [
    { label: 'Paket', kind: 'monthly' as const, quantity: 2, unit_cents: 4900 },
    { label: 'Einrichtung', kind: 'one_time' as const, quantity: 1, unit_cents: 29900 },
  ];

  it('adds VAT and computes the first-year value from net prices', () => {
    const totals = quoteTotals(items, 1900, false);
    expect(totals.monthlyNet).toBe(9800);
    expect(totals.monthlyVat).toBe(1862);
    expect(totals.oneTimeGross).toBe(29900 + 5681);
    expect(totals.yearValue).toBe(29900 + 12 * 9800);
  });

  it('charges no VAT for a small business', () => {
    const totals = quoteTotals(items, 1900, true);
    expect(totals.monthlyVat).toBe(0);
    expect(totals.oneTimeGross).toBe(29900);
  });
});

describe('parseEuroInput', () => {
  it.each([
    ['49,90', 4990], ['49.90', 4990], ['1.299,00', 129900], ['1299', 129900], ['  12 € ', 1200], ['0', 0],
  ])('reads %s as %d cents', (input, cents) => {
    expect(parseEuroInput(input)).toBe(cents);
  });

  it.each(['', 'abc', '1,234', '-5', '4,999'])('rejects %s', (input) => {
    expect(parseEuroInput(input)).toBeNull();
  });

  it('formats cents back for the input', () => {
    expect(centsToInput(4990)).toBe('49,90');
  });
});

describe('quoteProblem', () => {
  const today = '2026-12-18';

  it('accepts a complete draft', () => {
    expect(quoteProblem(draft(), today)).toBeNull();
  });

  it('names the first problem', () => {
    expect(quoteProblem(draft({ recipient: { company_name: 'A' } }), today)).toBe('company');
    expect(quoteProblem(draft({ recipient: { company_name: 'Studio', email: 'nope' } }), today)).toBe('email');
    expect(quoteProblem(draft({ items: [] }), today)).toBe('items');
    expect(quoteProblem(draft({ items: [{ label: ' ', kind: 'monthly', quantity: 1, unit_cents: 1 }] }), today)).toBe('itemLabel');
    expect(quoteProblem(draft({ items: [{ label: 'x', kind: 'monthly', quantity: 0, unit_cents: 1 }] }), today)).toBe('itemAmount');
    expect(quoteProblem(draft({ valid_until: '2026-12-01' }), today)).toBe('validUntil');
  });
});

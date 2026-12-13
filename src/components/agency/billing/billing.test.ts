import { describe, expect, it } from 'vitest';
import {
  addDays, berlinToday, billingPeriodEnd, billingPeriodStart, displayStatus, dueDateFor, duePeriodStart,
  formatInvoiceNumber, invoiceSummary, invoiceTotals, nextInvoiceDate, type BillingCustomer,
} from './billingRules';
import { BILLING_TEXT } from './billingText';
import type { AgencyInvoice } from './invoiceTypes';

const customer = (overrides: Partial<BillingCustomer> = {}): BillingCustomer => ({
  status: 'active', monthlyFeeCents: 4900, billingDay: 13, since: '2026-11-01', ...overrides,
});

const invoice = (overrides: Partial<AgencyInvoice> = {}): AgencyInvoice => ({
  id: 'i1', agency_id: 'a1', business_id: 'b1', business_name: 'Studio', invoice_number: 'RE-2026-0001',
  issued_at: '2026-12-13T05:15:00Z', issue_date: '2026-12-13', period_start: '2026-12-13', period_end: '2027-01-12',
  due_date: '2026-12-27', items: [], includes_setup: false, vat_bps: 1900, is_small_business: false,
  net_cents: 4900, vat_cents: 931, gross_cents: 5831, currency: 'EUR',
  seller: { name: 'Rerd Solutions GbR', street: 'Weg 1', zip: '20095', city: 'Hamburg', country: 'DE', iban: 'DE89370400440532013000' },
  buyer: { company: 'Studio' }, status: 'draft', sent_at: null, sent_to: null, paid_at: null, cancelled_at: null,
  replaces_invoice_id: null, ...overrides,
});

describe('invoiceTotals', () => {
  it('adds 19 % VAT on the net total', () => {
    expect(invoiceTotals([4900, 19990], 1900, false)).toEqual({ net: 24890, vat: 4729, gross: 29619, vatBps: 1900 });
  });

  it('rounds half up like the database', () => {
    expect(invoiceTotals([50], 1900, false).vat).toBe(10); // 9.5 -> 10
    expect(invoiceTotals([1050], 700, false).vat).toBe(74); // 73.5 -> 74
  });

  it('charges no VAT for Kleinunternehmer (§ 19 UStG)', () => {
    expect(invoiceTotals([4900], 1900, true)).toEqual({ net: 4900, vat: 0, gross: 4900, vatBps: 0 });
  });
});

describe('formatInvoiceNumber', () => {
  it('pads to four digits per year', () => {
    expect(formatInvoiceNumber('RE', 2026, 1)).toBe('RE-2026-0001');
    expect(formatInvoiceNumber('AB1', 2027, 123)).toBe('AB1-2027-0123');
  });

  it('keeps all digits from 10000 on', () => {
    expect(formatInvoiceNumber('RE', 2026, 12345)).toBe('RE-2026-12345');
  });
});

describe('billing periods and due dates', () => {
  it('runs from the billing day to the day before next month’s', () => {
    expect(billingPeriodStart('2026-12-20', 13)).toBe('2026-12-13');
    expect(billingPeriodEnd('2026-12-13')).toBe('2027-01-12');
    expect(billingPeriodEnd('2026-02-01')).toBe('2026-02-28');
    expect(billingPeriodEnd('2028-01-28')).toBe('2028-02-27');
  });

  it('adds the payment term across months and years', () => {
    expect(dueDateFor('2026-12-20', 14)).toBe('2027-01-03');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(dueDateFor('2026-12-20', 0)).toBe('2026-12-20');
  });

  it('takes today in German time', () => {
    expect(berlinToday(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
    expect(berlinToday(new Date('2026-07-01T21:59:00Z'))).toBe('2026-07-01');
  });
});

describe('duePeriodStart', () => {
  it('is due on and after the billing day', () => {
    expect(duePeriodStart(customer(), '2026-12-13')).toBe('2026-12-13');
    expect(duePeriodStart(customer(), '2026-12-31')).toBe('2026-12-13');
    expect(duePeriodStart(customer(), '2026-12-12')).toBeNull();
  });

  it('skips paused, cancelled and free customers', () => {
    expect(duePeriodStart(customer({ status: 'suspended' }), '2026-12-20')).toBeNull();
    expect(duePeriodStart(customer({ status: 'cancelled' }), '2026-12-20')).toBeNull();
    expect(duePeriodStart(customer({ monthlyFeeCents: 0 }), '2026-12-20')).toBeNull();
  });

  it('never bills a period that began before the customer existed', () => {
    expect(duePeriodStart(customer({ since: '2026-12-15' }), '2026-12-20')).toBeNull();
  });
});

describe('nextInvoiceDate', () => {
  it('is today when due and not billed yet', () => {
    expect(nextInvoiceDate(customer(), '2026-12-20', [])).toBe('2026-12-20');
  });

  it('moves to next month once billed', () => {
    expect(nextInvoiceDate(customer(), '2026-12-20', ['2026-12-13'])).toBe('2027-01-13');
  });

  it('is later this month before the billing day', () => {
    expect(nextInvoiceDate(customer(), '2026-12-05', [])).toBe('2026-12-13');
  });

  it('starts next month for a customer created after this month’s billing day', () => {
    expect(nextInvoiceDate(customer({ since: '2026-12-15' }), '2026-12-20', [])).toBe('2027-01-13');
  });

  it('is null without automatic billing', () => {
    expect(nextInvoiceDate(customer({ monthlyFeeCents: 0 }), '2026-12-20', [])).toBeNull();
  });
});

describe('displayStatus and invoiceSummary', () => {
  const today = '2026-12-28';

  it('marks drafts ready and unpaid sent invoices overdue after the due date', () => {
    expect(displayStatus(invoice(), today)).toBe('ready');
    expect(displayStatus(invoice({ status: 'sent' }), '2026-12-27')).toBe('open');
    expect(displayStatus(invoice({ status: 'sent' }), today)).toBe('overdue');
    expect(displayStatus(invoice({ status: 'paid' }), today)).toBe('paid');
  });

  it('counts ready, open and paid this month', () => {
    const summary = invoiceSummary([
      invoice({ id: '1' }),
      invoice({ id: '2', status: 'sent' }),
      invoice({ id: '3', status: 'sent', due_date: '2027-01-05' }),
      invoice({ id: '4', status: 'paid', paid_at: '2026-12-20T10:00:00Z' }),
      invoice({ id: '5', status: 'paid', paid_at: '2026-11-30T10:00:00Z' }),
      invoice({ id: '6', status: 'cancelled' }),
    ], today);
    expect(summary.ready).toEqual({ count: 1, cents: 5831 });
    expect(summary.open).toEqual({ count: 2, cents: 11662, overdue: 1 });
    expect(summary.paidThisMonth).toEqual({ count: 1, cents: 5831 });
  });
});

describe('BILLING_TEXT', () => {
  it('has the same keys in every language', () => {
    const keys = Object.keys(BILLING_TEXT.en).sort();
    expect(Object.keys(BILLING_TEXT.de).sort()).toEqual(keys);
    expect(Object.keys(BILLING_TEXT.th).sort()).toEqual(keys);
  });

  it('never names the platform', () => {
    for (const language of Object.values(BILLING_TEXT)) {
      for (const [key, value] of Object.entries(language)) {
        expect(value, key).not.toMatch(/zenno/i);
      }
    }
  });
});

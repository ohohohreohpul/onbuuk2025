/**
 * Billing rules shared with the database (supabase/migrations/20261213160000_agency_billing.sql):
 * totals and VAT, invoice numbers, billing periods, due dates and what the portal shows.
 * Dates are ISO days ("2026-12-13") in German time.
 */
import type { AgencyInvoice } from './invoiceTypes';

const BPS_PER_UNIT = 10_000;
const NUMBER_DIGITS = 4;
const FIVE_DIGIT_NUMBER = 10_000;

export interface InvoiceTotals {
  net: number;
  vat: number;
  gross: number;
  vatBps: number;
}

/** Net lines plus VAT on the net total (rounded half up); Kleinunternehmer (§ 19 UStG) charge none. */
export function invoiceTotals(lineNetCents: readonly number[], vatBps: number, isSmallBusiness: boolean): InvoiceTotals {
  const net = lineNetCents.reduce((sum, cents) => sum + cents, 0);
  const rate = isSmallBusiness ? 0 : vatBps;
  const vat = Math.round((net * rate) / BPS_PER_UNIT);
  return { net, vat, gross: net + vat, vatBps: rate };
}

/** RE-2026-0001; numbers from 10000 on keep all digits. */
export function formatInvoiceNumber(prefix: string, year: number, sequence: number): string {
  const digits = sequence >= FIVE_DIGIT_NUMBER ? String(sequence) : String(sequence).padStart(NUMBER_DIGITS, '0');
  return `${prefix}-${year}-${digits}`;
}

const pad = (value: number) => String(value).padStart(2, '0');
const toIso = (date: Date) => `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
const fromIso = (day: string) => new Date(`${day.slice(0, 10)}T00:00:00Z`);

export function addDays(day: string, days: number): string {
  const date = fromIso(day);
  date.setUTCDate(date.getUTCDate() + days);
  return toIso(date);
}

/** First day of the period that starts in the month of `day` (billing days are 1-28, so it always exists). */
export function billingPeriodStart(day: string, billingDay: number): string {
  return `${day.slice(0, 7)}-${pad(billingDay)}`;
}

/** Last day of a period: the day before the same day next month. */
export function billingPeriodEnd(start: string): string {
  const date = fromIso(start);
  date.setUTCMonth(date.getUTCMonth() + 1);
  date.setUTCDate(date.getUTCDate() - 1);
  return toIso(date);
}

export const dueDateFor = (issueDate: string, paymentTermDays: number): string => addDays(issueDate, paymentTermDays);

/** Today in Germany as an ISO day. */
export function berlinToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

export interface BillingCustomer {
  status: 'active' | 'suspended' | 'cancelled';
  monthlyFeeCents: number;
  billingDay: number;
  /** Day the customer record was created (German time). */
  since: string;
}

/**
 * The period that is due on `today`, or null: active, monthly fee > 0, this month's billing
 * day has come and the period did not start before the customer existed.
 */
export function duePeriodStart(customer: BillingCustomer, today: string): string | null {
  if (customer.status !== 'active' || customer.monthlyFeeCents <= 0) return null;
  const start = billingPeriodStart(today, customer.billingDay);
  return start <= today && start >= customer.since ? start : null;
}

/** When the customer's next invoice is created: today if due and not billed yet, else the next billing day. */
export function nextInvoiceDate(customer: BillingCustomer, today: string, billedPeriodStarts: readonly string[]): string | null {
  if (customer.status !== 'active' || customer.monthlyFeeCents <= 0) return null;
  const due = duePeriodStart(customer, today);
  if (due && !billedPeriodStarts.includes(due)) return today;
  const thisMonth = billingPeriodStart(today, customer.billingDay);
  if (thisMonth > today && thisMonth >= customer.since) return thisMonth;
  return billingPeriodStart(addDays(billingPeriodEnd(thisMonth), 1), customer.billingDay);
}

export type InvoiceDisplayStatus = 'ready' | 'open' | 'overdue' | 'paid' | 'cancelled';

export function displayStatus(invoice: Pick<AgencyInvoice, 'status' | 'due_date'>, today: string): InvoiceDisplayStatus {
  switch (invoice.status) {
    case 'draft': return 'ready';
    case 'sent': return invoice.due_date < today ? 'overdue' : 'open';
    default: return invoice.status;
  }
}

export interface InvoiceBucket {
  count: number;
  cents: number;
}

export interface InvoiceSummary {
  ready: InvoiceBucket;
  open: InvoiceBucket & { overdue: number };
  paidThisMonth: InvoiceBucket;
}

const add = (bucket: InvoiceBucket, cents: number): InvoiceBucket => ({ count: bucket.count + 1, cents: bucket.cents + cents });

/** Portal home: ready to send, sent but unpaid, paid in the current month. */
export function invoiceSummary(invoices: readonly AgencyInvoice[], today: string): InvoiceSummary {
  const month = today.slice(0, 7);
  return invoices.reduce<InvoiceSummary>((summary, invoice) => {
    const status = displayStatus(invoice, today);
    if (status === 'ready') return { ...summary, ready: add(summary.ready, invoice.gross_cents) };
    if (status === 'open' || status === 'overdue') {
      const open = add(summary.open, invoice.gross_cents);
      return { ...summary, open: { ...open, overdue: summary.open.overdue + (status === 'overdue' ? 1 : 0) } };
    }
    if (status === 'paid' && invoice.paid_at && berlinToday(new Date(invoice.paid_at)).startsWith(month)) {
      return { ...summary, paidThisMonth: add(summary.paidThisMonth, invoice.gross_cents) };
    }
    return summary;
  }, { ready: { count: 0, cents: 0 }, open: { count: 0, cents: 0, overdue: 0 }, paidThisMonth: { count: 0, cents: 0 } });
}

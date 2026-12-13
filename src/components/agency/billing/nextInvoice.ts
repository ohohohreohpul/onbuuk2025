/**
 * The customer popup's preview of the next automatic invoice: when and how much,
 * by the same rules the database bills with.
 */
import type { ClientProfile } from '../backoffice/clientProfile';
import { berlinToday, invoiceTotals, nextInvoiceDate } from './billingRules';
import type { AgencyInvoice, InvoiceSettings } from './invoiceTypes';

export interface NextInvoicePreview {
  date: string;
  isToday: boolean;
  grossCents: number;
  withSetup: boolean;
}

export function nextInvoicePreview(
  profile: ClientProfile,
  invoices: readonly AgencyInvoice[],
  settings: InvoiceSettings,
  today: string,
): NextInvoicePreview | null {
  const since = profile.created_at ? berlinToday(new Date(profile.created_at)) : today;
  const billed = invoices.map((invoice) => invoice.period_start);
  const date = nextInvoiceDate({
    status: profile.status, monthlyFeeCents: profile.monthly_fee_cents, billingDay: profile.billing_day, since,
  }, today, billed);
  if (!date) return null;

  const withSetup = profile.setup_fee_cents > 0
    && !invoices.some((invoice) => invoice.includes_setup && invoice.status !== 'cancelled');
  const lines = withSetup ? [profile.monthly_fee_cents, profile.setup_fee_cents] : [profile.monthly_fee_cents];
  const { gross } = invoiceTotals(lines, settings.vat_rate_bps, settings.is_small_business);
  return { date, isToday: date === today, grossCents: gross, withSetup };
}

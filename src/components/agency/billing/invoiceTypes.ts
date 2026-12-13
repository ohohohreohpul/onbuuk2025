/** Agency invoices as agency_list_invoices returns them (immutable snapshot + status). */

export type AgencyInvoiceStatus = 'draft' | 'sent' | 'paid' | 'cancelled';

export interface AgencyInvoiceItem {
  kind: 'monthly' | 'setup';
  description: string;
  quantity: number;
  unit_net_cents: number;
}

/** The agency as seller, copied from its invoice details when the invoice was issued. */
export interface AgencyInvoiceSeller {
  name: string;
  street: string;
  zip: string;
  city: string;
  country: string;
  tax_number?: string;
  vat_id?: string;
  email?: string;
  phone?: string;
  iban: string;
  bic?: string;
  bank_name?: string;
}

/** The studio as buyer, copied from its customer record when the invoice was issued. */
export interface AgencyInvoiceBuyer {
  company: string;
  contact?: string;
  street?: string;
  zip?: string;
  city?: string;
  country?: string;
  vat_id?: string;
  tax_number?: string;
  email?: string;
  customer_number?: string;
}

export interface AgencyInvoice {
  id: string;
  agency_id: string;
  business_id: string | null;
  business_name: string;
  invoice_number: string;
  issued_at: string;
  issue_date: string;
  period_start: string;
  period_end: string;
  due_date: string;
  items: AgencyInvoiceItem[];
  includes_setup: boolean;
  vat_bps: number;
  is_small_business: boolean;
  net_cents: number;
  vat_cents: number;
  gross_cents: number;
  currency: string;
  seller: AgencyInvoiceSeller;
  buyer: AgencyInvoiceBuyer;
  status: AgencyInvoiceStatus;
  sent_at: string | null;
  sent_to: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  replaces_invoice_id: string | null;
}

/** The agency's invoice details (agency_invoice_settings). Only stored when complete. */
export interface InvoiceSettings {
  legal_name: string;
  street: string;
  zip: string;
  city: string;
  tax_number: string | null;
  vat_id: string | null;
  email: string | null;
  phone: string | null;
  iban: string;
  bic: string | null;
  bank_name: string | null;
  is_small_business: boolean;
  vat_rate_bps: number;
  payment_term_days: number;
  number_prefix: string;
}

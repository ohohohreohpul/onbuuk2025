import { supabase } from '../../../lib/supabase';
import { zugferdInvoicePdf } from '../../../lib/invoice/invoiceApi';
import { invoiceFileName, toPrintableInvoice } from './invoiceDocument';
import type { AgencyInvoice, InvoiceSettings } from './invoiceTypes';
import type { SettingsPayload } from './settingsForm';

/** Why sending failed, as the send-agency-invoice function reports it; the UI shows its own text. */
export type SendFailure = 'no_mailbox' | 'no_recipient' | 'invoice_cancelled' | 'pdf_invalid' | 'not_allowed' | 'send_failed';

export class InvoiceSendError extends Error {
  constructor(readonly code: SendFailure, message: string) {
    super(message);
    this.name = 'InvoiceSendError';
  }
}

const SEND_CODES: readonly SendFailure[] = ['no_mailbox', 'no_recipient', 'invoice_cancelled', 'pdf_invalid', 'not_allowed', 'send_failed'];

/** The database's own message (validation texts are written for people), else the fallback. */
const rpcError = (error: { message: string } | null, fallback: string): Error => new Error(error?.message || fallback);

export async function loadInvoiceSettings(agencyId: string): Promise<InvoiceSettings | null> {
  const { data, error } = await supabase.rpc('agency_get_invoice_settings', { p_agency_id: agencyId });
  if (error) throw rpcError(error, 'Could not load the invoice details.');
  return (data as InvoiceSettings | null) ?? null;
}

export async function saveInvoiceSettings(agencyId: string, settings: SettingsPayload): Promise<InvoiceSettings> {
  const { data, error } = await supabase.rpc('agency_save_invoice_settings', { p_agency_id: agencyId, p_settings: settings });
  if (error) throw rpcError(error, 'Could not save the invoice details.');
  return data as InvoiceSettings;
}

export async function loadAgencyInvoices(agencyId: string): Promise<AgencyInvoice[]> {
  const { data, error } = await supabase.rpc('agency_list_invoices', { p_agency_id: agencyId });
  if (error) throw rpcError(error, 'Could not load the invoices.');
  return (data ?? []) as AgencyInvoice[];
}

/** Creates every invoice that is due now (same rule as the daily run). Returns how many were created. */
export async function runBilling(agencyId: string): Promise<number> {
  const { data, error } = await supabase.rpc('agency_run_billing', { p_agency_id: agencyId });
  if (error) throw rpcError(error, 'Could not create the invoices.');
  return Number((data as { created?: number } | null)?.created ?? 0);
}

export async function setInvoiceStatus(invoiceId: string, status: 'sent' | 'paid' | 'cancelled'): Promise<AgencyInvoice> {
  const { data, error } = await supabase.rpc('agency_set_invoice_status', { p_invoice_id: invoiceId, p_status: status });
  if (error) throw rpcError(error, 'Could not change the invoice.');
  return data as AgencyInvoice;
}

export async function reissueInvoice(invoiceId: string): Promise<AgencyInvoice> {
  const { data, error } = await supabase.rpc('agency_reissue_invoice', { p_invoice_id: invoiceId });
  if (error) throw rpcError(error, 'Could not issue the new invoice.');
  return data as AgencyInvoice;
}

/** The invoice as ZUGFeRD PDF, drawn in the browser from the stored snapshot. */
export const invoicePdfBlob = (invoice: AgencyInvoice): Promise<Blob> => zugferdInvoicePdf(toPrintableInvoice(invoice));

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

export async function downloadInvoicePdf(invoice: AgencyInvoice): Promise<void> {
  const url = URL.createObjectURL(await invoicePdfBlob(invoice));
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = invoiceFileName(invoice);
    document.body.appendChild(link);
    link.click();
    link.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }
}

async function sendFailureOf(error: { message: string; context?: unknown }): Promise<InvoiceSendError> {
  const context = error.context as Response | undefined;
  const body = context && typeof context.json === 'function'
    ? await context.json().catch(() => null) as { code?: string; error?: string } | null
    : null;
  const code = SEND_CODES.find((known) => known === body?.code) ?? 'send_failed';
  return new InvoiceSendError(code, body?.error ?? error.message);
}

/** Emails the invoice PDF from the agency's own mailbox; the server marks it sent. Returns the updated invoice. */
export async function sendInvoiceEmail(invoice: AgencyInvoice): Promise<AgencyInvoice> {
  const pdfBase64 = await blobToBase64(await invoicePdfBlob(invoice));
  const { data, error } = await supabase.functions.invoke('send-agency-invoice', {
    body: { invoiceId: invoice.id, pdfBase64 },
  });
  if (error) throw await sendFailureOf(error as { message: string; context?: unknown });
  const sent = (data as { invoice?: AgencyInvoice } | null)?.invoice;
  if (!sent) throw new InvoiceSendError('send_failed', 'The email service gave no answer.');
  return sent;
}

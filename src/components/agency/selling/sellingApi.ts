import { supabase } from '../../../lib/supabase';
import { sendAgencyLoginEmail } from '../../../lib/agencyLoginEmail';
import { sendStandardLoginLink } from '../backoffice/backofficeApi';
import { quotePdfBlob } from './quotePdf';
import type { DealDraft, Quote, QuoteDraft, SalesOverview, Seller } from './sellingTypes';

/** The database's own message (validation texts are written for people), else the fallback. */
const rpcError = (error: { message: string } | null, fallback: string) => new Error(error?.message || fallback);

export async function loadSalesOverview(agencyId: string): Promise<SalesOverview> {
  const { data, error } = await supabase.rpc('agency_sales_overview', { p_agency_id: agencyId });
  if (error) throw rpcError(error, 'Could not load sales.');
  return data as SalesOverview;
}

export async function saveDeal(agencyId: string, dealId: string | null, deal: DealDraft): Promise<string> {
  const { data, error } = await supabase.rpc('agency_save_deal', { p_agency_id: agencyId, p_deal_id: dealId, p_deal: deal });
  if (error) throw rpcError(error, 'Could not save the lead.');
  return data as string;
}

export async function deleteDeal(agencyId: string, dealId: string): Promise<void> {
  const { error } = await supabase.rpc('agency_delete_deal', { p_agency_id: agencyId, p_deal_id: dealId });
  if (error) throw rpcError(error, 'Could not delete the lead.');
}

export async function saveQuote(agencyId: string, quoteId: string | null, draft: QuoteDraft): Promise<Quote> {
  const { data, error } = await supabase.rpc('agency_save_quote', { p_agency_id: agencyId, p_quote_id: quoteId, p_quote: draft });
  if (error) throw rpcError(error, 'Could not save the quote.');
  return data as Quote;
}

export async function deleteQuote(quoteId: string): Promise<void> {
  const { error } = await supabase.rpc('agency_delete_quote', { p_quote_id: quoteId });
  if (error) throw rpcError(error, 'Could not delete the quote.');
}

export async function declineQuote(quoteId: string): Promise<Quote> {
  const { data, error } = await supabase.rpc('agency_decline_quote', { p_quote_id: quoteId });
  if (error) throw rpcError(error, 'Could not save the answer.');
  return data as Quote;
}

export const SEND_CODES = ['no_mailbox', 'no_recipient', 'pdf_invalid', 'not_allowed', 'quote_not_open', 'send_failed'] as const;
export type QuoteSendCode = (typeof SEND_CODES)[number];

export class QuoteActionError extends Error {
  constructor(readonly code: QuoteSendCode, message: string) {
    super(message);
  }
}

async function functionError(error: { message: string; context?: unknown }): Promise<QuoteActionError> {
  const context = error.context as Response | undefined;
  const body = context && typeof context.json === 'function'
    ? await context.json().catch(() => null) as { code?: string; error?: string } | null
    : null;
  const code = SEND_CODES.find((known) => known === body?.code) ?? 'send_failed';
  return new QuoteActionError(code, body?.error ?? error.message);
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = '';
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}

/** Emails the quote PDF (drawn here) and the online link from the agency's mailbox. Returns the updated quote. */
export async function sendQuote(quote: Quote, seller: Seller): Promise<Quote> {
  const pdfBase64 = await blobToBase64(await quotePdfBlob(quote, quote.seller ?? seller));
  const { data, error } = await supabase.functions.invoke('agency-quote', { body: { action: 'send', quoteId: quote.id, pdfBase64 } });
  if (error) throw await functionError(error as { message: string; context?: unknown });
  return (data as { quote: Quote }).quote;
}

export interface AcceptResult {
  quote: Quote;
  payUrl: string | null;
  stripeError: string | null;
}

/** Customer said yes (phone, email): accepted, then billed on the agency's Stripe account when connected. */
export async function acceptQuote(quoteId: string, retryOnly = false): Promise<AcceptResult> {
  const { data, error } = await supabase.functions.invoke('agency-quote', { body: { action: retryOnly ? 'retry' : 'accept', quoteId } });
  if (error) throw await functionError(error as { message: string; context?: unknown });
  return data as AcceptResult;
}

export interface StripeState {
  connected: boolean;
  chargesEnabled: boolean;
  detailsSubmitted: boolean;
}

export async function stripeConnect(agencyId: string, action: 'link'): Promise<{ url: string }>;
export async function stripeConnect(agencyId: string, action: 'status'): Promise<StripeState>;
export async function stripeConnect(agencyId: string, action: 'link' | 'status'): Promise<{ url: string } | StripeState> {
  const { data, error } = await supabase.functions.invoke('agency-stripe-connect', { body: { action, agencyId } });
  if (error) {
    const context = (error as { context?: Response }).context;
    const body = context ? await context.json().catch(() => null) as { error?: string } | null : null;
    throw new Error(body?.error ?? error.message);
  }
  return data as { url: string } | StripeState;
}

export type TeamRole = 'owner' | 'staff' | 'sales';
export interface TeamMember { id: string; email: string; role: TeamRole; is_self: boolean }
export interface TeamInvite { id: string; email: string; role: Exclude<TeamRole, 'owner'>; full_name: string | null; created_at: string }

export async function loadTeam(agencyId: string): Promise<{ members: TeamMember[]; invites: TeamInvite[] }> {
  const { data, error } = await supabase.rpc('agency_list_team', { p_agency_id: agencyId });
  if (error) throw rpcError(error, 'Could not load the team.');
  return data as { members: TeamMember[]; invites: TeamInvite[] };
}

/** Invites a team login and sends the login email (agency mailbox on the agency address, else the standard email). */
export async function inviteTeamMember(
  agencyId: string, email: string, role: 'staff' | 'sales', fullName: string, isAgencyHost: boolean,
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const { error } = await supabase.rpc('agency_invite_member', {
    p_agency_id: agencyId, p_email: cleanEmail, p_role: role, p_full_name: fullName.trim() || null,
  });
  if (error) throw rpcError(error, 'Could not invite the login.');
  if (isAgencyHost && (await sendAgencyLoginEmail(cleanEmail, 'magiclink')) === 'sent') return;
  await sendStandardLoginLink(cleanEmail);
}

export async function removeTeamMember(agencyId: string, id: string): Promise<void> {
  const { error } = await supabase.rpc('agency_remove_member', { p_agency_id: agencyId, p_id: id });
  if (error) throw rpcError(error, 'Could not remove the login.');
}

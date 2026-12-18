import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { checkedPdfBase64 } from "../_shared/invoicePdfUpload.ts";
import { loadAgencySender, sendWithSender, type SenderSettings } from "../_shared/shopSender.ts";
import {
  quoteLanguageOf, renderAcceptedEmail, renderAgencyNoticeEmail, renderQuoteEmail, type Brand,
} from "../_shared/agencyQuoteEmail.ts";
import { createStripeBilling, type BillingQuote } from "./stripeBilling.ts";

// Agency quotes (Angebote): send, view, accept, decline.
// POST { action, ... }
//   view     { token }                      public: the quote for the online page
//   send     { quoteId, pdfBase64 }         team (owner/staff/sales): email PDF + link from the agency mailbox
//   accept   { token, name } | { quoteId }  public or team: accepted -> Stripe customer + subscription/invoice
//                                           on the agency's connected account (when connected)
//   decline  { token }                      public
//   retry    { quoteId }                    team: create the Stripe billing again after a failure
// Errors answer { code, error }.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const fail = (code: string, error: string, status: number) => json({ code, error }, status);

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BODY_BYTES = 4_300_000;
const KNOWN = ["quote_not_found", "not_allowed", "quote_not_open", "quote_expired"] as const;

interface Job {
  quote: BillingQuote & {
    display_status: string;
    public_token: string;
    intro: string | null;
    sent_at: string | null;
    accepted_at: string | null;
    declined_at: string | null;
  };
  seller: { name?: string; email?: string } & Record<string, unknown>;
  agency: {
    id: string; name: string; sender_name: string | null; logo_url: string | null; primary_color: string | null;
    support_email: string | null; app_domain: string | null; stripe_account: string | null; stripe_ready: boolean;
    payment_term_days: number;
  };
}

async function userIdOf(req: Request): Promise<string | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

function rpcFailure(message: string): Response {
  const code = KNOWN.find((known) => message.includes(known));
  if (code === "quote_not_found") return fail(code, "This quote doesn't exist (any more).", 404);
  if (code === "not_allowed") return fail(code, "You can't work on quotes of this agency.", 403);
  if (code === "quote_not_open") return fail(code, "This quote is already decided.", 409);
  if (code === "quote_expired") return fail(code, "This quote has expired.", 409);
  console.error("agency-quote rpc failed:", message);
  return fail("failed", "Something went wrong. Please try again.", 500);
}

async function loadJob(quoteId: string | null, token: string | null, userId: string | null): Promise<Job> {
  const { data, error } = await supabase.rpc("agency_quote_job", { p_quote_id: quoteId, p_token: token, p_user_id: userId });
  if (error) throw new Error(error.message);
  return data as Job;
}

const brandOf = (job: Job): Brand => ({ name: job.agency.name, logoUrl: job.agency.logo_url, color: job.agency.primary_color });

function quoteUrl(job: Job): string {
  const appUrl = Deno.env.get("APP_URL");
  const base = job.agency.app_domain ? `https://${job.agency.app_domain}` : appUrl ? new URL(appUrl).origin : "";
  return `${base}/offer?t=${job.quote.public_token}`;
}

async function senderOf(job: Job): Promise<SenderSettings | null> {
  return loadAgencySender(supabase, job.agency.id, job.agency.sender_name || job.agency.name);
}

/** The public view: no ids, tokens or Stripe internals. */
function publicView(job: Job) {
  const q = job.quote;
  return {
    quote: {
      quote_number: q.quote_number, language: q.language, recipient: q.recipient, intro: q.intro, items: q.items,
      vat_bps: q.vat_bps, is_small_business: q.is_small_business, one_time_net_cents: q.one_time_net_cents,
      monthly_net_cents: q.monthly_net_cents, valid_until: q.valid_until, status: q.display_status,
      sent_at: q.sent_at, accepted_at: q.accepted_at, declined_at: q.declined_at, pay_url: q.stripe_invoice_url,
    },
    seller: job.seller,
    agency: { name: job.agency.name, logo_url: job.agency.logo_url, primary_color: job.agency.primary_color },
  };
}

async function notifyAgency(job: Job, accepted: boolean, stripe: "created" | "failed" | "none", stripeError?: string) {
  const to = job.agency.support_email ?? (typeof job.seller.email === "string" ? job.seller.email : null);
  if (!to) return;
  try {
    const sender = await senderOf(job);
    if (!sender) return;
    await sendWithSender(sender, {
      to,
      ...renderAgencyNoticeEmail({
        number: job.quote.quote_number, customer: job.quote.recipient.company_name, accepted, stripe, stripeError, brand: brandOf(job),
      }),
    });
  } catch (error) {
    console.error("agency notice failed:", error instanceof Error ? error.message : error);
  }
}

/** Accepted: Stripe billing on the agency's account (when connected), thank-you mail, notice to the agency. */
async function afterAccept(job: Job): Promise<{ payUrl: string | null; stripeError: string | null }> {
  let payUrl: string | null = job.quote.stripe_invoice_url ?? null;
  let stripeError: string | null = null;
  let stripeState: "created" | "failed" | "none" = "none";

  if (!payUrl && job.agency.stripe_account && job.agency.stripe_ready) {
    try {
      const billing = await createStripeBilling(job.agency.stripe_account, job.quote, job.agency.payment_term_days);
      payUrl = billing.invoice_url;
      stripeState = "created";
      await supabase.rpc("agency_record_quote_stripe", { p_quote_id: job.quote.id, p_stripe: { ...billing, error: null } });
    } catch (error) {
      stripeError = error instanceof Error ? error.message : String(error);
      stripeState = "failed";
      console.error(`stripe billing for ${job.quote.quote_number} failed:`, stripeError);
      await supabase.rpc("agency_record_quote_stripe", { p_quote_id: job.quote.id, p_stripe: { error: stripeError } });
    }
  }

  const email = job.quote.recipient.email;
  if (email) {
    try {
      const sender = await senderOf(job);
      if (sender) {
        await sendWithSender(sender, {
          to: email,
          ...renderAcceptedEmail(quoteLanguageOf(job.quote.language), {
            number: job.quote.quote_number,
            contactName: job.quote.recipient.contact_name ?? job.quote.recipient.company_name,
            sellerName: job.seller.name ?? job.agency.name,
            payUrl,
            brand: brandOf(job),
          }),
        });
      }
    } catch (error) {
      console.error("thank-you mail failed:", error instanceof Error ? error.message : error);
    }
  }
  await notifyAgency(job, true, stripeState, stripeError ?? undefined);
  return { payUrl, stripeError };
}

async function handleSend(userId: string, quoteId: string, pdfBase64: unknown): Promise<Response> {
  const pdf = checkedPdfBase64(pdfBase64);
  if (!pdf) return fail("pdf_invalid", "The attachment is not a valid PDF.", 400);
  const job = await loadJob(quoteId, null, userId);
  if (job.quote.status !== "draft" && job.quote.status !== "sent") return fail("quote_not_open", "This quote is already decided.", 409);
  const to = job.quote.recipient.email;
  if (!to) return fail("no_recipient", "The quote has no email address.", 409);
  const sender = await senderOf(job);
  if (!sender) return fail("no_mailbox", "Set up the agency's email sender first.", 409);

  const email = renderQuoteEmail(quoteLanguageOf(job.quote.language), {
    number: job.quote.quote_number,
    sellerName: job.seller.name ?? job.agency.name,
    contactName: job.quote.recipient.contact_name ?? job.quote.recipient.company_name,
    oneTimeCents: Number(job.quote.one_time_net_cents),
    monthlyCents: Number(job.quote.monthly_net_cents),
    validUntil: job.quote.valid_until,
    url: quoteUrl(job),
    brand: brandOf(job),
  });
  const filename = `${job.quote.quote_number.replace(/[^A-Za-z0-9-]/g, "_")}.pdf`;
  try {
    await sendWithSender(sender, { to, ...email, attachments: [{ filename, content: pdf, contentType: "application/pdf" }] });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`sending quote ${job.quote.quote_number} failed:`, message);
    return fail("send_failed", message.slice(0, 300), 502);
  }
  const { data, error } = await supabase.rpc("agency_record_quote_sent", { p_quote_id: quoteId, p_to: to });
  if (error) return rpcFailure(error.message);
  return json({ quote: data });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("not_allowed", "Method not allowed", 405);
  if (Number(req.headers.get("Content-Length") ?? 0) > MAX_BODY_BYTES) return fail("pdf_invalid", "The PDF is too large.", 413);

  const body = await req.json().catch(() => null) as Record<string, unknown> | null;
  const action = body?.action;
  const token = typeof body?.token === "string" && UUID.test(body.token) ? body.token : null;
  const quoteId = typeof body?.quoteId === "string" && UUID.test(body.quoteId) ? body.quoteId : null;

  try {
    if (action === "view" && token) {
      const job = await loadJob(null, token, null);
      await supabase.rpc("agency_record_quote_viewed", { p_token: token });
      return json(publicView(job));
    }

    if ((action === "accept" || action === "decline") && token) {
      const job = await loadJob(null, token, null);
      const status = action === "accept" ? "accepted" : "declined";
      const name = typeof body?.name === "string" ? body.name.slice(0, 120) : null;
      const { error } = await supabase.rpc("agency_decide_quote", { p_quote_id: job.quote.id, p_status: status, p_name: name });
      if (error) return rpcFailure(error.message);
      if (status === "declined") {
        await notifyAgency(job, false, "none");
        return json(publicView(await loadJob(null, token, null)));
      }
      await afterAccept(await loadJob(null, token, null));
      return json(publicView(await loadJob(null, token, null)));
    }

    const userId = await userIdOf(req);
    if (!userId) return fail("not_allowed", "Please sign in again.", 401);
    if (!quoteId) return fail("quote_not_found", "Unknown quote.", 400);

    if (action === "send") return await handleSend(userId, quoteId, body?.pdfBase64);

    if (action === "accept" || action === "retry") {
      const job = await loadJob(quoteId, null, userId);
      if (action === "accept") {
        const { error } = await supabase.rpc("agency_decide_quote", { p_quote_id: quoteId, p_status: "accepted", p_name: null });
        if (error) return rpcFailure(error.message);
      } else if (job.quote.status !== "accepted") {
        return fail("quote_not_open", "Only an accepted quote can be billed.", 409);
      }
      const result = await afterAccept(await loadJob(quoteId, null, userId));
      const fresh = await loadJob(quoteId, null, userId);
      return json({ quote: fresh.quote, payUrl: result.payUrl, stripeError: result.stripeError });
    }
    return fail("not_allowed", "Unknown action.", 400);
  } catch (error) {
    return rpcFailure(error instanceof Error ? error.message : String(error));
  }
});

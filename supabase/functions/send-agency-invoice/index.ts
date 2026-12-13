import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { invoiceLanguageOf, renderInvoiceEmail } from "../_shared/agencyInvoiceEmail.ts";
import { checkedPdfBase64, invoiceFileName } from "../_shared/invoicePdfUpload.ts";
import { loadAgencySender, sendWithSender } from "../_shared/shopSender.ts";

// Emails an agency invoice to its customer from the agency's own mailbox.
// POST { invoiceId, pdfBase64 }: the PDF is drawn in the browser from the stored invoice.
// Any active member of the invoice's agency may send; the database checks that
// (agency_invoice_email_job) and marks the invoice sent afterwards (agency_record_invoice_sent).
// Errors answer { code, error } with code no_mailbox | no_recipient | invoice_cancelled |
// pdf_invalid | not_allowed | send_failed. No secrets beyond the project's own keys.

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
/** The base64 PDF (3 MB) plus a little JSON. */
const MAX_BODY_BYTES = 4_300_000;
const KNOWN_JOB_ERRORS = ["not_allowed", "invoice_cancelled", "no_recipient"] as const;

interface EmailJob {
  invoice_id: string;
  invoice_number: string;
  agency_id: string;
  to_email: string;
  language: string;
  seller_name: string;
  buyer_name: string;
  gross_cents: number;
  currency: string;
  due_date: string;
  period_start: string;
  period_end: string;
  agency_name: string;
  sender_name: string;
  logo_url: string | null;
  primary_color: string | null;
}

async function userIdOf(req: Request): Promise<string | null> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error || !data.user ? null : data.user.id;
}

function jobFailure(message: string): Response {
  const code = KNOWN_JOB_ERRORS.find((known) => message.includes(known));
  if (code === "not_allowed") return fail(code, "You can't send invoices of this agency.", 403);
  if (code === "invoice_cancelled") return fail(code, "This invoice is cancelled.", 409);
  if (code === "no_recipient") return fail(code, "The customer has no email address.", 409);
  console.error("agency_invoice_email_job failed:", message);
  return fail("send_failed", "The invoice could not be loaded.", 500);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return fail("not_allowed", "Method not allowed", 405);

  const userId = await userIdOf(req);
  if (!userId) return fail("not_allowed", "Please sign in again.", 401);
  if (Number(req.headers.get("Content-Length") ?? 0) > MAX_BODY_BYTES) return fail("pdf_invalid", "The PDF is too large.", 413);

  const body = await req.json().catch(() => null) as { invoiceId?: unknown; pdfBase64?: unknown } | null;
  if (typeof body?.invoiceId !== "string" || !UUID.test(body.invoiceId)) return fail("not_allowed", "Unknown invoice.", 400);
  const pdf = checkedPdfBase64(body.pdfBase64);
  if (!pdf) return fail("pdf_invalid", "The attachment is not a valid PDF.", 400);

  // Checks membership of the invoice's agency, cancellation and the recipient.
  const { data: jobData, error: jobError } = await supabase.rpc("agency_invoice_email_job", { p_invoice_id: body.invoiceId, p_user_id: userId });
  if (jobError) return jobFailure(jobError.message);
  const job = jobData as EmailJob;

  let sender;
  try {
    sender = await loadAgencySender(supabase, job.agency_id, job.sender_name || job.agency_name);
  } catch (error) {
    console.error("agency sender lookup failed:", error);
    return fail("send_failed", "The email sender could not be loaded.", 500);
  }
  if (!sender) return fail("no_mailbox", "Set up the agency's email sender first.", 409);

  const email = renderInvoiceEmail(invoiceLanguageOf(job.language), {
    invoiceNumber: job.invoice_number,
    sellerName: job.seller_name,
    buyerName: job.buyer_name,
    grossCents: Number(job.gross_cents),
    currency: job.currency,
    dueDate: job.due_date,
    periodStart: job.period_start,
    periodEnd: job.period_end,
    brandName: job.agency_name,
    logoUrl: job.logo_url,
    color: job.primary_color ?? "",
  });

  try {
    await sendWithSender(sender, {
      to: job.to_email,
      ...email,
      attachments: [{ filename: invoiceFileName(job.invoice_number), content: pdf, contentType: "application/pdf" }],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`sending invoice ${job.invoice_number} failed:`, message);
    return fail("send_failed", message.slice(0, 300), 502);
  }

  const { data: invoice, error: recordError } = await supabase.rpc("agency_record_invoice_sent", {
    p_invoice_id: job.invoice_id, p_user_id: userId, p_to: job.to_email,
  });
  if (recordError) {
    // The email is out; only the status could not be saved.
    console.error(`invoice ${job.invoice_number} sent but not marked:`, recordError.message);
    return fail("send_failed", "The email was sent, but the invoice could not be marked as sent. Please reload.", 500);
  }
  return json({ invoice });
});

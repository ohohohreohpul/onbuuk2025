/**
 * Sends queued booking emails (private.notification_outbox, filled by the
 * bookings trigger). Called every minute by pg_cron with the shared secret
 * OUTBOX_CRON_SECRET, or by another edge function with the service role.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { merchantEmails } from "../_shared/agentNotify.ts";
import { pushToEmails } from "../_shared/apnsPush.ts";
import { loadBookingEmailData, type BookingEmailData } from "../_shared/bookingEmailData.ts";
import { fillTemplate, OWNER_EVENTS, renderBuiltIn, type NotificationEvent } from "../_shared/bookingEmailTemplates.ts";
import { isServiceRoleRequest } from "../_shared/emailAccess.ts";
import { decideSend } from "../_shared/notificationRules.ts";
import { confirmNewsletterUrl } from "../_shared/newsletterLinks.ts";
import { renderNewsletterConfirmEmail, type NewsletterLanguage } from "../_shared/newsletterConfirmEmail.ts";
import { loadShopSender } from "../_shared/shopSender.ts";
import {
  injectVoucherNote, loadBookingVouchers, loadShopCurrency, returnedVouchersHtml, voucherNoteHtml,
} from "../_shared/voucherEmail.ts";

const BATCH_SIZE = 25;
const STATUS_LABEL = {
  de: { pending: "wartet auf Ihre Bestätigung", confirmed: "bestätigt" },
  en: { pending: "waiting for your confirmation", confirmed: "confirmed" },
  th: { pending: "รอการยืนยันจากคุณ", confirmed: "ยืนยันแล้ว" },
} as const;

interface ClaimedRow {
  id: string;
  business_id: string;
  booking_id: string;
  event_key: NotificationEvent | "newsletter_confirm";
  booking_date: string;
  start_time: string;
  attempts: number;
}

type Outcome = "sent" | "skipped" | "retry";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function isAuthorized(req: Request): boolean {
  const secret = Deno.env.get("OUTBOX_CRON_SECRET") ?? "";
  const given = req.headers.get("x-cron-secret") ?? "";
  return (secret.length >= 32 && timingSafeEqual(given, secret)) || isServiceRoleRequest(req);
}

async function renderEmail(
  supabase: SupabaseClient,
  event: NotificationEvent,
  data: BookingEmailData,
): Promise<{ subject: string; html: string }> {
  const label = STATUS_LABEL[data.language][data.status as "pending" | "confirmed"] ?? data.status;
  const variables: Record<string, string> = { ...data.variables, booking_status: label, voucher_note: "", voucher_list: "" };
  if (event === "booking_cancelled" || event === "voucher_returned") {
    const vouchers = await loadBookingVouchers(supabase, data.bookingId);
    variables.voucher_note = voucherNoteHtml(vouchers, data.language);
    if (event === "voucher_returned") {
      variables.voucher_list = returnedVouchersHtml(vouchers, data.language, await loadShopCurrency(supabase, data.businessId));
    }
  }

  if (!OWNER_EVENTS.includes(event)) {
    const { data: custom } = await supabase
      .from("email_templates")
      .select("subject, body")
      .eq("business_id", data.businessId)
      .eq("event_key", event)
      .eq("is_enabled", true)
      .maybeSingle();
    if (custom?.subject && custom?.body) {
      const html = fillTemplate(custom.body, variables);
      return { subject: fillTemplate(custom.subject, variables), html: injectVoucherNote(custom.body, html, variables.voucher_note) };
    }
  }
  return renderBuiltIn(event, data.language, variables);
}

/** Double opt-in: only while the customer is still 'pending' (not confirmed or unsubscribed meanwhile). */
async function deliverNewsletterConfirm(supabase: SupabaseClient, row: ClaimedRow): Promise<{ outcome: Outcome; note?: string }> {
  const { data: booking } = await supabase
    .from("bookings")
    .select("customer_email, customer_name")
    .eq("id", row.booking_id)
    .maybeSingle();
  if (!booking?.customer_email) return { outcome: "skipped", note: "booking deleted" };

  const { data: customer } = await supabase
    .from("customers")
    .select("unsubscribe_token, newsletter_status")
    .eq("business_id", row.business_id)
    .ilike("email", booking.customer_email.trim().replace(/[\\%_]/g, "\\$&"))
    .eq("newsletter_status", "pending")
    .limit(1)
    .maybeSingle();
  if (!customer) return { outcome: "skipped", note: "no pending newsletter request" };

  // iPhone push for a new booking: first attempt only (an email retry must not push twice),
  // and before the email-sender check (a shop without email still gets the push).
  if (row.event_key === "owner_new_booking" && row.attempts === 1) {
    await pushToEmails(supabase, await merchantEmails(supabase, row.business_id), newBookingPush(data));
  }

  const sender = await loadShopSender(supabase, row.business_id);
  if (!sender) return { outcome: "skipped", note: "shop has no email sender configured" };

  const { data: shop } = await supabase.from("businesses").select("name, language").eq("id", row.business_id).maybeSingle();
  const language: NewsletterLanguage = shop?.language === "en" || shop?.language === "th" ? shop.language : "de";
  const { subject, html } = renderNewsletterConfirmEmail(
    language,
    shop?.name ?? "",
    booking.customer_name ?? "",
    confirmNewsletterUrl(customer.unsubscribe_token),
  );
  const { data: result, error } = await supabase.functions.invoke("send-customer-email", {
    body: { businessId: row.business_id, toEmail: booking.customer_email.trim(), subject, body: html },
  });
  if (error || !result?.success) return { outcome: "retry", note: error?.message ?? result?.error ?? "send failed" };
  return { outcome: "sent" };
}

const PUSH_TEXT = {
  de: { title: "Neue Buchung", body: "{name}, {service}, {date} um {time}" },
  en: { title: "New booking", body: "{name}, {service}, {date} at {time}" },
  th: { title: "มีการจองใหม่", body: "{name}, {service}, {date} เวลา {time}" },
} as const;

/** Template variables are HTML-escaped for emails; a push is plain text. */
const unescapeHtml = (value: string) =>
  value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#39;", "'").replaceAll("&amp;", "&");

function newBookingPush(data: BookingEmailData) {
  const text = PUSH_TEXT[data.language] ?? PUSH_TEXT.de;
  const parts: Record<string, string> = {
    name: data.customerName,
    service: unescapeHtml(data.variables.service_name ?? ""),
    date: unescapeHtml(data.variables.booking_date ?? data.bookingDate),
    time: data.startTime,
  };
  const body = text.body.replace(/\{(\w+)\}/g, (_, key: string) => parts[key] ?? "").replace(/(, )+/g, ", ").replace(/^, |, $/g, "");
  return { title: text.title, body, path: "/admin" };
}

async function deliver(supabase: SupabaseClient, row: ClaimedRow): Promise<{ outcome: Outcome; note?: string }> {
  if (row.event_key === "newsletter_confirm") return deliverNewsletterConfirm(supabase, row);
  const data = await loadBookingEmailData(supabase, row.booking_id);
  const decision = decideSend(
    { event: row.event_key, bookingDate: row.booking_date, startTime: row.start_time },
    data && { status: data.status, bookingDate: data.bookingDate, startTime: data.startTime },
  );
  if (!decision.send || !data) return { outcome: "skipped", note: decision.send ? "booking deleted" : decision.reason };

  const sender = await loadShopSender(supabase, row.business_id);
  if (!sender) return { outcome: "skipped", note: "shop has no email sender configured" };

  const recipients = OWNER_EVENTS.includes(row.event_key)
    ? await merchantEmails(supabase, row.business_id)
    : [data.customerEmail].filter(Boolean);
  if (recipients.length === 0) return { outcome: "skipped", note: "no recipient" };

  if (row.event_key === "voucher_returned" && !(await loadBookingVouchers(supabase, data.bookingId)).some((v) => v.returned)) {
    return { outcome: "skipped", note: "no voucher was given back" };
  }
  const { subject, html } = await renderEmail(supabase, row.event_key, data);
  for (const toEmail of recipients) {
    const { data: result, error } = await supabase.functions.invoke("send-customer-email", {
      body: { businessId: row.business_id, toEmail, subject, body: html },
    });
    if (error || !result?.success) {
      return { outcome: "retry", note: error?.message ?? result?.error ?? "send failed" };
    }
  }
  return { outcome: "sent" };
}

Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  if (!isAuthorized(req)) return json({ error: "Not allowed" }, 403);

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "",
    { auth: { persistSession: false, autoRefreshToken: false } },
  );

  const { data: claimed, error } = await supabase.rpc("claim_notifications", { p_limit: BATCH_SIZE });
  if (error) {
    console.error("claim_notifications failed:", error);
    return json({ error: "Could not read the email queue" }, 500);
  }

  const summary: Record<Outcome, number> = { sent: 0, skipped: 0, retry: 0 };
  for (const row of (claimed ?? []) as ClaimedRow[]) {
    let result: { outcome: Outcome; note?: string };
    try {
      result = await deliver(supabase, row);
    } catch (deliverError) {
      result = { outcome: "retry", note: deliverError instanceof Error ? deliverError.message : String(deliverError) };
    }
    summary[result.outcome] += 1;
    if (result.outcome === "retry") console.error(`notification ${row.id} (${row.event_key}) failed: ${result.note}`);

    const { error: finishError } = await supabase.rpc("finish_notification", {
      p_id: row.id,
      p_status: result.outcome,
      p_error: result.note ?? null,
    });
    if (finishError) console.error(`finish_notification ${row.id} failed:`, finishError);
  }

  return json({ processed: claimed?.length ?? 0, ...summary });
});

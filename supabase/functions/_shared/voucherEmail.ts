/**
 * Vouchers in booking emails.
 * - Cancellation email: a short note when a voucher was used for the cancelled
 *   appointment ("the team decides; you get an email if it is credited back").
 * - 'voucher_returned' email: which vouchers are usable again, how much is left
 *   and until when.
 * All values are HTML-escaped here; the results are ready-made HTML snippets.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";
import { escapeHtml, type EmailLanguage } from "./bookingEmailData.ts";

export interface BookingVoucher {
  code: string;
  cardType: "value" | "service_pass";
  returned: boolean;
  balanceCents: number;
  remainingVisits: number;
  expiresAt: string | null;
}

const LOCALE: Record<EmailLanguage, string> = { de: "de-DE", en: "en-US", th: "th-TH" };

const TEXT = {
  de: {
    note: (codes: string) => `Für diesen Termin wurde Ihr Gutschein ${codes} verwendet. Wird er wieder gutgeschrieben, bekommen Sie eine kurze E-Mail von uns.`,
    left: "Guthaben", visits: (n: number) => (n === 1 ? "1 Besuch" : `${n} Besuche`), validUntil: "gültig bis", noExpiry: "ohne Ablaufdatum",
  },
  en: {
    note: (codes: string) => `Your voucher ${codes} was used for this appointment. If it is credited back, we will send you a short email.`,
    left: "Balance", visits: (n: number) => (n === 1 ? "1 visit" : `${n} visits`), validUntil: "valid until", noExpiry: "no expiry date",
  },
  th: {
    note: (codes: string) => `นัดหมายนี้ใช้บัตรกำนัล ${codes} ของคุณ หากมีการคืนยอดให้ เราจะส่งอีเมลแจ้งคุณอีกครั้ง`,
    left: "ยอดคงเหลือ", visits: (n: number) => `${n} ครั้ง`, validUntil: "ใช้ได้ถึง", noExpiry: "ไม่มีวันหมดอายุ",
  },
} as const;

/** PostgREST types embedded rows as arrays even for many-to-one joins. */
function one<T>(value: T | T[] | null | undefined): T | null {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

interface VoucherRow {
  returned_at: string | null;
  card: {
    code: string;
    card_type: string;
    current_balance_cents: number | null;
    remaining_visits: number | null;
    expires_at: string | null;
  } | null;
}

export async function loadBookingVouchers(supabase: SupabaseClient, bookingId: string): Promise<BookingVoucher[]> {
  const { data, error } = await supabase
    .from("booking_gift_cards")
    .select("returned_at, card:gift_cards(code, card_type, current_balance_cents, remaining_visits, expires_at)")
    .eq("booking_id", bookingId);
  if (error) throw new Error(`Could not load the vouchers of booking ${bookingId}: ${error.message}`);
  return ((data ?? []) as unknown as VoucherRow[]).flatMap((row) => {
    const card = one(row.card);
    if (!card) return [];
    return [{
      code: card.code,
      cardType: card.card_type === "service_pass" ? "service_pass" : "value",
      returned: row.returned_at !== null,
      balanceCents: Number(card.current_balance_cents ?? 0),
      remainingVisits: Number(card.remaining_visits ?? 0),
      expiresAt: card.expires_at,
    }];
  });
}

export async function loadShopCurrency(supabase: SupabaseClient, businessId: string): Promise<string> {
  const { data } = await supabase
    .from("site_settings").select("value").eq("business_id", businessId).eq("key", "currency").maybeSingle();
  const raw = data?.value;
  if (!raw) return "EUR";
  try {
    const parsed = JSON.parse(raw);
    return typeof parsed === "string" ? parsed : String(raw);
  } catch {
    return String(raw);
  }
}

const strong = (code: string) => `<strong>${escapeHtml(code)}</strong>`;

/** Note for the cancellation email; empty when no voucher is still held for the booking. */
export function voucherNoteHtml(vouchers: BookingVoucher[], language: EmailLanguage): string {
  const held = vouchers.filter((voucher) => !voucher.returned);
  if (held.length === 0) return "";
  const codes = held.map((voucher) => strong(voucher.code)).join(", ");
  return `<p style="margin:16px 0;padding:12px 16px;border-radius:12px;background:#f5f5f4;color:#44403c">${TEXT[language].note(codes)}</p>`;
}

/** The vouchers given back for a booking: code, what is left, valid until. */
export function returnedVouchersHtml(vouchers: BookingVoucher[], language: EmailLanguage, currency: string): string {
  const text = TEXT[language];
  const locale = LOCALE[language];
  const rows = vouchers.filter((voucher) => voucher.returned).map((voucher) => {
    const left = voucher.cardType === "service_pass"
      ? text.visits(voucher.remainingVisits)
      : new Intl.NumberFormat(locale, { style: "currency", currency }).format(voucher.balanceCents / 100);
    const until = voucher.expiresAt
      ? `${text.validUntil} ${new Date(voucher.expiresAt).toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Berlin" })}`
      : text.noExpiry;
    return `<tr><td style="padding:6px 16px 6px 0;font-family:monospace;font-size:15px">${escapeHtml(voucher.code)}</td>`
      + `<td style="padding:6px 16px 6px 0">${text.left}: <strong>${escapeHtml(left)}</strong></td>`
      + `<td style="padding:6px 0;color:#78716c">${escapeHtml(until)}</td></tr>`;
  });
  if (rows.length === 0) return "";
  return `<table style="border-collapse:collapse;margin:16px 0;font-size:15px">${rows.join("")}</table>`;
}

/**
 * Puts the voucher note into a shop's own cancellation template that has no
 * {{voucher_note}}: right after the appointment details, else before </body>.
 */
export function injectVoucherNote(templateBody: string, filledHtml: string, note: string): string {
  if (!note || templateBody.includes("{{voucher_note}}")) return filledHtml;
  const timeAt = templateBody.indexOf("{{booking_time}}");
  if (timeAt >= 0) {
    // Same position in the filled HTML: count the </table> before the time in the template.
    const tablesBefore = templateBody.slice(0, timeAt).split("</table>").length - 1;
    let index = -1;
    for (let i = 0; i <= tablesBefore; i++) {
      index = filledHtml.indexOf("</table>", index + 1);
      if (index < 0) break;
    }
    if (index >= 0) {
      const at = index + "</table>".length;
      return filledHtml.slice(0, at) + note + filledHtml.slice(at);
    }
  }
  const bodyEnd = filledHtml.lastIndexOf("</body>");
  return bodyEnd >= 0 ? filledHtml.slice(0, bodyEnd) + note + filledHtml.slice(bodyEnd) : filledHtml + note;
}

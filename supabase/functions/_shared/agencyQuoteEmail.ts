/**
 * Emails around an agency's quote (Angebot), sent from the agency's own mailbox
 * under its own brand (white label: nothing names the platform).
 *   - renderQuoteEmail: the quote PDF + a link to view and accept it online.
 *   - renderAcceptedEmail: thank-you to the customer, with the payment link when there is one.
 *   - renderAgencyNoticeEmail: tells the agency a quote was accepted or declined.
 */
import { escapeHtml } from "./marketingEmail.ts";

export type QuoteLanguage = "de" | "en" | "th";

export const quoteLanguageOf = (value: unknown): QuoteLanguage => (value === "en" || value === "th" ? value : "de");

const TEXT = {
  de: {
    subject: "Ihr Angebot {number} von {seller}",
    greeting: "Guten Tag {name},",
    body: "vielen Dank für Ihr Interesse. Anbei erhalten Sie unser Angebot {number}.",
    summary: "Einmalig: {oneTime} · Monatlich: {monthly} (zzgl. MwSt., falls ausgewiesen).",
    valid: "Das Angebot gilt bis {valid}.",
    cta: "Angebot ansehen und annehmen",
    thanks: "Wir freuen uns auf die Zusammenarbeit!",
    acceptedSubject: "Danke für Ihre Zusage – Angebot {number}",
    acceptedBody: "vielen Dank, Sie haben das Angebot {number} angenommen. Wir melden uns in Kürze für die nächsten Schritte.",
    payCta: "Rechnung ansehen und bezahlen",
    noticeAccepted: "{customer} hat das Angebot {number} angenommen.",
    noticeDeclined: "{customer} hat das Angebot {number} abgelehnt.",
    noticeStripe: "Die Rechnung wurde in Ihrem Stripe-Konto erstellt.",
    noticeStripeFailed: "Die Rechnung konnte in Stripe nicht erstellt werden: {error}",
    locale: "de-DE",
  },
  en: {
    subject: "Your quote {number} from {seller}",
    greeting: "Hello {name},",
    body: "thank you for your interest. Please find our quote {number} attached.",
    summary: "One-time: {oneTime} · Monthly: {monthly} (plus VAT where shown).",
    valid: "The quote is valid until {valid}.",
    cta: "View and accept the quote",
    thanks: "We look forward to working with you!",
    acceptedSubject: "Thank you for accepting quote {number}",
    acceptedBody: "thank you, you have accepted quote {number}. We will be in touch shortly about the next steps.",
    payCta: "View and pay the invoice",
    noticeAccepted: "{customer} accepted quote {number}.",
    noticeDeclined: "{customer} declined quote {number}.",
    noticeStripe: "The invoice was created in your Stripe account.",
    noticeStripeFailed: "The invoice could not be created in Stripe: {error}",
    locale: "en-GB",
  },
  th: {
    subject: "ใบเสนอราคา {number} จาก {seller}",
    greeting: "เรียน {name}",
    body: "ขอบคุณที่สนใจ แนบใบเสนอราคา {number} มาพร้อมอีเมลนี้",
    summary: "ครั้งเดียว: {oneTime} · รายเดือน: {monthly} (ยังไม่รวมภาษีมูลค่าเพิ่ม หากระบุไว้)",
    valid: "ใบเสนอราคานี้มีผลถึง {valid}",
    cta: "ดูและยอมรับใบเสนอราคา",
    thanks: "เรายินดีที่จะได้ร่วมงานกับคุณ",
    acceptedSubject: "ขอบคุณที่ยอมรับใบเสนอราคา {number}",
    acceptedBody: "ขอบคุณ คุณได้ยอมรับใบเสนอราคา {number} แล้ว เราจะติดต่อกลับเร็วๆ นี้เพื่อขั้นตอนถัดไป",
    payCta: "ดูและชำระใบแจ้งหนี้",
    noticeAccepted: "{customer} ยอมรับใบเสนอราคา {number} แล้ว",
    noticeDeclined: "{customer} ปฏิเสธใบเสนอราคา {number}",
    noticeStripe: "สร้างใบแจ้งหนี้ในบัญชี Stripe ของคุณแล้ว",
    noticeStripeFailed: "สร้างใบแจ้งหนี้ใน Stripe ไม่สำเร็จ: {error}",
    locale: "th-TH",
  },
} as const;

const SAFE_COLOR = /^#[0-9A-Fa-f]{6}$/;
const fill = (template: string, values: Record<string, string>) =>
  Object.entries(values).reduce((text, [key, value]) => text.split(`{${key}}`).join(value), template);

const money = (cents: number, locale: string) => {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} EUR`;
  }
};

const day = (iso: string, locale: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(iso)
    ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`))
    : iso;

export interface Brand {
  name: string;
  logoUrl: string | null;
  color: string | null;
}

function layout(language: QuoteLanguage, brand: Brand, lines: string[], button?: { label: string; url: string }) {
  const color = brand.color && SAFE_COLOR.test(brand.color) ? brand.color : "#1A1714";
  const logo = brand.logoUrl?.startsWith("https://")
    ? `<img src="${escapeHtml(brand.logoUrl)}" alt="${escapeHtml(brand.name)}" height="40" style="height:40px;margin:0 0 24px">`
    : `<p style="font-size:18px;font-weight:700;margin:0 0 24px;color:${color}">${escapeHtml(brand.name)}</p>`;
  const paragraphs = lines.map((line) => `<p style="margin:0 0 14px;line-height:1.6">${escapeHtml(line)}</p>`).join("");
  const cta = button?.url.startsWith("https://")
    ? `<p style="margin:22px 0"><a href="${escapeHtml(button.url)}" style="display:inline-block;background:${color};color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">${escapeHtml(button.label)}</a></p>`
    : "";
  const html = `<!doctype html><html lang="${language}"><body style="margin:0;background:#f6f3ee;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1714;padding:32px 16px">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:32px">${logo}${paragraphs}${cta}</div></body></html>`;
  const text = [...lines, ...(button ? [`${button.label}: ${button.url}`] : [])].join("\n\n");
  return { html, text };
}

export interface QuoteEmailData {
  number: string;
  sellerName: string;
  contactName: string;
  oneTimeCents: number;
  monthlyCents: number;
  validUntil: string;
  url: string;
  brand: Brand;
}

export function renderQuoteEmail(language: QuoteLanguage, data: QuoteEmailData) {
  const t = TEXT[language];
  const values = {
    number: data.number, seller: data.sellerName, name: data.contactName,
    oneTime: money(data.oneTimeCents, t.locale), monthly: money(data.monthlyCents, t.locale), valid: day(data.validUntil, t.locale),
  };
  const lines = [fill(t.greeting, values), fill(t.body, values), fill(t.summary, values), fill(t.valid, values)];
  const { html, text } = layout(language, data.brand, [...lines, t.thanks, data.sellerName], { label: t.cta, url: data.url });
  return { subject: fill(t.subject, values), html, text };
}

export function renderAcceptedEmail(language: QuoteLanguage, data: { number: string; contactName: string; sellerName: string; payUrl: string | null; brand: Brand }) {
  const t = TEXT[language];
  const values = { number: data.number, name: data.contactName };
  const lines = [fill(t.greeting, values), fill(t.acceptedBody, values), data.sellerName];
  const { html, text } = layout(language, data.brand, lines, data.payUrl ? { label: t.payCta, url: data.payUrl } : undefined);
  return { subject: fill(t.acceptedSubject, values), html, text };
}

export function renderAgencyNoticeEmail(data: {
  number: string; customer: string; accepted: boolean; stripe: "created" | "failed" | "none"; stripeError?: string; brand: Brand;
}) {
  const t = TEXT.de;
  const values = { number: data.number, customer: data.customer, error: data.stripeError ?? "" };
  const lines = [fill(data.accepted ? t.noticeAccepted : t.noticeDeclined, values)];
  if (data.stripe === "created") lines.push(t.noticeStripe);
  if (data.stripe === "failed") lines.push(fill(t.noticeStripeFailed, values));
  const { html, text } = layout("de", data.brand, lines);
  return { subject: lines[0], html, text };
}

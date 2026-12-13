/**
 * The email that carries an agency's invoice PDF to its customer, sent from the
 * agency's own mailbox under its own brand (white label: nothing names the platform).
 */
import { escapeHtml } from "./marketingEmail.ts";

export type InvoiceEmailLanguage = "de" | "en" | "th";

export interface InvoiceEmailData {
  invoiceNumber: string;
  sellerName: string;
  buyerName: string;
  grossCents: number;
  currency: string;
  dueDate: string;
  periodStart: string;
  periodEnd: string;
  brandName: string;
  logoUrl: string | null;
  color: string;
}

const TEXT = {
  de: {
    subject: "Rechnung {number} von {seller}",
    greeting: "Guten Tag {buyer},",
    body: "anbei erhalten Sie die Rechnung {number} für den Zeitraum {period}.",
    amount: "Betrag: {amount}, zahlbar bis {due}.",
    attached: "Die Rechnung liegt als PDF (E-Rechnung im ZUGFeRD-Format) bei.",
    thanks: "Vielen Dank!",
    locale: "de-DE",
  },
  en: {
    subject: "Invoice {number} from {seller}",
    greeting: "Hello {buyer},",
    body: "please find attached invoice {number} for the period {period}.",
    amount: "Amount: {amount}, due by {due}.",
    attached: "The invoice is attached as a PDF (ZUGFeRD e-invoice).",
    thanks: "Thank you!",
    locale: "en-GB",
  },
  th: {
    subject: "ใบแจ้งหนี้ {number} จาก {seller}",
    greeting: "เรียน {buyer}",
    body: "แนบใบแจ้งหนี้ {number} สำหรับรอบบริการ {period} มาพร้อมอีเมลนี้",
    amount: "ยอดชำระ: {amount} กำหนดชำระภายใน {due}",
    attached: "ใบแจ้งหนี้แนบเป็นไฟล์ PDF (ใบแจ้งหนี้อิเล็กทรอนิกส์ ZUGFeRD)",
    thanks: "ขอบคุณ",
    locale: "th-TH",
  },
} as const;

const SAFE_COLOR = /^#[0-9A-Fa-f]{6}$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function invoiceLanguageOf(value: unknown): InvoiceEmailLanguage {
  return value === "en" || value === "th" ? value : "de";
}

const fill = (template: string, values: Record<string, string>) =>
  Object.entries(values).reduce((text, [key, value]) => text.split(`{${key}}`).join(value), template);

function formatDay(day: string, locale: string): string {
  if (!ISO_DAY.test(day)) return day;
  return new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
}

function formatMoney(cents: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

export function renderInvoiceEmail(language: InvoiceEmailLanguage, data: InvoiceEmailData) {
  const text = TEXT[language];
  const values = {
    number: data.invoiceNumber,
    seller: data.sellerName,
    buyer: data.buyerName,
    period: `${formatDay(data.periodStart, text.locale)} – ${formatDay(data.periodEnd, text.locale)}`,
    amount: formatMoney(data.grossCents, data.currency || "EUR", text.locale),
    due: formatDay(data.dueDate, text.locale),
  };
  const lines = [fill(text.greeting, values), fill(text.body, values), fill(text.amount, values), text.attached, text.thanks, data.sellerName];
  const color = SAFE_COLOR.test(data.color) ? data.color : "#1A1714";
  const logo = data.logoUrl?.startsWith("https://")
    ? `<img src="${escapeHtml(data.logoUrl)}" alt="${escapeHtml(data.brandName)}" height="40" style="height:40px;margin:0 0 24px">`
    : `<p style="font-size:18px;font-weight:700;margin:0 0 24px;color:${color}">${escapeHtml(data.brandName)}</p>`;
  const paragraphs = lines.map((line) => `<p style="margin:0 0 14px;line-height:1.6">${escapeHtml(line)}</p>`).join("");
  const html = `<!doctype html><html lang="${language}"><body style="margin:0;background:#f5f3f0;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1714;padding:32px 16px">
<div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:32px">${logo}${paragraphs}</div></body></html>`;
  return { subject: fill(text.subject, values), html, text: lines.join("\n\n") };
}

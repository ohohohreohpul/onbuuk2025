/**
 * A4 quote PDF drawn in the browser (same jsPDF layout as the agency invoices):
 * seller letterhead, recipient, number/date/validity, one-time and monthly lines,
 * net / VAT / total per kind. Loaded on demand so the portal stays light.
 */
import type { QuoteItem, QuoteLanguage, QuoteRecipient, Seller } from './sellingTypes';
import { quoteTotals, lineTotal } from './sellingRules';
import { fill, formatDay, formatMoney, pdfDocText } from './quoteDocText';

export interface PrintableQuote {
  quote_number: string;
  language: QuoteLanguage;
  recipient: QuoteRecipient;
  intro: string | null;
  items: QuoteItem[];
  vat_bps: number;
  is_small_business: boolean;
  valid_until: string;
  sent_at?: string | null;
  created_at?: string;
}

const MARGIN = 20;
const RIGHT = 190;
const LINE = 5.5;
const PAGE_BOTTOM = 275;
const COLUMN_QTY = 125;
const COLUMN_UNIT = 158;
const ITEM_WIDTH = 92;

export async function quotePdfBlob(quote: PrintableQuote, seller: Seller): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const t = pdfDocText(quote.language);
  const money = (cents: number) => formatMoney(cents, t.locale);
  const pdf = new jsPDF({ unit: 'mm', format: 'a4' });
  let y = MARGIN;
  const ensureRoom = (needed: number) => {
    if (y + needed <= PAGE_BOTTOM) return;
    pdf.addPage();
    y = MARGIN;
  };

  // Letterhead (right)
  const sellerLines = [seller.name, seller.street, [seller.zip, seller.city].filter(Boolean).join(' '), seller.phone, seller.email]
    .filter((line): line is string => Boolean(line && line.trim()));
  pdf.setFont('helvetica', 'bold').setFontSize(13);
  sellerLines.forEach((line, index) => {
    pdf.text(line, RIGHT, y + index * LINE, { align: 'right' });
    if (index === 0) pdf.setFont('helvetica', 'normal').setFontSize(10);
  });

  // Recipient (left)
  y = 60;
  const r = quote.recipient;
  [r.company_name, r.contact_name, r.street, [r.zip, r.city].filter(Boolean).join(' ')]
    .filter((line): line is string => Boolean(line && line.trim()))
    .forEach((line, index) => pdf.text(line, MARGIN, y + index * LINE));

  // Title + meta
  y = 92;
  pdf.setFont('helvetica', 'bold').setFontSize(16).text(`${t.title} ${quote.quote_number}`, MARGIN, y);
  pdf.setFont('helvetica', 'normal').setFontSize(10);
  const issued = (quote.sent_at ?? quote.created_at ?? new Date().toISOString()).slice(0, 10);
  [`${t.date}: ${formatDay(issued, t.locale)}`, `${t.validUntil}: ${formatDay(quote.valid_until, t.locale)}`]
    .forEach((line, index) => pdf.text(line, MARGIN, y + 8 + index * LINE));
  y += 8 + 2 * LINE + 6;

  if (quote.intro) {
    const lines = pdf.splitTextToSize(quote.intro, RIGHT - MARGIN) as string[];
    ensureRoom(lines.length * LINE);
    pdf.text(lines, MARGIN, y);
    y += lines.length * LINE + 4;
  }

  const totals = quoteTotals(quote.items, quote.vat_bps, quote.is_small_business);
  const groups: { kind: QuoteItem['kind']; heading: string; net: number; vat: number; gross: number; suffix: string }[] = [
    { kind: 'one_time', heading: t.oneTime, net: totals.oneTimeNet, vat: totals.oneTimeVat, gross: totals.oneTimeGross, suffix: '' },
    { kind: 'monthly', heading: t.monthly, net: totals.monthlyNet, vat: totals.monthlyVat, gross: totals.monthlyGross, suffix: ` ${t.perMonth}` },
  ];

  for (const group of groups) {
    const items = quote.items.filter((item) => item.kind === group.kind);
    if (items.length === 0) continue;
    ensureRoom(30);
    pdf.setFont('helvetica', 'bold').setFontSize(11).text(group.heading, MARGIN, y);
    y += 6;
    pdf.setFontSize(9).setTextColor(110);
    pdf.text(t.item, MARGIN, y);
    pdf.text(t.quantity, COLUMN_QTY, y, { align: 'right' });
    pdf.text(t.unit, COLUMN_UNIT, y, { align: 'right' });
    pdf.text(t.total, RIGHT, y, { align: 'right' });
    pdf.setDrawColor(200).line(MARGIN, y + 2, RIGHT, y + 2);
    pdf.setTextColor(26).setFont('helvetica', 'normal').setFontSize(10);
    y += 7;
    for (const item of items) {
      const label = pdf.splitTextToSize(item.label, ITEM_WIDTH) as string[];
      ensureRoom(label.length * LINE + 2);
      pdf.text(label, MARGIN, y);
      pdf.text(String(item.quantity), COLUMN_QTY, y, { align: 'right' });
      pdf.text(money(item.unit_cents), COLUMN_UNIT, y, { align: 'right' });
      pdf.text(`${money(lineTotal(item))}${group.suffix}`, RIGHT, y, { align: 'right' });
      y += label.length * LINE + 1.5;
    }
    ensureRoom(20);
    pdf.line(120, y, RIGHT, y);
    y += 5;
    const sums: [string, number, boolean][] = quote.is_small_business
      ? [[t.gross, group.gross, true]]
      : [[t.net, group.net, false], [fill(t.vat, { rate: quote.vat_bps / 100 }), group.vat, false], [t.gross, group.gross, true]];
    for (const [label, cents, isBold] of sums) {
      pdf.setFont('helvetica', isBold ? 'bold' : 'normal');
      pdf.text(label, COLUMN_UNIT, y, { align: 'right' });
      pdf.text(`${money(cents)}${group.suffix}`, RIGHT, y, { align: 'right' });
      y += LINE;
    }
    pdf.setFont('helvetica', 'normal');
    y += 6;
  }

  const footer = [
    ...(quote.is_small_business ? [t.smallBusiness] : []),
    t.closing,
  ];
  for (const paragraph of footer) {
    const lines = pdf.splitTextToSize(paragraph, RIGHT - MARGIN) as string[];
    ensureRoom(lines.length * LINE + 2);
    pdf.text(lines, MARGIN, y);
    y += lines.length * LINE + 3;
  }

  const taxLine = [seller.tax_number ? `${t.taxNumber}: ${seller.tax_number}` : null, seller.vat_id ? `${t.vatId}: ${seller.vat_id}` : null]
    .filter(Boolean).join(' · ');
  if (taxLine) {
    pdf.setFontSize(8).setTextColor(120).text(taxLine, MARGIN, 287);
  }
  return pdf.output('blob');
}

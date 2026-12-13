/**
 * The words on a German invoice (§14 UStG), separate from the PDF drawing so
 * they can be tested: number, invoice + service date, seller tax number, lines,
 * net / VAT / gross, Kleinunternehmer note, voucher payment.
 */

export interface InvoiceItem {
  description: string;
  quantity: number;
  unit_gross_cents: number;
  vat_bps: number;
  /** Net unit price; set (with Invoice.prices_are_net) when the seller prices net, e.g. B2B fees. */
  unit_net_cents?: number;
}

export interface InvoiceSeller {
  name: string;
  address: string | null;
  phone: string | null;
  tax_number: string | null;
  vat_id: string | null;
  footer: string | null;
}

/** Company customer (B2B), snapshot from issue_booking_invoice(); null for private customers. */
export interface InvoiceBuyer {
  company: string;
  vat_id?: string;
  reference?: string;
  street?: string;
  postcode?: string;
  city?: string;
  country: string;
}

/** Bank transfer details: printed under the totals and encoded in the XML (SEPA credit transfer). */
export interface InvoicePayment {
  due_date: string;
  iban: string;
  bic: string | null;
  bank_name: string | null;
  /** Verwendungszweck, usually the invoice number. */
  reference: string;
}

export interface Invoice {
  invoice_number: string;
  issued_at: string;
  service_date: string | null;
  seller: InvoiceSeller;
  customer_name: string;
  customer_email: string | null;
  customer_address: string | null;
  buyer?: InvoiceBuyer | null;
  items: InvoiceItem[];
  vat_bps: number;
  is_small_business: boolean;
  net_cents: number;
  vat_cents: number;
  gross_cents: number;
  paid_with_voucher_cents: number;
  currency: string;
  /** Lines carry unit_net_cents and are printed net (VAT added on the total). */
  prices_are_net?: boolean;
  /** Leistungszeitraum for recurring fees (instead of one service_date). */
  service_period?: { start: string; end: string } | null;
  /** Seller's number for the buyer, e.g. K-0007. */
  customer_number?: string | null;
  payment?: InvoicePayment | null;
}

export interface InvoiceText {
  title: string;
  meta: string[];
  /** Header of the unit price column. */
  unitHeader: string;
  seller: string[];
  sellerTax: string | null;
  customer: string[];
  lines: { description: string; quantity: string; unit: string; total: string }[];
  totals: [string, string][];
  notes: string[];
  footer: string | null;
}

const money = (cents: number, currency: string) =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(cents / 100).replace(/\u00a0/g, ' ');

const germanDate = (value: string) => {
  const [year, month, day] = value.slice(0, 10).split('-');
  return `${day}.${month}.${year}`;
};

/**
 * Invoice date in German time: the number year is taken in Europe/Berlin, so an
 * invoice issued on 31.12. at 23:30 must also be dated 31.12., not by UTC.
 */
export function issueDate(invoice: Pick<Invoice, 'issued_at'>): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date(invoice.issued_at));
}

const present = (line: string | null | undefined): line is string => Boolean(line);

function customerLines(invoice: Invoice): string[] {
  const buyer = invoice.buyer;
  if (!buyer) return [invoice.customer_name, invoice.customer_address].filter(present);
  return [
    buyer.company,
    invoice.customer_name && invoice.customer_name !== buyer.company ? `z. Hd. ${invoice.customer_name}` : null,
    invoice.customer_address,
    buyer.vat_id && `USt-IdNr.: ${buyer.vat_id}`,
    buyer.reference && `Ihre Referenz: ${buyer.reference}`,
  ].filter(present);
}

/** The unit price a line is printed with: net for net-priced invoices, else gross. */
export const printedUnitCents = (invoice: Pick<Invoice, 'prices_are_net'>, item: InvoiceItem): number =>
  invoice.prices_are_net ? item.unit_net_cents ?? item.unit_gross_cents : item.unit_gross_cents;

function metaLines(invoice: Invoice): string[] {
  const period = invoice.service_period;
  return [
    `Rechnungsdatum: ${germanDate(issueDate(invoice))}`,
    invoice.service_date ? `Leistungsdatum: ${germanDate(invoice.service_date)}` : null,
    period ? `Leistungszeitraum: ${germanDate(period.start)} – ${germanDate(period.end)}` : null,
    invoice.customer_number ? `Kundennummer: ${invoice.customer_number}` : null,
  ].filter(present);
}

function paymentNotes(invoice: Invoice, format: (cents: number) => string): string[] {
  const payment = invoice.payment;
  if (!payment) return [];
  const bank = [payment.bank_name, `IBAN ${payment.iban}`, payment.bic && `BIC ${payment.bic}`].filter(present).join(' · ');
  return [
    `Bitte überweisen Sie ${format(invoice.gross_cents)} bis zum ${germanDate(payment.due_date)} ohne Abzug.`,
    `Bankverbindung: ${bank}`,
    `Verwendungszweck: ${payment.reference}`,
  ];
}

export function invoiceText(invoice: Invoice): InvoiceText {
  const format = (cents: number) => money(cents, invoice.currency || 'EUR');
  const seller = invoice.seller;
  const sellerTax = seller.vat_id
    ? `USt-IdNr.: ${seller.vat_id}`
    : seller.tax_number ? `Steuernummer: ${seller.tax_number}` : null;

  const totals: [string, string][] = invoice.is_small_business || invoice.vat_bps === 0
    ? [['Gesamtbetrag', format(invoice.gross_cents)]]
    : [
        ['Nettobetrag', format(invoice.net_cents)],
        [`zzgl. ${invoice.vat_bps / 100} % USt.`, format(invoice.vat_cents)],
        ['Gesamtbetrag', format(invoice.gross_cents)],
      ];

  const notes: string[] = [];
  if (invoice.is_small_business) notes.push('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  if (invoice.paid_with_voucher_cents > 0) notes.push(`Davon mit Gutschein bezahlt: ${format(invoice.paid_with_voucher_cents)}`);
  notes.push(...paymentNotes(invoice, format));

  return {
    title: `Rechnung Nr. ${invoice.invoice_number}`,
    meta: metaLines(invoice),
    unitHeader: invoice.prices_are_net ? 'Einzelpreis netto' : 'Einzelpreis',
    seller: [seller.name, seller.address, seller.phone].filter(present),
    sellerTax,
    customer: customerLines(invoice),
    lines: invoice.items.map((item) => ({
      description: item.description,
      quantity: String(item.quantity),
      unit: format(printedUnitCents(invoice, item)),
      total: format(printedUnitCents(invoice, item) * item.quantity),
    })),
    totals,
    notes,
    footer: seller.footer,
  };
}

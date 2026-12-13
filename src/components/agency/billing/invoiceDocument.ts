/**
 * Turns a stored agency invoice into the printable E-Rechnung model of src/lib/invoice
 * (PDF + ZUGFeRD XML). Everything comes from the immutable snapshot, so a reprint is
 * always the same invoice.
 */
import type { Invoice } from '../../../lib/invoice/invoiceText';
import type { AgencyInvoice } from './invoiceTypes';

/** Noon UTC is the same calendar day in Germany: the printed date is the stored issue date. */
const issuedAtFor = (issueDate: string) => `${issueDate.slice(0, 10)}T12:00:00Z`;

const BPS_PER_UNIT = 10_000;

const joinAddress = (street?: string, zip?: string, city?: string): string | null => {
  const place = [zip, city].filter(Boolean).join(' ');
  const line = [street, place].filter(Boolean).join(', ');
  return line || null;
};

/** Name, address and phone are in the letterhead; the footer adds the contact email. */
const sellerFooter = (invoice: AgencyInvoice): string | null =>
  invoice.seller.email ? `${invoice.seller.name} · E-Mail: ${invoice.seller.email}` : null;

export function toPrintableInvoice(invoice: AgencyInvoice): Invoice {
  const { seller, buyer } = invoice;
  const vatBps = invoice.is_small_business ? 0 : invoice.vat_bps;
  return {
    invoice_number: invoice.invoice_number,
    issued_at: issuedAtFor(invoice.issue_date),
    service_date: null,
    service_period: { start: invoice.period_start, end: invoice.period_end },
    customer_number: buyer.customer_number ?? null,
    seller: {
      name: seller.name,
      address: joinAddress(seller.street, seller.zip, seller.city),
      phone: seller.phone ?? null,
      tax_number: seller.tax_number ?? null,
      vat_id: seller.vat_id ?? null,
      footer: sellerFooter(invoice),
    },
    customer_name: buyer.contact || buyer.company,
    customer_email: buyer.email ?? null,
    customer_address: joinAddress(buyer.street, buyer.zip, buyer.city),
    buyer: {
      company: buyer.company,
      vat_id: buyer.vat_id,
      street: buyer.street,
      postcode: buyer.zip,
      city: buyer.city,
      country: buyer.country || 'DE',
    },
    items: invoice.items.map((item) => ({
      description: item.description,
      quantity: item.quantity,
      unit_net_cents: item.unit_net_cents,
      unit_gross_cents: Math.round((item.unit_net_cents * (BPS_PER_UNIT + vatBps)) / BPS_PER_UNIT),
      vat_bps: vatBps,
    })),
    prices_are_net: true,
    vat_bps: vatBps,
    is_small_business: invoice.is_small_business,
    net_cents: invoice.net_cents,
    vat_cents: invoice.vat_cents,
    gross_cents: invoice.gross_cents,
    paid_with_voucher_cents: 0,
    currency: invoice.currency || 'EUR',
    payment: {
      due_date: invoice.due_date,
      iban: seller.iban,
      bic: seller.bic ?? null,
      bank_name: seller.bank_name ?? null,
      reference: invoice.invoice_number,
    },
  };
}

export const invoiceFileName = (invoice: Pick<AgencyInvoice, 'invoice_number'>): string =>
  `${invoice.invoice_number.replace(/[^A-Za-z0-9-]/g, '_')}.pdf`;

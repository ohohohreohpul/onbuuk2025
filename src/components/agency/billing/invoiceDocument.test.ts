import { describe, expect, it } from 'vitest';
import { invoiceText, printedUnitCents } from '../../../lib/invoice/invoiceText';
import { lineNetCents, zugferdXml } from '../../../lib/invoice/zugferdXml';
import { invoiceFileName, toPrintableInvoice } from './invoiceDocument';
import type { AgencyInvoice } from './invoiceTypes';

const stored: AgencyInvoice = {
  id: 'i1', agency_id: 'a1', business_id: 'b1', business_name: 'Studio Sun', invoice_number: 'RE-2026-0001',
  issued_at: '2026-12-13T05:15:00Z', issue_date: '2026-12-13', period_start: '2026-12-13', period_end: '2027-01-12',
  due_date: '2026-12-27',
  items: [
    { kind: 'monthly', description: 'Paket Pro, Monatsgebühr 13.12.2026 – 12.01.2027', quantity: 1, unit_net_cents: 4900 },
    { kind: 'setup', description: 'Einmalige Einrichtungsgebühr', quantity: 1, unit_net_cents: 19990 },
  ],
  includes_setup: true, vat_bps: 1900, is_small_business: false, net_cents: 24890, vat_cents: 4729, gross_cents: 29619, currency: 'EUR',
  seller: {
    name: 'Rerd Solutions GbR', street: 'Hafenstraße 1', zip: '20095', city: 'Hamburg', country: 'DE',
    tax_number: '12/345/67890', email: 'hello@rerd.io', iban: 'DE89370400440532013000', bic: 'COBADEFFXXX', bank_name: 'Commerzbank',
  },
  buyer: { company: 'Studio Sun', contact: 'Anna Sun', street: 'Weg 5', zip: '22926', city: 'Ahrensburg', country: 'DE', customer_number: 'K-0007' },
  status: 'draft', sent_at: null, sent_to: null, paid_at: null, cancelled_at: null, replaces_invoice_id: null,
};

describe('toPrintableInvoice', () => {
  const printable = toPrintableInvoice(stored);

  it('prints net prices that add up to the stored totals', () => {
    expect(printable.prices_are_net).toBe(true);
    expect(lineNetCents(printable)).toEqual([4900, 19990]);
    expect(printedUnitCents(printable, printable.items[0])).toBe(4900);
    expect(printable.net_cents + printable.vat_cents).toBe(printable.gross_cents);
  });

  it('keeps the issue date, period, customer number and bank details', () => {
    expect(printable.issued_at).toBe('2026-12-13T12:00:00Z');
    expect(printable.service_period).toEqual({ start: '2026-12-13', end: '2027-01-12' });
    expect(printable.customer_number).toBe('K-0007');
    expect(printable.payment).toMatchObject({ iban: 'DE89370400440532013000', reference: 'RE-2026-0001', due_date: '2026-12-27' });
    const text = invoiceText(printable);
    expect(text.meta.join(' ')).toContain('Kundennummer: K-0007');
    expect(text.meta.join(' ')).toContain('Leistungszeitraum: 13.12.2026 – 12.01.2027');
    expect(text.notes.join(' ')).toContain('Verwendungszweck: RE-2026-0001');
    expect(text.unitHeader).toBe('Einzelpreis netto');
  });

  it('writes the agency as seller in the ZUGFeRD XML, never the platform', () => {
    const xml = zugferdXml(printable);
    expect(xml).toContain('Rerd Solutions GbR');
    expect(xml).toContain('DE89370400440532013000');
    expect(xml).not.toMatch(/zenno/i);
  });

  it('prints no VAT for Kleinunternehmer', () => {
    const small = toPrintableInvoice({ ...stored, is_small_business: true, vat_bps: 0, vat_cents: 0, gross_cents: 24890 });
    expect(small.items.every((item) => item.vat_bps === 0)).toBe(true);
    expect(small.vat_cents).toBe(0);
    expect(invoiceText(small).notes).toContain('Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.');
  });

  it('builds a safe file name', () => {
    expect(invoiceFileName({ invoice_number: 'RE-2026-0001' })).toBe('RE-2026-0001.pdf');
  });
});

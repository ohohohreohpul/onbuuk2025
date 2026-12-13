import { ChevronRight } from 'lucide-react';
import { displayStatus } from './billingRules';
import { formatMoney, formatPeriod } from './billingFormat';
import InvoiceStatusPill from './InvoiceStatusPill';
import type { AgencyInvoice } from './invoiceTypes';
import { useBillingText } from './useBillingText';

interface InvoiceRowsProps {
  invoices: readonly AgencyInvoice[];
  today: string;
  /** Show the customer's name (portal home); the customer popup already knows it. */
  showCustomer?: boolean;
  onOpen: (invoice: AgencyInvoice) => void;
}

/** One row per invoice: number, period, amount, status and a single button that opens the invoice popup. */
export default function InvoiceRows({ invoices, today, showCustomer = false, onOpen }: InvoiceRowsProps) {
  const { t, locale } = useBillingText();
  return (
    <ul className="divide-y divide-stone-100">
      {invoices.map((invoice) => {
        const isCancelled = invoice.status === 'cancelled';
        return (
          <li key={invoice.id} className="flex items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className={`truncate text-sm font-semibold tabular-nums text-[#1A1714] ${isCancelled ? 'line-through decoration-stone-400' : ''}`}>
                {invoice.invoice_number}
                {showCustomer && <span className="ml-2 font-normal text-stone-500">{invoice.business_name}</span>}
              </p>
              <p className="mt-0.5 truncate text-xs text-stone-500">{formatPeriod(invoice.period_start, invoice.period_end, locale)}</p>
            </div>
            <p className="hidden text-sm font-semibold tabular-nums text-[#1A1714] sm:block">{formatMoney(invoice.gross_cents, locale, invoice.currency)}</p>
            <InvoiceStatusPill status={displayStatus(invoice, today)} />
            <button type="button" onClick={() => onOpen(invoice)} aria-label={`${t.view} ${invoice.invoice_number}`}
              className="inline-flex shrink-0 items-center gap-1 rounded-full border border-stone-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-stone-700 transition hover:border-stone-300 hover:bg-white hover:text-[#1A1714] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1714]">
              {t.view}<ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </li>
        );
      })}
    </ul>
  );
}

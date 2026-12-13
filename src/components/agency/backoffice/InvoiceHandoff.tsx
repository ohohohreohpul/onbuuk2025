import { useState } from 'react';
import { Check, Copy, FileText } from 'lucide-react';
import { secondaryButton } from '../AgencyModal';
import type { AgencyClient } from '../agencyApi';
import { useBackofficeText } from './useBackofficeText';
import { customerDataText } from './customerDataText';
import { useCopyToClipboard } from './useCopyToClipboard';

/** "Monthly fee (€)" -> "Monthly fee": the amounts carry their own currency. */
const withoutUnit = (label: string): string => label.replace(/\s*\(€\)$/, '');

/**
 * Phase 1 invoice handoff: the agency writes the invoice in its own tool, so this shows the
 * customer data ready to copy. Automatic billing (E-Rechnung) is phase 2.
 */
export default function InvoiceHandoff({ client }: { client: AgencyClient }) {
  const { t, locale } = useBackofficeText();
  const [isOpen, setIsOpen] = useState(false);
  const { copy, isCopied } = useCopyToClipboard();
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' });

  if (!isOpen) {
    return (
      <button type="button" onClick={() => setIsOpen(true)} className={secondaryButton}>
        <FileText className="h-4 w-4" aria-hidden="true" />{t.invoiceCreate}
      </button>
    );
  }

  if (!client.profile) {
    return <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t.invoiceNeedsProfile}</p>;
  }

  const text = customerDataText(client.name, client.profile, {
    customerNumber: t.customerNumber, vatId: t.vatId, taxNumber: t.taxNumber, package: t.packageName,
    setupFee: withoutUnit(t.setupFee), monthlyFee: withoutUnit(t.monthlyFee), billingDay: t.billingDay,
  }, (cents) => money.format(cents / 100));

  return (
    <section aria-label={t.invoiceCreate} className="space-y-3 rounded-2xl border border-stone-200 p-4">
      <p className="text-sm leading-relaxed text-stone-600">{t.invoiceNote}</p>
      <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-xl bg-stone-50 p-3 font-mono text-xs leading-relaxed text-stone-700">{text}</pre>
      <button type="button" onClick={() => copy(text)} className={secondaryButton} aria-live="polite">
        {isCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
        {isCopied ? t.invoiceCopied : t.invoiceCopy}
      </button>
    </section>
  );
}

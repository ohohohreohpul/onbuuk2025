import { useState } from 'react';
import { fillText } from '../../../lib/bookingLanguage';
import { sendInvoiceEmail } from './billingApi';
import type { AgencyInvoice } from './invoiceTypes';
import { sendFailureText } from './sendFailureText';
import { useBillingText } from './useBillingText';

interface Progress {
  done: number;
  total: number;
}

/**
 * "Send all": one invoice after the other (each PDF is drawn in the browser), so one
 * failure never stops the rest. Ends with what was sent and what was not, and why.
 */
export function useBulkSend(onSent: (invoice: AgencyInvoice) => void) {
  const { t } = useBillingText();
  const [progress, setProgress] = useState<Progress | null>(null);
  const [result, setResult] = useState<{ sent: string | null; failed: string | null } | null>(null);

  const sendAll = async (invoices: readonly AgencyInvoice[]) => {
    if (progress || invoices.length === 0) return;
    setResult(null);
    const failures: string[] = [];
    let sent = 0;
    for (const [index, invoice] of invoices.entries()) {
      setProgress({ done: index + 1, total: invoices.length });
      try {
        onSent(await sendInvoiceEmail(invoice));
        sent += 1;
      } catch (error) {
        console.error(`Could not send invoice ${invoice.invoice_number}:`, error);
        failures.push(`${invoice.invoice_number} (${sendFailureText(t, error)})`);
      }
    }
    setProgress(null);
    setResult({
      sent: sent > 0 ? fillText(t.sendAllDone, { count: sent }) : null,
      failed: failures.length > 0 ? fillText(t.sendAllFailed, { list: failures.join('; ') }) : null,
    });
  };

  return { sendAll, progress, result, isSending: progress !== null };
}

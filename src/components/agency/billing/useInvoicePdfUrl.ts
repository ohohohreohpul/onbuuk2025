import { useEffect, useState } from 'react';
import { invoicePdfBlob } from './billingApi';
import type { AgencyInvoice } from './invoiceTypes';

/** A blob URL of the invoice PDF for the preview; revoked when the invoice or the popup goes away. */
export function useInvoicePdfUrl(invoice: AgencyInvoice) {
  const [url, setUrl] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  // The snapshot never changes, so the number identifies the PDF.
  const { invoice_number: number } = invoice;

  useEffect(() => {
    let created: string | null = null;
    let isCurrent = true;
    setUrl(null);
    setHasFailed(false);
    invoicePdfBlob(invoice)
      .then((blob) => {
        if (!isCurrent) return;
        created = URL.createObjectURL(blob);
        setUrl(created);
      })
      .catch((error) => {
        console.error('Could not draw the invoice PDF:', error);
        if (isCurrent) setHasFailed(true);
      });
    return () => {
      isCurrent = false;
      if (created) URL.revokeObjectURL(created);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the PDF only depends on the immutable snapshot
  }, [number]);

  return { url, hasFailed };
}

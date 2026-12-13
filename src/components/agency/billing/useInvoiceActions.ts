import { useState } from 'react';
import { fillText } from '../../../lib/bookingLanguage';
import { reissueInvoice, sendInvoiceEmail, setInvoiceStatus } from './billingApi';
import type { AgencyInvoice } from './invoiceTypes';
import { sendFailureText } from './sendFailureText';
import { useBillingText } from './useBillingText';

export type InvoiceAction = 'send' | 'paid' | 'unpaid' | 'cancel' | 'reissue';

interface Options {
  onChanged: (invoice: AgencyInvoice) => void;
  onReissued: (invoice: AgencyInvoice) => void;
}

/** Runs one action at a time and turns failures into a message for the popup. */
export function useInvoiceActions(invoice: AgencyInvoice, { onChanged, onReissued }: Options) {
  const { t } = useBillingText();
  const [busy, setBusy] = useState<InvoiceAction | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async (action: InvoiceAction, task: () => Promise<void>, toMessage: (failure: unknown) => string) => {
    if (busy) return;
    setBusy(action);
    setError(null);
    setNotice(null);
    try {
      await task();
    } catch (failure) {
      console.error(`Invoice action ${action} failed:`, failure);
      setError(toMessage(failure));
    } finally {
      setBusy(null);
    }
  };

  const saveFailure = (failure: unknown) =>
    fillText(t.actionFailed, { error: failure instanceof Error ? failure.message : String(failure) });

  return {
    busy,
    error,
    notice,
    send: () => run('send', async () => {
      const sent = await sendInvoiceEmail(invoice);
      onChanged(sent);
      setNotice(fillText(t.sentOk, { email: sent.sent_to ?? '' }));
    }, (failure) => sendFailureText(t, failure)),
    markPaid: () => run('paid', async () => onChanged(await setInvoiceStatus(invoice.id, 'paid')), saveFailure),
    markUnpaid: () => run('unpaid', async () => onChanged(await setInvoiceStatus(invoice.id, 'sent')), saveFailure),
    cancel: () => run('cancel', async () => onChanged(await setInvoiceStatus(invoice.id, 'cancelled')), saveFailure),
    reissue: () => run('reissue', async () => onReissued(await reissueInvoice(invoice.id)), saveFailure),
  };
}

import { fillText } from '../../../lib/bookingLanguage';
import { InvoiceSendError } from './billingApi';
import type { BillingText } from './billingText';

/** What the agency reads when an invoice could not be sent. */
export function sendFailureText(t: BillingText, error: unknown): string {
  if (error instanceof InvoiceSendError) return fillText(t[`send_${error.code}`], { error: error.message });
  return fillText(t.send_send_failed, { error: error instanceof Error ? error.message : String(error) });
}

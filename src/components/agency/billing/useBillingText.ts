import { useBrandedText } from '../../../lib/useBrandedText';
import { BILLING_TEXT } from './billingText';

/** Billing texts in the admin language, never naming the platform on an agency's own address. */
export const useBillingText = () => useBrandedText(BILLING_TEXT);

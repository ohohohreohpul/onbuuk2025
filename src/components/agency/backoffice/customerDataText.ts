import type { ClientProfile } from './clientProfile';

export interface CustomerDataLabels {
  customerNumber: string;
  vatId: string;
  taxNumber: string;
  package: string;
  setupFee: string;
  monthlyFee: string;
  billingDay: string;
}

/** K-0001 style; numbers above 9999 keep all digits (same rule as private.format_customer_number). */
export function formatCustomerNumber(customerNumber: number): string {
  const digits = String(Math.max(0, Math.trunc(customerNumber)));
  return `K-${digits.padStart(4, '0')}`;
}

const line = (label: string, value: string | null | undefined): string[] => (value ? [`${label}: ${value}`] : []);

/**
 * Copy-ready customer block for writing the invoice in the agency's own invoicing tool
 * (automatic billing is phase 2). Empty fields are left out.
 */
export function customerDataText(
  shopName: string,
  profile: ClientProfile,
  labels: CustomerDataLabels,
  formatMoney: (cents: number) => string,
): string {
  const cityLine = [profile.zip, profile.city].filter(Boolean).join(' ');
  return [
    shopName,
    ...(profile.owner_name ? [profile.owner_name] : []),
    ...(profile.street ? [profile.street] : []),
    ...(cityLine ? [cityLine] : []),
    profile.country,
    ...(profile.email ? [profile.email] : []),
    ...(profile.phone ? [profile.phone] : []),
    '',
    `${labels.customerNumber}: ${profile.customer_label || formatCustomerNumber(profile.customer_number)}`,
    ...line(labels.vatId, profile.vat_id),
    ...line(labels.taxNumber, profile.tax_number),
    ...line(labels.package, profile.package_name),
    ...(profile.setup_fee_cents > 0 ? [`${labels.setupFee}: ${formatMoney(profile.setup_fee_cents)}`] : []),
    ...(profile.monthly_fee_cents > 0 ? [`${labels.monthlyFee}: ${formatMoney(profile.monthly_fee_cents)}`] : []),
    `${labels.billingDay}: ${profile.billing_day}.`,
  ].join('\n');
}

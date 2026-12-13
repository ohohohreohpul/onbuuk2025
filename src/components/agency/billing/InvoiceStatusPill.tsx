import type { InvoiceDisplayStatus } from './billingRules';
import { useBillingText } from './useBillingText';

const STYLE: Record<InvoiceDisplayStatus, string> = {
  ready: 'bg-sky-50 text-sky-800 ring-sky-200',
  open: 'bg-amber-50 text-amber-800 ring-amber-200',
  overdue: 'bg-red-50 text-red-700 ring-red-200',
  paid: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  cancelled: 'bg-stone-100 text-stone-500 ring-stone-200',
};

export default function InvoiceStatusPill({ status }: { status: InvoiceDisplayStatus }) {
  const { t } = useBillingText();
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${STYLE[status]}`}>
      {t[`status_${status}`]}
    </span>
  );
}

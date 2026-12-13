import { useState } from 'react';
import { CalendarClock } from 'lucide-react';
import { fillText } from '../../../lib/bookingLanguage';
import type { AgencyClient } from '../agencyApi';
import { berlinToday } from './billingRules';
import { formatDay, formatMoney } from './billingFormat';
import InvoiceModal from './InvoiceModal';
import InvoiceRows from './InvoiceRows';
import type { AgencyBilling } from './useAgencyBilling';
import { nextInvoicePreview } from './nextInvoice';
import { useBillingText } from './useBillingText';

interface InvoicesTabProps {
  client: AgencyClient;
  billing: AgencyBilling;
  isOwner: boolean;
}

/** The customer's invoices plus when the next one comes; each row opens the invoice popup. */
export default function InvoicesTab({ client, billing, isOwner }: InvoicesTabProps) {
  const { t } = useBillingText();
  const [openId, setOpenId] = useState<string | null>(null);
  const today = berlinToday();
  const invoices = billing.invoices.filter((invoice) => invoice.business_id === client.id);
  const openInvoice = invoices.find((invoice) => invoice.id === openId) ?? null;
  const recipient = client.profile?.email ?? openInvoice?.buyer.email ?? null;

  return (
    <div className="space-y-4">
      <NextInvoiceLine client={client} billing={billing} isOwner={isOwner} today={today} />

      {invoices.length === 0 ? (
        <p className="py-6 text-center text-sm text-stone-500">{t.emptyCustomer}</p>
      ) : (
        <InvoiceRows invoices={invoices} today={today} onOpen={(invoice) => setOpenId(invoice.id)} />
      )}

      {openInvoice && (
        <InvoiceModal key={openInvoice.id} invoice={openInvoice} recipient={recipient} isOwner={isOwner}
          onClose={() => setOpenId(null)} onChanged={billing.replaceInvoice}
          onReissued={(created) => {
            billing.replaceInvoice(created);
            setOpenId(created.id);
          }} />
      )}
      {billing.state === 'error' && <p role="alert" className="text-sm text-red-700">{t.loadFailed}</p>}
    </div>
  );
}

function NextInvoiceLine({ client, billing, isOwner, today }: InvoicesTabProps & { today: string }) {
  const { t, locale } = useBillingText();
  if (!billing.settings) {
    return <p role="status" className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{isOwner ? t.settingsMissing : t.settingsMissingStaff}</p>;
  }
  const own = billing.invoices.filter((invoice) => invoice.business_id === client.id);
  const preview = client.profile ? nextInvoicePreview(client.profile, own, billing.settings, today) : null;
  if (!preview) return <p className="rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-600">{t.noNextInvoice}</p>;

  const amount = `${formatMoney(preview.grossCents, locale)}${preview.withSetup ? ` (${t.withSetup})` : ''}`;
  return (
    <p className="flex items-start gap-2.5 rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-700">
      <CalendarClock className="mt-0.5 h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
      <span>{preview.isToday
        ? fillText(t.nextInvoiceToday, { amount })
        : fillText(t.nextInvoice, { date: formatDay(preview.date, locale), amount })}</span>
    </p>
  );
}

import { useState } from 'react';
import { FileText, Loader2, Send, Sparkles } from 'lucide-react';
import { fillText } from '../../../lib/bookingLanguage';
import { primaryButton, secondaryButton } from '../AgencyModal';
import type { AgencyClient } from '../agencyApi';
import { runBilling } from './billingApi';
import { berlinToday, displayStatus, invoiceSummary, type InvoiceBucket } from './billingRules';
import { formatMoney } from './billingFormat';
import InvoiceModal from './InvoiceModal';
import InvoiceRows from './InvoiceRows';
import type { AgencyInvoice } from './invoiceTypes';
import type { AgencyBilling } from './useAgencyBilling';
import { useBillingText } from './useBillingText';
import { useBulkSend } from './useBulkSend';

interface InvoicesSectionProps {
  agencyId: string;
  clients: readonly AgencyClient[];
  billing: AgencyBilling;
  isOwner: boolean;
  canWork: boolean;
  onOpenSettings: () => void;
}

/** Rows on the home page: what to send, then what is overdue, then what is open. */
const MAX_ROWS = 8;
const PRIORITY = { ready: 0, overdue: 1, open: 2 } as const;

/** Portal home: ready to send / open / paid this month, "send all", "bill now" and the invoices that need action. */
export default function InvoicesSection({ agencyId, clients, billing, isOwner, canWork, onOpenSettings }: InvoicesSectionProps) {
  const { t, locale } = useBillingText();
  const [openId, setOpenId] = useState<string | null>(null);
  const [isBilling, setIsBilling] = useState(false);
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null);
  const bulk = useBulkSend(billing.replaceInvoice);
  const today = berlinToday();
  const summary = invoiceSummary(billing.invoices, today);
  const ready = billing.invoices.filter((invoice) => invoice.status === 'draft');
  const actionable = billing.invoices
    .map((invoice) => ({ invoice, status: displayStatus(invoice, today) }))
    .filter((row): row is { invoice: AgencyInvoice; status: keyof typeof PRIORITY } => row.status in PRIORITY)
    .sort((a, b) => PRIORITY[a.status] - PRIORITY[b.status])
    .map((row) => row.invoice);
  const openInvoice = billing.invoices.find((invoice) => invoice.id === openId) ?? null;
  const emailOf = (invoice: AgencyInvoice) =>
    clients.find((client) => client.id === invoice.business_id)?.profile?.email ?? invoice.buyer.email ?? null;

  const billNow = async () => {
    if (isBilling) return;
    setIsBilling(true);
    setMessage(null);
    try {
      const created = await runBilling(agencyId);
      await billing.reload();
      setMessage({ kind: 'ok', text: created > 0 ? fillText(t.billNowDone, { count: created }) : t.billNowNone });
    } catch (error) {
      console.error('Could not run billing:', error);
      setMessage({ kind: 'error', text: fillText(t.actionFailed, { error: error instanceof Error ? error.message : String(error) }) });
    } finally {
      setIsBilling(false);
    }
  };

  return (
    <section className="mt-8 rounded-3xl bg-white/80 shadow-sm ring-1 ring-stone-200/60 backdrop-blur" aria-labelledby="invoices-heading">
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-100 px-4 py-4 sm:px-6">
        <h2 id="invoices-heading" className="flex flex-1 items-center gap-2 text-base font-semibold text-[#1A1714]">
          <FileText className="h-4 w-4 text-stone-400" aria-hidden="true" />{t.sectionTitle}
        </h2>
        {billing.hasSettings && (
          <button type="button" onClick={billNow} disabled={isBilling || !canWork} className={secondaryButton}>
            {isBilling ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
            {isBilling ? t.billingNow : t.billNow}
          </button>
        )}
        {ready.length > 0 && (
          <button type="button" onClick={() => bulk.sendAll(ready)} disabled={bulk.isSending} className={primaryButton}>
            {bulk.isSending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
            {bulk.progress ? fillText(t.sendingAll, { done: bulk.progress.done, total: bulk.progress.total }) : `${t.sendAll} (${ready.length})`}
          </button>
        )}
      </div>

      <div className="space-y-4 px-4 py-5 sm:px-6">
        {billing.state === 'ready' && !billing.hasSettings && (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
            <p className="flex-1">{isOwner ? t.settingsMissing : t.settingsMissingStaff}</p>
            {isOwner && <button type="button" onClick={onOpenSettings} className={secondaryButton}>{t.settingsButton}</button>}
          </div>
        )}
        {billing.state === 'error' && <p role="alert" className="text-sm text-red-700">{t.loadFailed}</p>}

        <div className="grid grid-cols-3 gap-2 sm:gap-3">
          <SummaryTile label={t.summaryReady} bucket={summary.ready} locale={locale} />
          <SummaryTile label={t.summaryOpen} bucket={summary.open} locale={locale}
            note={summary.open.overdue > 0 ? fillText(t.overdueCount, { count: summary.open.overdue }) : null} />
          <SummaryTile label={t.summaryPaid} bucket={summary.paidThisMonth} locale={locale} />
        </div>

        {billing.hasSettings && <p className="text-xs text-stone-500">{t.autoHint}</p>}
        {message && <p role={message.kind === 'error' ? 'alert' : 'status'} className={`text-sm ${message.kind === 'error' ? 'text-red-700' : 'text-emerald-800'}`}>{message.text}</p>}
        {bulk.result?.sent && <p role="status" className="text-sm text-emerald-800">{bulk.result.sent}</p>}
        {bulk.result?.failed && <p role="alert" className="text-sm text-red-700">{bulk.result.failed}</p>}

        {actionable.length > 0 && (
          <div>
            <InvoiceRows invoices={actionable.slice(0, MAX_ROWS)} today={today} showCustomer onOpen={(invoice) => setOpenId(invoice.id)} />
            {actionable.length > MAX_ROWS && (
              <p className="pt-2 text-xs text-stone-500">{fillText(t.moreInvoices, { count: actionable.length - MAX_ROWS })}</p>
            )}
          </div>
        )}
        {billing.state === 'ready' && billing.invoices.length === 0 && billing.hasSettings && (
          <p className="text-sm text-stone-500">{t.empty}</p>
        )}
      </div>

      {openInvoice && (
        <InvoiceModal key={openInvoice.id} invoice={openInvoice} recipient={emailOf(openInvoice)} isOwner={isOwner}
          onClose={() => setOpenId(null)} onChanged={billing.replaceInvoice}
          onReissued={(created) => {
            billing.replaceInvoice(created);
            setOpenId(created.id);
          }} />
      )}
    </section>
  );
}

function SummaryTile({ label, bucket, locale, note = null }: { label: string; bucket: InvoiceBucket; locale: string; note?: string | null }) {
  return (
    <div className="min-w-0 rounded-2xl bg-[#F6F3EE]/70 p-3 ring-1 ring-inset ring-stone-200/60 sm:p-4">
      <p className="text-[10px] font-semibold uppercase leading-snug tracking-[0.12em] text-stone-400 sm:text-[11px]">{label}</p>
      <p className="mt-1.5 text-xl font-semibold tabular-nums tracking-tight text-[#1A1714]">{bucket.count}</p>
      <p className="truncate text-xs tabular-nums text-stone-500">{formatMoney(bucket.cents, locale)}</p>
      {note && <p className="mt-1 text-xs font-medium text-red-700">{note}</p>}
    </div>
  );
}

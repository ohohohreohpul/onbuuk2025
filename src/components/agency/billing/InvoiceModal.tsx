import { useState } from 'react';
import { Ban, Check, Download, FilePlus2, Loader2, Mail, Undo2 } from 'lucide-react';
import { fillText } from '../../../lib/bookingLanguage';
import AgencyModal, { primaryButton, secondaryButton } from '../AgencyModal';
import { berlinToday, displayStatus } from './billingRules';
import { downloadInvoicePdf } from './billingApi';
import { formatDay, formatMoment, formatMoney, formatPeriod } from './billingFormat';
import InvoiceStatusPill from './InvoiceStatusPill';
import type { AgencyInvoice } from './invoiceTypes';
import { useBillingText } from './useBillingText';
import { useInvoiceActions } from './useInvoiceActions';
import { useInvoicePdfUrl } from './useInvoicePdfUrl';

interface InvoiceModalProps {
  invoice: AgencyInvoice;
  /** Where "send" goes: the customer's current email (the server uses the same rule). */
  recipient: string | null;
  isOwner: boolean;
  onClose: () => void;
  onChanged: (invoice: AgencyInvoice) => void;
  /** A new invoice replaced this cancelled one; the popup switches to it. */
  onReissued: (invoice: AgencyInvoice) => void;
}

const linkButton = 'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1A1714]';

/** One invoice: PDF preview, download, send by email, payment and cancellation. */
export default function InvoiceModal({ invoice, recipient, isOwner, onClose, onChanged, onReissued }: InvoiceModalProps) {
  const { t, locale } = useBillingText();
  const pdf = useInvoicePdfUrl(invoice);
  const actions = useInvoiceActions(invoice, { onChanged, onReissued });
  const [isConfirmingCancel, setIsConfirmingCancel] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const status = displayStatus(invoice, berlinToday());
  const isCancelled = invoice.status === 'cancelled';
  const money = (cents: number) => formatMoney(cents, locale, invoice.currency);

  const download = async () => {
    setIsDownloading(true);
    try {
      await downloadInvoicePdf(invoice);
    } catch (error) {
      console.error('Could not download the invoice:', error);
    } finally {
      setIsDownloading(false);
    }
  };

  const footer = (
    <>
      <button type="button" onClick={download} disabled={isDownloading || pdf.hasFailed} className={secondaryButton}>
        {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
        {t.download}
      </button>
      {!isCancelled && (
        <button type="button" onClick={actions.send} disabled={Boolean(actions.busy) || !recipient} className={primaryButton}>
          {actions.busy === 'send' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
          {actions.busy === 'send' ? t.sending : invoice.sent_at ? t.sendAgain : t.send}
        </button>
      )}
      {isCancelled && isOwner && (
        <button type="button" onClick={actions.reissue} disabled={Boolean(actions.busy)} className={primaryButton}>
          {actions.busy === 'reissue' ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FilePlus2 className="h-4 w-4" aria-hidden="true" />}
          {t.reissue}
        </button>
      )}
    </>
  );

  return (
    <AgencyModal wide title={fillText(t.invoiceTitle, { number: invoice.invoice_number })} closeLabel={t.close} onClose={onClose}
      subtitle={`${invoice.business_name} · ${formatPeriod(invoice.period_start, invoice.period_end, locale)}`} footer={footer}>
      <div className="space-y-5">
        <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1">
            <p className="text-3xl font-semibold tabular-nums tracking-tight text-[#1A1714]">{money(invoice.gross_cents)}</p>
            <p className="mt-1 text-xs text-stone-500">
              {invoice.is_small_business
                ? t.smallBusinessNote
                : `${t.net} ${money(invoice.net_cents)} · ${fillText(t.vat, { rate: invoice.vat_bps / 100 })} ${money(invoice.vat_cents)}`}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <InvoiceStatusPill status={status} />
            <p className="text-xs text-stone-500">{fillText(t.dueOn, { date: formatDay(invoice.due_date, locale) })}</p>
          </div>
        </div>

        <StatusLines invoice={invoice} recipient={recipient} />

        <div className="hidden overflow-hidden rounded-2xl border border-stone-200 bg-stone-50 sm:block">
          {pdf.url ? (
            <iframe src={pdf.url} title={t.pdfTitle} className="h-[440px] w-full" />
          ) : (
            <p className="flex h-[440px] items-center justify-center gap-2 text-sm text-stone-500" role="status">
              {pdf.hasFailed ? t.pdfFailed : <><Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{t.loadingPdf}</>}
            </p>
          )}
        </div>

        {!isCancelled && (
          <div className="flex flex-wrap items-center gap-2 border-t border-stone-100 pt-4">
            {invoice.status === 'paid' ? (
              <button type="button" onClick={actions.markUnpaid} disabled={Boolean(actions.busy)} className={`${linkButton} text-stone-600 hover:bg-stone-100`}>
                <Undo2 className="h-4 w-4" aria-hidden="true" />{t.markUnpaid}
              </button>
            ) : (
              <button type="button" onClick={actions.markPaid} disabled={Boolean(actions.busy)} className={`${linkButton} text-emerald-800 hover:bg-emerald-50`}>
                <Check className="h-4 w-4" aria-hidden="true" />{t.markPaid}
              </button>
            )}
            {isOwner && !isConfirmingCancel && (
              <button type="button" onClick={() => setIsConfirmingCancel(true)} disabled={Boolean(actions.busy)} className={`${linkButton} ml-auto text-red-700 hover:bg-red-50`}>
                <Ban className="h-4 w-4" aria-hidden="true" />{t.cancelInvoice}
              </button>
            )}
          </div>
        )}

        {isConfirmingCancel && !isCancelled && (
          <div role="alertdialog" aria-label={t.cancelInvoice} className="space-y-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-900 ring-1 ring-inset ring-red-200">
            <p>{fillText(t.cancelConfirm, { number: invoice.invoice_number })}</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => setIsConfirmingCancel(false)} className={secondaryButton}>{t.cancel}</button>
              <button type="button" onClick={actions.cancel} disabled={Boolean(actions.busy)}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-red-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-red-800 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">
                {actions.busy === 'cancel' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{t.cancelYes}
              </button>
            </div>
          </div>
        )}

        {isCancelled && isOwner && <p className="text-xs text-stone-500">{t.reissueHint}</p>}
        {!isOwner && !isCancelled && <p className="text-xs text-stone-500">{t.cancelOwnerOnly}</p>}
        {actions.notice && <p role="status" className="rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{actions.notice}</p>}
        {actions.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{actions.error}</p>}
      </div>
    </AgencyModal>
  );
}

/** Who it goes to, when it was sent, paid or cancelled. */
function StatusLines({ invoice, recipient }: { invoice: AgencyInvoice; recipient: string | null }) {
  const { t, locale } = useBillingText();
  const lines = [
    invoice.status === 'cancelled' && invoice.cancelled_at ? fillText(t.cancelledOn, { date: formatMoment(invoice.cancelled_at, locale) }) : null,
    invoice.sent_at ? fillText(t.sentOn, { email: invoice.sent_to ?? '', date: formatMoment(invoice.sent_at, locale) }) : null,
    invoice.status === 'paid' && invoice.paid_at ? fillText(t.paidOn, { date: formatMoment(invoice.paid_at, locale) }) : null,
    invoice.status !== 'cancelled' && !invoice.sent_at && recipient ? fillText(t.recipient, { email: recipient }) : null,
  ].filter((line): line is string => Boolean(line));

  return (
    <div className="space-y-1 text-sm text-stone-600">
      {lines.map((line) => <p key={line}>{line}</p>)}
      {invoice.status !== 'cancelled' && !recipient && (
        <p role="status" className="rounded-xl bg-amber-50 px-4 py-3 text-amber-900">{t.noRecipient}</p>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, Send, X } from 'lucide-react';
import { primaryButton, secondaryButton } from '../AgencyModal';
import QuoteTotalsBox from './QuoteTotalsBox';
import { QuoteStatusPill } from './SellingPills';
import { fill, formatDay, formatMoney } from './quoteDocText';
import { quotePdfBlob } from './quotePdf';
import { acceptQuote, declineQuote, QuoteActionError, sendQuote } from './sellingApi';
import type { Quote, SalesOverview } from './sellingTypes';
import { useSellingText } from './useSellingText';

/** A sent / decided quote: read-only content, its history, and the next step (accept, decline, Stripe). */
export default function QuoteSentView({ quote, overview, onChanged }: { quote: Quote; overview: SalesOverview; onChanged: (quote: Quote) => void }) {
  const { t, locale } = useSellingText();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const day = (iso: string) => formatDay(iso, locale);
  const isOpen = quote.display_status === 'sent';
  const link = quote.public_token ? `${window.location.origin}/offer?t=${quote.public_token}` : null;

  const act = async (action: () => Promise<Quote | void>, confirmText?: string) => {
    if (busy || (confirmText && !window.confirm(confirmText))) return;
    setBusy(true);
    setMessage(null);
    try {
      const next = await action();
      if (next) onChanged(next);
    } catch (error) {
      const text = error instanceof QuoteActionError
        ? fill(t[`send_${error.code}`], { error: error.message })
        : fill(t.actionFailed, { error: error instanceof Error ? error.message : '' });
      setMessage({ tone: 'error', text });
    } finally {
      setBusy(false);
    }
  };

  const accept = (retryOnly: boolean) => act(async () => {
    const result = await acceptQuote(quote.id, retryOnly);
    if (result.stripeError) setMessage({ tone: 'error', text: fill(t.stripeFailed, { error: result.stripeError }) });
    return result.quote;
  }, retryOnly ? undefined : fill(t.markAcceptedConfirm, { number: quote.quote_number }));

  const resend = () => act(async () => {
    const sent = await sendQuote(quote, overview.seller);
    setMessage({ tone: 'ok', text: fill(t.sentOk, { email: sent.sent_to ?? '' }) });
    return sent;
  });

  const download = () => act(async () => {
    const url = URL.createObjectURL(await quotePdfBlob(quote, quote.seller ?? overview.seller));
    const anchor = Object.assign(document.createElement('a'), { href: url, download: `${quote.quote_number}.pdf` });
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  });

  const copyLink = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const history = [
    quote.sent_at && fill(t.sentOn, { email: quote.sent_to ?? '', date: day(quote.sent_at) }),
    quote.viewed_at && fill(t.viewedOn, { date: day(quote.viewed_at) }),
    quote.accepted_at && fill(t.acceptedOn, { date: day(quote.accepted_at) }),
    quote.declined_at && fill(t.declinedOn, { date: day(quote.declined_at) }),
    isOpen && fill(t.validUntilOn, { date: day(quote.valid_until) }),
  ].filter(Boolean) as string[];

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <QuoteStatusPill status={quote.display_status} />
        <p className="min-w-0 flex-1 truncate text-sm text-stone-600">{quote.recipient.company_name}</p>
      </div>
      <ul className="space-y-1 text-sm text-stone-500">{history.map((line) => <li key={line}>{line}</li>)}</ul>

      <ul className="divide-y divide-stone-100 rounded-2xl ring-1 ring-stone-200">
        {quote.items.map((item, index) => (
          <li key={`${item.label}-${index}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
            <span className="min-w-0 flex-1 truncate text-[#1A1714]">{item.quantity > 1 ? `${item.quantity} × ` : ''}{item.label}</span>
            <span className="text-xs text-stone-400">{t[`kind_${item.kind}`]}</span>
            <span className="w-24 text-right tabular-nums">{formatMoney(item.quantity * item.unit_cents, locale)}</span>
          </li>
        ))}
      </ul>
      <QuoteTotalsBox items={quote.items} vatBps={quote.vat_bps} isSmallBusiness={quote.is_small_business} />

      {quote.status === 'accepted' && (
        <div className="rounded-2xl bg-stone-50 p-4 text-sm ring-1 ring-inset ring-stone-200">
          <p className="font-semibold text-[#1A1714]">{t.stripeInvoice}</p>
          {quote.stripe_invoice_url ? (
            <a href={quote.stripe_invoice_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1.5 font-medium text-[#1A1714] underline">
              {t.stripeOpenInvoice}<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          ) : (
            <>
              <p className="mt-1 text-stone-600">
                {quote.stripe_error ? fill(t.stripeFailed, { error: quote.stripe_error }) : t.stripeMissing}
              </p>
              {overview.stripe.charges_enabled && (
                <button type="button" onClick={() => accept(true)} disabled={busy} className={`${secondaryButton} mt-3`}>{t.stripeRetry}</button>
              )}
            </>
          )}
        </div>
      )}

      {message && (
        <p role={message.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-sm ${message.tone === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
          {message.text}
        </p>
      )}

      <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-4">
        <button type="button" onClick={download} disabled={busy} className={secondaryButton}>
          <Download className="h-4 w-4" aria-hidden="true" />PDF
        </button>
        {link && (
          <button type="button" onClick={copyLink} className={secondaryButton}>
            {copied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
            {copied ? t.linkCopied : t.copyLink}
          </button>
        )}
        {quote.status === 'sent' && (
          <button type="button" onClick={resend} disabled={busy} className={secondaryButton}>
            <Send className="h-4 w-4" aria-hidden="true" />{t.sendAgain}
          </button>
        )}
      </div>
      {isOpen && (
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => act(() => declineQuote(quote.id))} disabled={busy} className={secondaryButton}>
            <X className="h-4 w-4" aria-hidden="true" />{t.markDeclined}
          </button>
          <button type="button" onClick={() => accept(false)} disabled={busy} className={primaryButton}>
            <Check className="h-4 w-4" aria-hidden="true" />{t.markAccepted}
          </button>
        </div>
      )}
    </div>
  );
}

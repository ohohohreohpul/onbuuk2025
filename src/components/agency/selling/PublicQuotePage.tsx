import { useEffect, useState } from 'react';
import { Check, Download, ExternalLink } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { fill, formatDay, formatMoney, quoteDocText } from './quoteDocText';
import { quotePdfBlob } from './quotePdf';
import { quoteTotals } from './sellingRules';
import type { QuoteItem, QuoteLanguage, QuoteRecipient, Seller } from './sellingTypes';

/** What the public quote link shows (no ids, tokens or payment internals). */
interface PublicQuote {
  quote: {
    quote_number: string; language: QuoteLanguage; recipient: QuoteRecipient; intro: string | null; items: QuoteItem[];
    vat_bps: number; is_small_business: boolean; one_time_net_cents: number; monthly_net_cents: number; valid_until: string;
    status: 'sent' | 'accepted' | 'declined' | 'expired'; sent_at: string | null; pay_url: string | null;
  };
  seller: Seller;
  agency: { name: string; logo_url: string | null; primary_color: string | null };
}

const SAFE_COLOR = /^#[0-9A-Fa-f]{6}$/;
const tokenOf = () => new URLSearchParams(window.location.search).get('t') ?? '';

async function callQuote(body: Record<string, unknown>): Promise<PublicQuote> {
  const { data, error } = await supabase.functions.invoke('agency-quote', { body });
  if (error) throw error;
  return data as PublicQuote;
}

/** The customer's page behind the link in the quote email: read, download, accept or decline, then pay. */
export default function PublicQuotePage() {
  const [data, setData] = useState<PublicQuote | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);

  useEffect(() => {
    callQuote({ action: 'view', token: tokenOf() })
      .then((result) => {
        setData(result);
        setState('ready');
        document.title = `${result.agency.name} – ${result.quote.quote_number}`;
      })
      .catch(() => setState('missing'));
  }, []);

  const language: QuoteLanguage = data?.quote.language ?? (navigator.language.startsWith('de') ? 'de' : 'en');
  const t = quoteDocText(language);

  if (state !== 'ready' || !data) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F6F3EE] px-4">
        <p className="text-sm text-stone-500">{state === 'loading' ? '…' : t.notFound}</p>
      </main>
    );
  }

  const { quote, seller, agency } = data;
  const color = agency.primary_color && SAFE_COLOR.test(agency.primary_color) ? agency.primary_color : '#1A1714';
  const money = (cents: number) => formatMoney(cents, t.locale);
  const totals = quoteTotals(quote.items, quote.vat_bps, quote.is_small_business);

  const decide = async (action: 'accept' | 'decline') => {
    setBusy(true);
    setHasFailed(false);
    try {
      setData(await callQuote({ action, token: tokenOf(), name: name.trim() }));
    } catch {
      setHasFailed(true);
    } finally {
      setBusy(false);
    }
  };

  const download = async () => {
    const url = URL.createObjectURL(await quotePdfBlob({ ...quote, intro: quote.intro }, seller));
    Object.assign(document.createElement('a'), { href: url, download: `${quote.quote_number}.pdf` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  };

  const groups = [
    { kind: 'one_time' as const, title: t.oneTime, gross: totals.oneTimeGross, net: totals.oneTimeNet, vat: totals.oneTimeVat, suffix: '' },
    { kind: 'monthly' as const, title: t.monthly, gross: totals.monthlyGross, net: totals.monthlyNet, vat: totals.monthlyVat, suffix: ` ${t.perMonth}` },
  ].filter((group) => quote.items.some((item) => item.kind === group.kind));

  return (
    <main lang={language} className="min-h-screen bg-[#F6F3EE] px-4 py-10 text-[#1A1714]">
      <div className="mx-auto max-w-2xl">
        <header className="mb-6 flex items-center gap-3">
          {agency.logo_url
            ? <img src={agency.logo_url} alt={agency.name} className="h-9 w-auto max-w-[200px] object-contain" />
            : <p className="text-lg font-bold" style={{ color }}>{agency.name}</p>}
        </header>

        <article className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-stone-200/60 sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-400">{t.title}</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight">{quote.quote_number}</h1>
          <p className="mt-1 text-sm text-stone-500">
            {quote.recipient.company_name} · {t.validUntil} {formatDay(quote.valid_until, t.locale)}
          </p>
          {quote.intro && <p className="mt-5 whitespace-pre-line text-[15px] leading-relaxed text-stone-700">{quote.intro}</p>}

          {groups.map((group) => (
            <section key={group.kind} className="mt-6">
              <h2 className="text-sm font-semibold">{group.title}</h2>
              <ul className="mt-2 divide-y divide-stone-100 rounded-2xl ring-1 ring-stone-200">
                {quote.items.filter((item) => item.kind === group.kind).map((item, index) => (
                  <li key={`${item.label}-${index}`} className="flex items-center gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0 flex-1">{item.quantity > 1 ? `${item.quantity} × ` : ''}{item.label}</span>
                    <span className="tabular-nums">{money(item.quantity * item.unit_cents)}{group.suffix}</span>
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-right text-sm">
                {!quote.is_small_business && (
                  <span className="text-stone-500">{money(group.net)} {t.net} + {fill(t.vat, { rate: quote.vat_bps / 100 })} · </span>
                )}
                <strong className="tabular-nums">{money(group.gross)}{group.suffix}</strong>
              </p>
            </section>
          ))}
          {quote.is_small_business && <p className="mt-4 text-xs text-stone-500">{t.smallBusiness}</p>}

          <div className="mt-8 border-t border-stone-100 pt-6">
            {quote.status === 'sent' && (
              <div className="space-y-3">
                <label className="block">
                  <span className="block text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">{t.acceptName}</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} maxLength={120} autoComplete="name"
                    className="mt-1.5 w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-[15px] focus:border-[#1A1714] focus:outline-none focus:ring-2 focus:ring-[#1A1714]/10" />
                </label>
                <p className="text-xs text-stone-500">{t.acceptHint}</p>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <button type="button" onClick={() => decide('accept')} disabled={busy || name.trim().length < 2}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white transition active:scale-[0.98] disabled:opacity-50"
                    style={{ backgroundColor: color }}>
                    <Check className="h-4 w-4" aria-hidden="true" />{t.accept}
                  </button>
                  <button type="button" onClick={() => decide('decline')} disabled={busy}
                    className="rounded-full border border-stone-200 px-5 py-3 text-sm font-semibold text-stone-600 hover:bg-stone-50 disabled:opacity-50">
                    {t.decline}
                  </button>
                </div>
              </div>
            )}
            {quote.status === 'accepted' && (
              <div className="space-y-4">
                <p className="rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">{t.accepted}</p>
                {quote.pay_url && (
                  <a href={quote.pay_url} className="inline-flex items-center gap-2 rounded-full px-5 py-3 text-sm font-semibold text-white" style={{ backgroundColor: color }}>
                    {t.pay}<ExternalLink className="h-4 w-4" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
            {quote.status === 'declined' && <p className="rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-600">{t.declined}</p>}
            {quote.status === 'expired' && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">{t.expired}</p>}
            {hasFailed && <p role="alert" className="mt-3 text-sm text-red-700">{t.failed}</p>}
            <button type="button" onClick={download} className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-stone-600 underline-offset-4 hover:underline">
              <Download className="h-4 w-4" aria-hidden="true" />{t.download}
            </button>
          </div>
        </article>
        <p className="mt-6 text-center text-xs text-stone-400">{[seller.name, seller.email].filter(Boolean).join(' · ')}</p>
      </div>
    </main>
  );
}

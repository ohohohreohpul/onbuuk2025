import { useEffect, useState } from 'react';
import { CreditCard, FilePlus2, UserPlus, Users } from 'lucide-react';
import { primaryButton, secondaryButton } from '../AgencyModal';
import DealList from './DealList';
import DealModal from './DealModal';
import PipelineTiles from './PipelineTiles';
import QuoteModal from './QuoteModal';
import StripeConnectModal from './StripeConnectModal';
import TeamModal from './TeamModal';
import type { Deal, Quote } from './sellingTypes';
import type { QuoteStart } from './useQuoteForm';
import { useSelling } from './useSelling';
import { useSellingText } from './useSellingText';

type Dialog =
  | { kind: 'deal'; deal: Deal | null }
  | { kind: 'quote'; start: QuoteStart }
  | { kind: 'stripe'; check: boolean }
  | { kind: 'team' }
  | null;

/** Coming back from Stripe's onboarding (?stripe=return|refresh): open the Stripe popup once and tidy the address. */
function stripeReturnDialog(): Dialog {
  const params = new URLSearchParams(window.location.search);
  const value = params.get('stripe');
  if (value !== 'return' && value !== 'refresh') return null;
  params.delete('stripe');
  const query = params.toString();
  window.history.replaceState(null, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
  return { kind: 'stripe', check: value === 'return' };
}

interface SalesSectionProps {
  agencyId: string;
  isOwner: boolean;
  canWork: boolean;
}

/** Sales: pipeline value, leads with their quotes, Stripe connection and team logins (owner). */
export default function SalesSection({ agencyId, isOwner, canWork }: SalesSectionProps) {
  const { t } = useSellingText();
  const selling = useSelling(agencyId);
  const [dialog, setDialog] = useState<Dialog>(null);

  useEffect(() => {
    const fromStripe = stripeReturnDialog();
    if (fromStripe) setDialog(fromStripe);
  }, []);

  const { overview } = selling;
  const quoteChanged = (quote: Quote) => {
    selling.replaceQuote(quote);
    selling.reload();
  };
  const stripeChip = !overview ? null : overview.stripe.charges_enabled ? 'ready' : overview.stripe.connected ? 'pending' : 'off';

  return (
    <section className="mt-8 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200/60" aria-labelledby="sales-heading">
      <div className="flex flex-wrap items-center gap-3 border-b border-stone-100 px-4 py-4 sm:px-6">
        <div className="min-w-0 flex-1">
          <h2 id="sales-heading" className="text-base font-semibold text-[#1A1714]">{t.section}</h2>
          <p className="mt-0.5 text-xs text-stone-500">{t.sectionHint}</p>
        </div>
        <button type="button" onClick={() => setDialog({ kind: 'stripe', check: false })} className={secondaryButton}>
          <CreditCard className="h-4 w-4" aria-hidden="true" />
          {stripeChip ? t[`stripeChip_${stripeChip}`] : t.stripeButton}
          {stripeChip && <span className={`h-2 w-2 rounded-full ${stripeChip === 'ready' ? 'bg-emerald-500' : stripeChip === 'pending' ? 'bg-amber-500' : 'bg-stone-300'}`} aria-hidden="true" />}
        </button>
        {isOwner && (
          <button type="button" onClick={() => setDialog({ kind: 'team' })} className={secondaryButton}>
            <Users className="h-4 w-4" aria-hidden="true" />{t.teamButton}
          </button>
        )}
        <button type="button" onClick={() => setDialog({ kind: 'deal', deal: null })} className={secondaryButton}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />{t.newDeal}
        </button>
        <button type="button" onClick={() => setDialog({ kind: 'quote', start: { quote: null, deal: null } })} disabled={!canWork || !overview} className={primaryButton}>
          <FilePlus2 className="h-4 w-4" aria-hidden="true" />{t.newQuote}
        </button>
      </div>

      {selling.hasFailed && !overview && <p className="px-6 py-10 text-center text-sm text-red-700">{t.loadFailed}</p>}
      {overview && (
        <>
          <div className="px-4 py-5 sm:px-6"><PipelineTiles deals={overview.deals} /></div>
          {overview.deals.length === 0 ? (
            <div className="border-t border-stone-100 px-6 py-12 text-center">
              <p className="text-base font-semibold text-[#1A1714]">{t.empty}</p>
              <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500">{t.emptyHint}</p>
            </div>
          ) : (
            <div className="border-t border-stone-100">
              <DealList deals={overview.deals} quotes={overview.quotes} onEdit={(deal) => setDialog({ kind: 'deal', deal })} />
            </div>
          )}
        </>
      )}

      {dialog?.kind === 'deal' && overview && (
        <DealModal agencyId={agencyId} deal={dialog.deal} quotes={overview.quotes} onClose={() => setDialog(null)} onSaved={selling.reload}
          onOpenQuote={(quote) => setDialog({ kind: 'quote', start: { quote, deal: dialog.deal } })}
          onNewQuote={(deal) => setDialog({ kind: 'quote', start: { quote: null, deal } })} />
      )}
      {dialog?.kind === 'quote' && overview && (
        <QuoteModal agencyId={agencyId} start={dialog.start} overview={overview} onChanged={quoteChanged}
          onDeleted={selling.reload} onClose={() => setDialog(null)} />
      )}
      {dialog?.kind === 'stripe' && overview && (
        <StripeConnectModal agencyId={agencyId} isOwner={isOwner} initial={overview.stripe} checkOnOpen={dialog.check}
          onClose={() => setDialog(null)} onChanged={selling.reload} />
      )}
      {dialog?.kind === 'team' && <TeamModal agencyId={agencyId} onClose={() => setDialog(null)} />}
    </section>
  );
}

import { useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle, ExternalLink, KeyRound } from 'lucide-react';
import AgencyModal, { primaryButton, secondaryButton } from '../AgencyModal';
import { fill } from './quoteDocText';
import { stripeConnect, type StripeState } from './sellingApi';
import type { SalesOverview } from './sellingTypes';
import { useSellingText } from './useSellingText';

interface StripeConnectModalProps {
  agencyId: string;
  isOwner: boolean;
  initial: SalesOverview['stripe'];
  /** Coming back from Stripe's onboarding: check the state at once. */
  checkOnOpen: boolean;
  onClose: () => void;
  onChanged: () => void;
}

/** Connect the agency's own Stripe account through Stripe's hosted onboarding (no keys). */
export default function StripeConnectModal({ agencyId, isOwner, initial, checkOnOpen, onClose, onChanged }: StripeConnectModalProps) {
  const { t } = useSellingText();
  const [state, setState] = useState<StripeState>({
    connected: initial.connected, chargesEnabled: initial.charges_enabled, detailsSubmitted: initial.details_submitted,
  });
  const [busy, setBusy] = useState<'link' | 'status' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const check = async () => {
    setBusy('status');
    setError(null);
    try {
      setState(await stripeConnect(agencyId, 'status'));
      onChanged();
    } catch (checkError) {
      setError(fill(t.actionFailed, { error: checkError instanceof Error ? checkError.message : '' }));
    } finally {
      setBusy(null);
    }
  };

  useEffect(() => {
    if (checkOnOpen && isOwner) check();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only once when opened after Stripe's redirect
  }, []);

  const connect = async () => {
    setBusy('link');
    setError(null);
    try {
      const { url } = await stripeConnect(agencyId, 'link');
      window.location.href = url;
    } catch (linkError) {
      setError(fill(t.actionFailed, { error: linkError instanceof Error ? linkError.message : '' }));
      setBusy(null);
    }
  };

  const isReady = state.connected && state.chargesEnabled;
  return (
    <AgencyModal title={t.stripeTitle} subtitle={t.stripeBody} closeLabel={t.close} onClose={onClose}
      footer={isOwner ? (
        <>
          {state.connected && <button type="button" onClick={check} disabled={busy !== null} className={secondaryButton}>{t.stripeCheck}</button>}
          {!isReady && (
            <button type="button" onClick={connect} disabled={busy !== null} className={primaryButton}>
              {busy === 'link' ? t.saving : state.connected ? t.stripeContinue : t.stripeConnect}
            </button>
          )}
          {isReady && (
            <a href="https://dashboard.stripe.com" target="_blank" rel="noreferrer" className={primaryButton}>
              {t.stripeOpenDashboard}<ExternalLink className="h-4 w-4" aria-hidden="true" />
            </a>
          )}
        </>
      ) : undefined}>
      <div className="space-y-4">
        {state.connected ? (
          <p className={`flex items-start gap-3 rounded-2xl px-4 py-3 text-sm ${isReady ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900'}`}>
            {isReady ? <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" /> : <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />}
            {isReady ? t.stripeReady : t.stripePending}
          </p>
        ) : (
          <p className="flex items-start gap-3 rounded-2xl bg-stone-50 px-4 py-3 text-sm text-stone-600">
            <KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-stone-400" aria-hidden="true" />{t.stripeNoKeys}
          </p>
        )}
        {!isOwner && <p className="text-sm text-stone-500">{t.stripeOwnerOnly}</p>}
        {busy === 'status' && <p className="text-sm text-stone-500">{t.saving}</p>}
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </div>
    </AgencyModal>
  );
}

import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Loader2 } from 'lucide-react';
import { appUrl, shopUrl } from '../../lib/tenantHost';
import { useTenant } from '../../lib/tenantContext';
import AgencyModal, { fieldInput, fieldLabel, primaryButton, secondaryButton } from './AgencyModal';
import { useAgencyText } from './useAgencyText';
import { setClientPlan, type AgencyClient, type ClientPlan } from './agencyApi';
import { isClientActive } from './agencyMetrics';
import PlanChoice from './PlanChoice';

interface ClientModalProps {
  client: AgencyClient;
  isOwner: boolean;
  canOpen: boolean;
  onOpenShop: (client: AgencyClient) => void;
  onClose: () => void;
  onSaved: () => void;
}

const MAX_AI_REPLIES = 100_000;
const COPIED_MS = 1800;

export default function ClientModal({ client, isOwner, canOpen, onOpenShop, onClose, onSaved }: ClientModalProps) {
  const { t } = useAgencyText();
  const [plan, setPlan] = useState<ClientPlan>(client.plan_type === 'pro' ? 'pro' : 'social');
  const [isPaused, setIsPaused] = useState(!isClientActive(client));
  const [aiReplies, setAiReplies] = useState(String(client.ai_monthly_allowance));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);

  const { hostKind } = useTenant();
  // On the agency's own address the booking page lives there too (white label).
  const bookingLink = hostKind === 'agency' ? appUrl(`/${client.permalink}`) : shopUrl(client.permalink);
  const aiValue = Number(aiReplies);
  const isAiValid = Number.isInteger(aiValue) && aiValue >= 0 && aiValue <= MAX_AI_REPLIES;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(bookingLink);
      setIsCopied(true);
      window.setTimeout(() => setIsCopied(false), COPIED_MS);
    } catch (copyError) {
      console.error('Could not copy the booking link:', copyError);
    }
  };

  const save = async () => {
    if (!isAiValid || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await setClientPlan(client.id, isPaused ? 'paused' : plan, aiValue);
      onSaved();
    } catch (saveError) {
      console.error('Could not save client plan:', saveError);
      setError(t.saveFailed);
      setIsSaving(false);
    }
  };

  return (
    <AgencyModal title={client.name} subtitle={t.clientTitle} closeLabel={t.close} onClose={onClose}
      footer={isOwner ? (
        <>
          <button type="button" onClick={onClose} className={secondaryButton}>{t.cancel}</button>
          <button type="button" onClick={save} disabled={!isAiValid || isSaving} className={primaryButton}>
            {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {isSaving ? t.saving : t.save}
          </button>
        </>
      ) : undefined}>
      <div className="space-y-6">
        <div className="rounded-2xl bg-stone-50 p-4">
          <button type="button" onClick={() => onOpenShop(client)} disabled={!canOpen} className={`${primaryButton} w-full`}>
            {t.openShop}
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <p className="mt-2 text-center text-xs text-stone-500">{t.openShopHint}</p>
        </div>

        <div>
          <span className={fieldLabel}>{t.bookingLink}</span>
          <div className="mt-1.5 flex items-center gap-2">
            <a href={bookingLink} target="_blank" rel="noreferrer"
              className="min-w-0 flex-1 truncate rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm text-stone-700 underline-offset-2 hover:underline">
              {bookingLink.replace(/^https?:\/\//, '')}
            </a>
            <button type="button" onClick={copyLink} className={secondaryButton} aria-live="polite">
              {isCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
              {isCopied ? t.copied : t.copy}
            </button>
          </div>
        </div>

        {isOwner ? (
          <>
            <fieldset disabled={isPaused}>
              <legend className={fieldLabel}>{t.plan}</legend>
              <PlanChoice value={plan} onChange={setPlan} disabled={isPaused} />
            </fieldset>

            <label className="block">
              <span className={fieldLabel}>{t.aiAllowance}</span>
              <input type="number" inputMode="numeric" min={0} max={MAX_AI_REPLIES} step={100} value={aiReplies}
                onChange={(event) => setAiReplies(event.target.value)} aria-invalid={!isAiValid} className={fieldInput} />
              <span className="mt-1.5 block text-xs text-stone-500">{t.aiAllowanceHint}</span>
            </label>

            <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-stone-200 p-4 transition hover:bg-stone-50">
              <input type="checkbox" checked={isPaused} onChange={(event) => setIsPaused(event.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-stone-300 text-[#1A1714] focus:ring-[#1A1714]" />
              <span>
                <span className="block text-sm font-semibold text-[#1A1714]">{t.pauseClient}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-stone-500">{t.pauseHint}</span>
              </span>
            </label>
          </>
        ) : (
          <p className="text-sm text-stone-500">{t.ownerOnly}</p>
        )}

        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </div>
    </AgencyModal>
  );
}

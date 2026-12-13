import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { fillText } from '../../../lib/bookingLanguage';
import { primaryButton } from '../AgencyModal';
import type { AgencyClient } from '../agencyApi';
import { setClientStatus } from './backofficeApi';
import { useBackofficeText } from './useBackofficeText';
import type { ClientStatus } from './clientProfile';
import { STATUS_DOT, clientStatusOf } from './clientStatus';

const STATUSES: readonly ClientStatus[] = ['active', 'suspended', 'cancelled'];

interface StatusTabProps {
  client: AgencyClient;
  isOwner: boolean;
  onChanged: () => void;
}

/** Active / paused / cancelled as choice tiles; paused and cancelled stop the shop like today's pause. */
export default function StatusTab({ client, isOwner, onChanged }: StatusTabProps) {
  const { t, locale } = useBackofficeText();
  const current = clientStatusOf(client);
  const [status, setStatus] = useState<ClientStatus>(current);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const since = client.profile?.status_changed_at
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(new Date(client.profile.status_changed_at))
    : null;

  const save = async () => {
    if (status === current || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await setClientStatus(client.id, status);
      onChanged();
    } catch (saveError) {
      console.error('Could not change the client status:', saveError);
      setError(saveError instanceof Error ? saveError.message : t.fixErrors);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <p className="text-sm leading-relaxed text-stone-600">{t.statusIntro}</p>
      <div role="radiogroup" aria-label={t.tabStatus} className="grid gap-2">
        {STATUSES.map((option) => {
          const isSelected = status === option;
          return (
            <button key={option} type="button" role="radio" aria-checked={isSelected} disabled={!isOwner}
              onClick={() => setStatus(option)}
              className={`flex items-start gap-3 rounded-2xl border p-4 text-left transition disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714] ${
                isSelected ? 'border-[#1A1714] bg-stone-50 ring-1 ring-[#1A1714]' : 'border-stone-200 hover:border-stone-300 hover:bg-stone-50 disabled:hover:bg-white'
              }`}>
              <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${STATUS_DOT[option]}`} aria-hidden="true" />
              <span>
                <span className="block text-sm font-semibold text-[#1A1714]">
                  {t[`status_${option}`]}
                  {option === current && since && <span className="ml-2 font-normal text-stone-500">{fillText(t.statusSince, { date: since })}</span>}
                </span>
                <span className="mt-0.5 block text-xs leading-relaxed text-stone-500">{t[`statusHint_${option}`]}</span>
              </span>
            </button>
          );
        })}
      </div>
      {!isOwner && <p className="text-xs text-stone-500">{t.statusOwnerOnly}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {isOwner && (
        <button type="button" onClick={save} disabled={status === current || isSaving} className={primaryButton}>
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{t.statusSave}
        </button>
      )}
    </div>
  );
}

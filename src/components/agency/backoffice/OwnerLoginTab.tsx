import { useState, type FormEvent } from 'react';
import { CheckCircle2, Loader2, Mail, UserRound } from 'lucide-react';
import { fillText } from '../../../lib/bookingLanguage';
import { useTenant } from '../../../lib/tenantContext';
import { fieldInput, fieldLabel, primaryButton } from '../AgencyModal';
import type { AgencyClient } from '../agencyApi';
import { inviteShopOwner } from './backofficeApi';
import { useBackofficeText } from './useBackofficeText';
import { EMAIL_PATTERN } from './clientProfile';

const MIN_NAME = 2;
const MAX_NAME = 120;

function LoginState({ client }: { client: AgencyClient }) {
  const { t } = useBackofficeText();
  if (!client.owner_email) {
    return <p className="flex items-center gap-2 text-sm text-stone-500"><UserRound className="h-4 w-4" aria-hidden="true" />{t.ownerNone}</p>;
  }
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-stone-200 p-4">
      {client.owner_has_login
        ? <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
        : <Mail className="h-5 w-5 shrink-0 text-amber-600" aria-hidden="true" />}
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-[#1A1714]">{client.owner_name ?? client.owner_email}</p>
        <p className="truncate text-xs text-stone-500">{client.owner_email} · {client.owner_has_login ? t.ownerHasLogin : t.ownerPending}</p>
      </div>
    </div>
  );
}

/** Gives the studio owner their own login (key-free login email from the agency's address). */
export default function OwnerLoginTab({ client, onChanged }: { client: AgencyClient; onChanged: () => void }) {
  const { t } = useBackofficeText();
  const { hostKind } = useTenant();
  const [name, setName] = useState(client.owner_name ?? client.profile?.owner_name ?? '');
  const [email, setEmail] = useState(client.owner_email ?? client.profile?.email ?? '');
  const [isSending, setIsSending] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const hasOwner = Boolean(client.owner_email);
  const isValid = EMAIL_PATTERN.test(email.trim()) && name.trim().length >= MIN_NAME && name.trim().length <= MAX_NAME;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValid || isSending) return;
    setIsSending(true);
    setMessage(null);
    try {
      await inviteShopOwner(client.id, email, name, hostKind === 'agency');
      setMessage({ tone: 'ok', text: fillText(t.ownerSent, { email: email.trim().toLowerCase() }) });
      onChanged();
    } catch (inviteError) {
      console.error('Could not invite the shop owner:', inviteError);
      setMessage({ tone: 'error', text: fillText(t.ownerFailed, { error: inviteError instanceof Error ? inviteError.message : '' }) });
    } finally {
      setIsSending(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-5">
      <p className="text-sm leading-relaxed text-stone-600">{t.ownerIntro}</p>
      <LoginState client={client} />
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={fieldLabel}>{t.ownerFullName}</span>
          <input value={name} onChange={(event) => setName(event.target.value)} maxLength={MAX_NAME}
            disabled={hasOwner} autoComplete="off" className={`${fieldInput} disabled:bg-stone-50 disabled:text-stone-500`} />
        </label>
        <label className="block">
          <span className={fieldLabel}>{t.ownerEmail}</span>
          <input type="email" inputMode="email" value={email} onChange={(event) => setEmail(event.target.value)}
            disabled={hasOwner} autoComplete="off" className={`${fieldInput} disabled:bg-stone-50 disabled:text-stone-500`} />
        </label>
      </div>
      {message && (
        <p role={message.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-sm ${message.tone === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
          {message.text}
        </p>
      )}
      {!client.owner_has_login && (
        <button type="submit" disabled={!isValid || isSending} className={primaryButton}>
          {isSending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Mail className="h-4 w-4" aria-hidden="true" />}
          {isSending ? t.ownerInviting : hasOwner ? t.ownerResend : t.ownerInvite}
        </button>
      )}
    </form>
  );
}

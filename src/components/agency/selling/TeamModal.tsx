import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { UserPlus } from 'lucide-react';
import { useTenant } from '../../../lib/tenantContext';
import AgencyModal, { fieldInput, fieldLabel, primaryButton } from '../AgencyModal';
import { EMAIL_PATTERN } from '../backoffice/clientProfile';
import { fill } from './quoteDocText';
import { inviteTeamMember, loadTeam, removeTeamMember, type TeamInvite, type TeamMember } from './sellingApi';
import { useSellingText } from './useSellingText';

/** Owner gives colleagues their own login: team (staff) or sales. Enforced in the database. */
export default function TeamModal({ agencyId, onClose }: { agencyId: string; onClose: () => void }) {
  const { t } = useSellingText();
  const { hostKind } = useTenant();
  const [team, setTeam] = useState<{ members: TeamMember[]; invites: TeamInvite[] } | null>(null);
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [role, setRole] = useState<'sales' | 'staff'>('sales');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const reload = useCallback(async () => {
    try {
      setTeam(await loadTeam(agencyId));
    } catch (error) {
      setMessage({ tone: 'error', text: fill(t.actionFailed, { error: error instanceof Error ? error.message : '' }) });
    }
  }, [agencyId, t.actionFailed]);

  useEffect(() => {
    reload();
  }, [reload]);

  const invite = async (event: FormEvent) => {
    event.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(clean) || busy) return;
    setBusy(true);
    setMessage(null);
    try {
      await inviteTeamMember(agencyId, clean, role, name, hostKind === 'agency');
      setMessage({ tone: 'ok', text: fill(t.inviteSent, { email: clean }) });
      setEmail('');
      setName('');
      await reload();
    } catch (error) {
      setMessage({ tone: 'error', text: fill(t.actionFailed, { error: error instanceof Error ? error.message : '' }) });
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string, who: string) => {
    if (!window.confirm(fill(t.removeConfirm, { email: who }))) return;
    try {
      await removeTeamMember(agencyId, id);
      await reload();
    } catch (error) {
      setMessage({ tone: 'error', text: fill(t.actionFailed, { error: error instanceof Error ? error.message : '' }) });
    }
  };

  const rows = [
    ...(team?.members ?? []).map((member) => ({ id: member.id, email: member.email, role: member.role, pending: false, isSelf: member.is_self })),
    ...(team?.invites ?? []).map((invite) => ({ id: invite.id, email: invite.email, role: invite.role, pending: true, isSelf: false })),
  ];

  return (
    <AgencyModal title={t.teamTitle} subtitle={t.teamBody} closeLabel={t.close} onClose={onClose}>
      <ul className="divide-y divide-stone-100 rounded-2xl ring-1 ring-stone-200">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-[#1A1714]">{row.email}{row.isSelf ? ` (${t.you})` : ''}</p>
              <p className="truncate text-xs text-stone-500">{t[`role_${row.role}`]}{row.pending ? ` · ${t.invitePending}` : ''}</p>
            </div>
            {row.role !== 'owner' && (
              <button type="button" onClick={() => remove(row.id, row.email)}
                className="rounded-full border border-stone-200 px-3 py-1 text-sm font-medium text-stone-700 hover:bg-stone-50">{t.remove}</button>
            )}
          </li>
        ))}
      </ul>

      <form onSubmit={invite} className="mt-6 space-y-4 border-t border-stone-100 pt-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={fieldLabel}>{t.inviteEmail}</span>
            <input type="email" required className={fieldInput} value={email} maxLength={254} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block">
            <span className={fieldLabel}>{t.inviteName}</span>
            <input className={fieldInput} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} />
          </label>
        </div>
        <fieldset>
          <legend className={fieldLabel}>{t.inviteRole}</legend>
          <div className="mt-2 space-y-2">
            {(['sales', 'staff'] as const).map((option) => (
              <label key={option} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ring-1 ring-inset ring-stone-200 has-[:checked]:ring-[#1A1714]">
                <input type="radio" name="team-role" checked={role === option} onChange={() => setRole(option)} className="accent-[#1A1714]" />
                <span className="text-sm text-[#1A1714]">{t[`role_${option}`]}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {message && (
          <p role={message.tone === 'error' ? 'alert' : 'status'}
            className={`rounded-xl px-4 py-3 text-sm ${message.tone === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
            {message.text}
          </p>
        )}
        <div className="flex justify-end">
          <button type="submit" disabled={busy || !EMAIL_PATTERN.test(email.trim())} className={primaryButton}>
            <UserPlus className="h-4 w-4" aria-hidden="true" />{busy ? t.sending : t.invite}
          </button>
        </div>
      </form>
    </AgencyModal>
  );
}

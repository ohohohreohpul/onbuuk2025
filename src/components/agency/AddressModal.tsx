import { useState, type FormEvent } from 'react';
import { Check, Copy, Globe, Loader2 } from 'lucide-react';
import { fillText } from '../../lib/bookingLanguage';
import { agencyAppUrl } from '../../lib/tenantHost';
import AgencyModal, { fieldInput, fieldLabel, primaryButton, secondaryButton } from './AgencyModal';
import { useAgencyText } from './useAgencyText';
import { agencyDomain, type Agency, type DomainStatus } from './agencyApi';

interface AddressModalProps {
  agency: Agency;
  isOwner: boolean;
  onClose: () => void;
  onChanged: () => void;
}

const COPIED_MS = 1800;

/** Where clients log in: the agency's platform subdomain until its own domain is live, then only its own domain. */
export default function AddressModal({ agency, isOwner, onClose, onChanged }: AddressModalProps) {
  const { t } = useAgencyText();
  const [domainInput, setDomainInput] = useState(agency.app_domain ?? '');
  const [status, setStatus] = useState<DomainStatus | null>(null);
  const [busy, setBusy] = useState<'add' | 'check' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const platformUrl = agencyAppUrl(agency.slug);
  const ownUrl = agency.app_domain ? `https://${agency.app_domain}` : null;
  const isLive = status ? status.isVerified : Boolean(agency.app_domain_verified_at);

  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(url);
      window.setTimeout(() => setCopied(null), COPIED_MS);
    } catch (copyError) {
      console.error('Could not copy the address:', copyError);
    }
  };

  const run = async (action: 'add' | 'check' | 'remove') => {
    setBusy(action);
    setError(null);
    try {
      const result = await agencyDomain(agency.id, action, action === 'add' ? domainInput : undefined);
      setStatus(result);
      if (action === 'remove') setDomainInput('');
      onChanged();
    } catch (domainError) {
      console.error('Agency domain update failed:', domainError);
      setError(fillText(t.domainFailed, { error: domainError instanceof Error ? domainError.message : '' }));
    } finally {
      setBusy(null);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (domainInput.trim()) run('add');
  };

  const addressRow = (url: string, badge: string, isGood: boolean) => (
    <div className="flex items-center gap-2 rounded-2xl border border-stone-200 p-3">
      <Globe className="h-4 w-4 shrink-0 text-stone-400" aria-hidden="true" />
      <a href={url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate text-sm font-medium text-[#1A1714] underline-offset-2 hover:underline">
        {url.replace(/^https?:\/\//, '')}
      </a>
      <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${isGood ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'}`}>{badge}</span>
      <button type="button" onClick={() => copy(url)} aria-label={t.copy}
        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-stone-500 transition hover:bg-stone-100 hover:text-[#1A1714]">
        {copied === url ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );

  return (
    <AgencyModal title={t.addressTitle} subtitle={t.addressBody} closeLabel={t.close} onClose={onClose}>
      <div className="space-y-6">
        {/* White label: once the own domain is live, the platform address is not shown. */}
        {!isLive && addressRow(platformUrl, t.zennoAddress, true)}

        <section aria-labelledby="own-domain">
          <h3 id="own-domain" className={fieldLabel}>{t.ownDomain}</h3>
          {ownUrl ? (
            <div className="mt-2 space-y-3">
              {addressRow(ownUrl, isLive ? t.domainLive : t.domainPending, isLive)}
              {!isLive && status?.records && status.records.length > 0 && (
                <div className="rounded-2xl bg-stone-50 p-4">
                  <p className="text-sm text-stone-600">{t.dnsIntro}</p>
                  <table className="mt-3 w-full table-fixed text-left text-xs">
                    <thead className="text-stone-400">
                      <tr><th className="w-16 pb-1 font-semibold">{t.dnsType}</th><th className="w-1/3 pb-1 font-semibold">{t.dnsName}</th><th className="pb-1 font-semibold">{t.dnsValue}</th></tr>
                    </thead>
                    <tbody className="font-mono text-[#1A1714]">
                      {status.records.map((record) => (
                        <tr key={`${record.type}-${record.name}-${record.value}`}>
                          <td className="py-1 align-top">{record.type}</td>
                          <td className="break-all py-1 pr-2 align-top">{record.name}</td>
                          <td className="break-all py-1 align-top">{record.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {isOwner && (
                <div className="flex flex-wrap gap-2">
                  {!isLive && (
                    <button type="button" onClick={() => run('check')} disabled={busy !== null} className={primaryButton}>
                      {busy === 'check' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                      {busy === 'check' ? t.checking : t.checkDns}
                    </button>
                  )}
                  <button type="button" onClick={() => run('remove')} disabled={busy !== null} className={secondaryButton}>
                    {busy === 'remove' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                    {t.removeDomain}
                  </button>
                </div>
              )}
            </div>
          ) : isOwner ? (
            <form onSubmit={submit} className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input value={domainInput} onChange={(event) => setDomainInput(event.target.value)} inputMode="url"
                placeholder="app.your-agency.de" aria-label={t.ownDomain} className={`${fieldInput} mt-0 flex-1`} />
              <button type="submit" disabled={!domainInput.trim() || busy !== null} className={primaryButton}>
                {busy === 'add' && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {busy === 'add' ? t.connecting : t.connect}
              </button>
            </form>
          ) : (
            <p className="mt-2 text-sm text-stone-500">{t.ownerOnly}</p>
          )}
          {!ownUrl && isOwner && <p className="mt-1.5 text-xs text-stone-500">{t.ownDomainHint}</p>}
        </section>

        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </div>
    </AgencyModal>
  );
}

import { useState } from 'react';
import { AlertTriangle, ClipboardList, FileText } from 'lucide-react';
import { adminAuth } from '../../lib/adminAuth';
import { useAdminText } from '../../lib/adminLanguage';
import { useTenant } from '../../lib/tenantContext';
import { legalPath } from '../../lib/legal/legalPaths';
import type { LegalVersion } from '../../lib/legal/legalApi';
import { EMPTY_LEGAL_PROFILE, LEGAL_KINDS, relevantLegalKinds, validateLegalProfile, type LegalKind } from '../../lib/legal/legalProfile';
import { ADMIN_ICON_TILE, ADMIN_SECONDARY_BUTTON, ADMIN_STATUS_PILL, ADMIN_SURFACE, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import LegalDocumentModal from './LegalDocumentModal';
import LegalProfileModal from './LegalProfileModal';
import { LEGAL_VIEW_TEXT } from './legalViewText';
import { useLegalData } from './useLegalData';

const ROLES_THAT_MANAGE_LEGAL = ['owner', 'admin'];
const PILL_TONE = { good: 'bg-emerald-50 text-emerald-800', warn: 'bg-amber-50 text-amber-900', idle: 'bg-stone-100 text-stone-600' };

type Status = { label: string; tone: keyof typeof PILL_TONE };

function documentStatus(versions: readonly LegalVersion[], t: Record<string, string>): Status {
  const latest = versions[0];
  if (!latest) return { label: t.statusNone, tone: 'idle' };
  if (latest.isPublished) return { label: `${t.statusLive} · ${t.versionLabel} ${latest.version}`, tone: 'good' };
  if (versions.some((version) => version.isPublished)) return { label: t.statusOutdated, tone: 'warn' };
  return { label: t.statusDraft, tone: 'warn' };
}

/** Rechtstexte app home: the answers card and one row per text (status + "Bearbeiten"). */
export default function LegalView() {
  const { t } = useAdminText(LEGAL_VIEW_TEXT);
  const { businessId, businessName } = useTenant();
  const { profile, versions, baseUrl, status, reload, setProfile } = useLegalData(businessId);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [openKind, setOpenKind] = useState<LegalKind | null>(null);
  const canManage = ROLES_THAT_MANAGE_LEGAL.includes(adminAuth.getCurrentUser()?.role ?? '');

  if (status === 'error') {
    return (
      <div role="alert" className={`${ADMIN_SURFACE} flex flex-wrap items-center gap-3 p-5 text-sm text-red-800`}>
        {t.loadError}
        <button type="button" onClick={reload} className={ADMIN_SECONDARY_BUTTON}>{t.retry}</button>
      </div>
    );
  }

  const isProfileComplete = profile !== null && validateLegalProfile(profile).length === 0;
  const versionsOf = (kind: LegalKind) => versions.filter((version) => version.kind === kind);
  const relevantKinds = relevantLegalKinds(profile ?? EMPTY_LEGAL_PROFILE);
  // Texts already saved stay listed even if the answers say they are no longer needed.
  const kinds = LEGAL_KINDS.filter((kind) => relevantKinds.includes(kind) || versionsOf(kind).length > 0);
  const profileStatus: Status = profile === null
    ? { label: t.profileMissing, tone: 'idle' }
    : isProfileComplete ? { label: t.profileReady, tone: 'good' } : { label: t.profileIncomplete, tone: 'warn' };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight text-[#1A1714]">{t.title}</h1>
        <p className="max-w-2xl text-sm text-stone-600">{t.intro}</p>
      </header>

      <p className="flex max-w-3xl items-start gap-2 rounded-xl bg-amber-50/90 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-900/10">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        {t.disclaimer}
      </p>
      {!canManage && <p className="text-sm text-stone-500">{t.readOnly}</p>}

      <section className={`${ADMIN_SURFACE} flex items-center gap-4 p-4 sm:p-5`} aria-label={t.profileTitle}>
        <span className={ADMIN_ICON_TILE}><ClipboardList className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-[#1A1714]">{t.profileTitle}</p>
          <span className={`${ADMIN_STATUS_PILL} mt-1 ${PILL_TONE[profileStatus.tone]}`}>{status === 'loading' ? '…' : profileStatus.label}</span>
        </div>
        {canManage && status === 'ready' && (
          <button type="button" onClick={() => setIsEditingProfile(true)} className={ADMIN_TERTIARY_BUTTON}>{t.edit}</button>
        )}
      </section>

      <section aria-labelledby="legal-texts-title" className="space-y-3">
        <h2 id="legal-texts-title" className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">{t.textsTitle}</h2>
        <ul className={`${ADMIN_SURFACE} divide-y divide-stone-900/[0.06]`}>
          {kinds.map((kind) => {
            const kindStatus = documentStatus(versionsOf(kind), t);
            const isOpenable = isProfileComplete || versionsOf(kind).length > 0;
            return (
              <li key={kind} className="flex items-center gap-4 px-4 py-3.5 sm:px-5">
                <span className={ADMIN_ICON_TILE}><FileText className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-[#1A1714]">{t[`name_${kind}`]}</p>
                  <p className="truncate text-xs text-stone-500">{isOpenable ? t[`hint_${kind}`] : t.fillProfileFirst}</p>
                </div>
                <span className={`${ADMIN_STATUS_PILL} hidden sm:inline-flex ${PILL_TONE[kindStatus.tone]}`}>{status === 'loading' ? '…' : kindStatus.label}</span>
                <button type="button" disabled={!isOpenable} onClick={() => setOpenKind(kind)} className={ADMIN_TERTIARY_BUTTON}>{t.edit}</button>
              </li>
            );
          })}
        </ul>
        {!kinds.includes('widerruf') && <p className="text-xs text-stone-500">{t.notNeeded}</p>}
      </section>

      {isEditingProfile && businessId && (
        <LegalProfileModal businessId={businessId} initialProfile={profile ?? { ...EMPTY_LEGAL_PROFILE, companyName: businessName ?? '' }}
          onClose={() => setIsEditingProfile(false)}
          onSaved={(saved) => { setProfile(saved); setIsEditingProfile(false); }} />
      )}
      {openKind && (
        <LegalDocumentModal kind={openKind} profile={profile ?? EMPTY_LEGAL_PROFILE} versions={versionsOf(openKind)}
          publicUrl={baseUrl ? `${baseUrl.replace(/\/$/, '')}${legalPath(openKind)}` : null}
          canManage={canManage} onClose={() => setOpenKind(null)} onChanged={reload} />
      )}
    </div>
  );
}

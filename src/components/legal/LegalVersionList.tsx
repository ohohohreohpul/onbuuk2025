import { useAdminText } from '../../lib/adminLanguage';
import type { LegalVersion } from '../../lib/legal/legalApi';
import { ADMIN_STATUS_PILL, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import { LEGAL_EDITOR_TEXT } from './legalEditorText';
import { LEGAL_VIEW_TEXT } from './legalViewText';

interface LegalVersionListProps {
  versions: readonly LegalVersion[];
  canManage: boolean;
  isBusy: boolean;
  onOpen: (version: LegalVersion) => void;
  onPublish: (version: LegalVersion) => void;
}

/** Saved versions of one text, newest first; one may be live. */
export default function LegalVersionList({ versions, canManage, isBusy, onOpen, onPublish }: LegalVersionListProps) {
  const { t, locale } = useAdminText(LEGAL_EDITOR_TEXT);
  const { t: viewText } = useAdminText(LEGAL_VIEW_TEXT);
  if (versions.length === 0) return null;

  const dateOf = (iso: string) => new Date(iso).toLocaleString(locale, { dateStyle: 'medium', timeStyle: 'short' });

  return (
    <section aria-label={t.history} className="space-y-2">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">{t.history}</h3>
      <ul className="divide-y divide-stone-900/[0.06] rounded-2xl bg-white/60 ring-1 ring-stone-900/[0.06]">
        {versions.map((version) => (
          <li key={version.version} className="flex flex-wrap items-center gap-2 px-3.5 py-2.5 text-sm">
            <button type="button" onClick={() => onOpen(version)} className="font-medium text-[#1A1714] hover:underline">
              {viewText.versionLabel} {version.version}
            </button>
            <span className="text-xs text-stone-500">{dateOf(version.createdAt)} · {version.source === 'edited' ? t.edited : t.template}</span>
            {version.isPublished && <span className={`${ADMIN_STATUS_PILL} bg-emerald-50 text-emerald-800`}>{t.live}</span>}
            {canManage && !version.isPublished && (
              <button type="button" disabled={isBusy} onClick={() => onPublish(version)} className={`${ADMIN_TERTIARY_BUTTON} ml-auto`}>
                {t.publishVersion}
              </button>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

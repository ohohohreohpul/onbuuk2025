import { useMemo, useState } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { publishLegalVersion, saveLegalVersion, unpublishLegalText, type LegalVersion } from '../../lib/legal/legalApi';
import { generateLegalText } from '../../lib/legal/generateLegalTexts';
import type { LegalKind, LegalProfile } from '../../lib/legal/legalProfile';
import { ADMIN_INPUT, ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON, ADMIN_SEGMENTED_CONTROL, ADMIN_SEGMENT_ACTIVE, ADMIN_SEGMENT_INACTIVE, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import LegalDocumentBody from './LegalDocumentBody';
import LegalModalShell from './LegalModalShell';
import LegalShareBar from './LegalShareBar';
import LegalVersionList from './LegalVersionList';
import { LEGAL_EDITOR_TEXT } from './legalEditorText';
import { LEGAL_VIEW_TEXT } from './legalViewText';

const MAX_BODY_LENGTH = 100000;

interface LegalDocumentModalProps {
  kind: LegalKind;
  profile: LegalProfile;
  /** Versions of this kind, newest first. */
  versions: readonly LegalVersion[];
  publicUrl: string | null;
  canManage: boolean;
  onClose: () => void;
  /** Something was saved or published: reload the list. */
  onChanged: () => void;
}

/** Popup to review, edit, save and publish one legal text. */
export default function LegalDocumentModal({ kind, profile, versions, publicUrl, canManage, onClose, onChanged }: LegalDocumentModalProps) {
  const { t } = useAdminText(LEGAL_EDITOR_TEXT);
  const { t: viewText } = useAdminText(LEGAL_VIEW_TEXT);
  const templateText = useMemo(() => {
    const result = generateLegalText(kind, profile);
    return result.ok ? result.text : '';
  }, [kind, profile]);
  const [body, setBody] = useState(() => versions[0]?.body ?? templateText);
  const [mode, setMode] = useState<'edit' | 'preview'>('preview');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const published = versions.find((version) => version.isPublished) ?? null;
  const isUnchanged = versions[0]?.body === body;

  const run = async (action: () => Promise<unknown>, failMessage: string) => {
    setIsBusy(true);
    setError(null);
    try {
      await action();
      onChanged();
    } catch {
      setError(failMessage);
    } finally {
      setIsBusy(false);
    }
  };

  const save = (publish: boolean) => {
    if (body.trim() === '') {
      setError(t.emptyError);
      return;
    }
    const source = body === templateText ? 'template' : 'edited';
    // Publishing the latest saved text unchanged needs no new version.
    if (publish && isUnchanged && versions[0]) return run(() => publishLegalVersion(kind, versions[0].version), t.publishError);
    return run(() => saveLegalVersion(kind, body, source, publish), t.saveError);
  };

  const resetToTemplate = () => {
    if (body !== templateText && !window.confirm(t.templateConfirm)) return;
    setBody(templateText);
  };

  return (
    <LegalModalShell
      title={viewText[`name_${kind}`]}
      subtitle={viewText[`hint_${kind}`]}
      closeLabel={t.close}
      onClose={onClose}
      footer={canManage ? (
        <>
          {error && <p role="alert" className="mr-auto text-sm text-red-700">{error}</p>}
          {published && (
            <button type="button" disabled={isBusy} onClick={() => run(() => unpublishLegalText(kind), t.publishError)} className={ADMIN_TERTIARY_BUTTON}>
              {t.unpublish}
            </button>
          )}
          <button type="button" disabled={isBusy || (isUnchanged && versions.length > 0)} onClick={() => save(false)} className={ADMIN_SECONDARY_BUTTON}>
            {isBusy ? t.saving : t.saveDraft}
          </button>
          <button type="button" disabled={isBusy || (isUnchanged && versions[0]?.isPublished)} onClick={() => save(true)} className={ADMIN_PRIMARY_BUTTON}>
            {isBusy ? t.saving : t.saveAndPublish}
          </button>
        </>
      ) : (
        <button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON}>{t.close}</button>
      )}
    >
      <div className="space-y-5">
        <p className="flex items-start gap-2 rounded-xl bg-amber-50/90 px-3.5 py-2.5 text-sm text-amber-900 ring-1 ring-amber-900/10">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          {viewText.disclaimer}
        </p>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="tablist" className={ADMIN_SEGMENTED_CONTROL}>
            {(['preview', 'edit'] as const).map((option) => (
              <button key={option} type="button" role="tab" aria-selected={mode === option} onClick={() => setMode(option)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium transition ${mode === option ? ADMIN_SEGMENT_ACTIVE : ADMIN_SEGMENT_INACTIVE}`}>
                {option === 'preview' ? t.preview : t.editText}
              </button>
            ))}
          </div>
          {canManage && templateText && (
            <button type="button" onClick={resetToTemplate} className={ADMIN_TERTIARY_BUTTON}>
              <RotateCcw className="h-4 w-4" aria-hidden="true" />{t.fromTemplate}
            </button>
          )}
        </div>

        {mode === 'edit' && canManage ? (
          <div className="space-y-1.5">
            <textarea value={body} maxLength={MAX_BODY_LENGTH} rows={18} aria-label={t.editText}
              onChange={(event) => setBody(event.target.value)} className={`${ADMIN_INPUT} font-mono text-[13px] leading-relaxed`} />
            <p className="text-xs text-stone-500">{t.editorHint}</p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white/80 p-5 ring-1 ring-stone-900/[0.06]">
            <LegalDocumentBody text={body} />
          </div>
        )}

        <LegalShareBar publicUrl={published ? publicUrl : null} publishedBody={published?.body ?? null} />
        <LegalVersionList versions={versions} canManage={canManage} isBusy={isBusy}
          onOpen={(version) => setBody(version.body)}
          onPublish={(version) => run(() => publishLegalVersion(kind, version.version), t.publishError)} />
      </div>
    </LegalModalShell>
  );
}

import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { toHtml, toPlainText } from '../../lib/legal/legalMarkup';
import { ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import { LEGAL_EDITOR_TEXT } from './legalEditorText';

type CopyTarget = 'link' | 'text' | 'html';
const COPIED_FEEDBACK_MS = 1800;

interface LegalShareBarProps {
  /** Address of the published text; null while nothing is published. */
  publicUrl: string | null;
  /** The published text (what visitors see). */
  publishedBody: string | null;
}

/** The public address plus copy buttons, for pasting into the shop's own website. */
export default function LegalShareBar({ publicUrl, publishedBody }: LegalShareBarProps) {
  const { t } = useAdminText(LEGAL_EDITOR_TEXT);
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!publicUrl || !publishedBody) return null;

  const copy = async (target: CopyTarget) => {
    const value = target === 'link' ? publicUrl : target === 'text' ? toPlainText(publishedBody) : toHtml(publishedBody);
    setError(null);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(target);
      window.setTimeout(() => setCopied((current) => (current === target ? null : current)), COPIED_FEEDBACK_MS);
    } catch (copyError) {
      console.error('Rechtstexte: could not copy to the clipboard:', copyError);
      setError(t.copyError);
    }
  };

  const label = (target: CopyTarget, text: string) => (copied === target ? t.copied : text);
  const icon = (target: CopyTarget) => (copied === target
    ? <Check className="h-4 w-4" aria-hidden="true" />
    : <Copy className="h-4 w-4" aria-hidden="true" />);

  return (
    <div className="space-y-2 rounded-2xl bg-white/70 p-3.5 ring-1 ring-stone-900/[0.06]">
      <p className="text-xs font-medium text-stone-500">{t.publicUrl}</p>
      <a href={publicUrl} target="_blank" rel="noopener noreferrer"
        className="flex items-center gap-1.5 break-all text-sm font-medium text-[#1A1714] underline-offset-2 hover:underline">
        {publicUrl}
        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-stone-400" aria-hidden="true" />
      </a>
      <div className="flex flex-wrap gap-1" aria-live="polite">
        <button type="button" onClick={() => copy('link')} className={ADMIN_TERTIARY_BUTTON}>{icon('link')}{label('link', t.copyLink)}</button>
        <button type="button" onClick={() => copy('text')} className={ADMIN_TERTIARY_BUTTON}>{icon('text')}{label('text', t.copyText)}</button>
        <button type="button" onClick={() => copy('html')} className={ADMIN_TERTIARY_BUTTON}>{icon('html')}{label('html', t.copyHtml)}</button>
      </div>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </div>
  );
}

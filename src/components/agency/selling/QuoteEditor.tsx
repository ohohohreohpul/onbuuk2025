import { useState } from 'react';
import { Eye, Send, Trash2 } from 'lucide-react';
import { fieldInput, fieldLabel, primaryButton, secondaryButton } from '../AgencyModal';
import QuoteItemsEditor from './QuoteItemsEditor';
import QuoteRecipientFields from './QuoteRecipientFields';
import QuoteTotalsBox from './QuoteTotalsBox';
import { fill } from './quoteDocText';
import { quotePdfBlob } from './quotePdf';
import { deleteQuote, QuoteActionError, saveQuote, sendQuote } from './sellingApi';
import type { Quote, QuoteLanguage, SalesOverview } from './sellingTypes';
import type { QuoteForm } from './useQuoteForm';
import { useSellingText } from './useSellingText';

interface QuoteEditorProps {
  agencyId: string;
  quote: Quote | null;
  form: QuoteForm;
  overview: SalesOverview;
  onChanged: (quote: Quote) => void;
  onDeleted: () => void;
  onClose: () => void;
}

const LANGUAGES: { value: QuoteLanguage; label: string }[] = [
  { value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }, { value: 'th', label: 'ไทย' },
];

/** Draft quote: recipient, items with custom prices, totals; save, preview the PDF, or send it. */
export default function QuoteEditor({ agencyId, quote, form, overview, onChanged, onDeleted, onClose }: QuoteEditorProps) {
  const { t } = useSellingText();
  const [busy, setBusy] = useState<'save' | 'send' | 'preview' | null>(null);
  const [message, setMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
  const { tax } = overview;
  const hasEmail = Boolean(form.recipient.email?.trim());

  const persist = async (): Promise<Quote> => {
    const saved = await saveQuote(agencyId, quote?.id ?? null, { ...form.draft, deal_id: quote?.deal_id ?? form.draft.deal_id });
    onChanged(saved);
    return saved;
  };

  const run = async (kind: 'save' | 'send' | 'preview') => {
    if (busy || form.problem) return;
    setBusy(kind);
    setMessage(null);
    const previewWindow = kind === 'preview' ? window.open('', '_blank') : null;
    try {
      const saved = await persist();
      if (kind === 'preview') {
        const url = URL.createObjectURL(await quotePdfBlob(saved, overview.seller));
        if (previewWindow) previewWindow.location.href = url;
        else window.open(url, '_blank');
        setTimeout(() => URL.revokeObjectURL(url), 60_000);
      }
      if (kind === 'send') {
        const sent = await sendQuote(saved, overview.seller);
        onChanged(sent);
        setMessage({ tone: 'ok', text: fill(t.sentOk, { email: sent.sent_to ?? '' }) });
        return;
      }
      if (kind === 'save') onClose();
    } catch (error) {
      previewWindow?.close();
      const text = error instanceof QuoteActionError
        ? fill(t[`send_${error.code}`], { error: error.message })
        : fill(t.actionFailed, { error: error instanceof Error ? error.message : '' });
      setMessage({ tone: 'error', text });
    } finally {
      setBusy(null);
    }
  };

  const remove = async () => {
    if (!quote) return;
    try {
      await deleteQuote(quote.id);
      onDeleted();
    } catch (error) {
      setMessage({ tone: 'error', text: fill(t.actionFailed, { error: error instanceof Error ? error.message : '' }) });
    }
  };

  return (
    <div className="space-y-6">
      <QuoteRecipientFields form={form} clients={overview.clients} />

      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block">
          <span className={fieldLabel}>{t.language}</span>
          <select className={fieldInput} value={form.language} onChange={(e) => form.setLanguage(e.target.value as QuoteLanguage)}>
            {LANGUAGES.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="block">
          <span className={fieldLabel}>{t.validUntil}</span>
          <input type="date" className={fieldInput} value={form.validUntil} onChange={(e) => form.setValidUntil(e.target.value)} />
        </label>
      </div>

      <label className="block">
        <span className={fieldLabel}>{t.intro}</span>
        <textarea className={`${fieldInput} min-h-[72px]`} value={form.intro} maxLength={2000} placeholder={t.introPlaceholder}
          onChange={(e) => form.setIntro(e.target.value)} />
      </label>

      <div>
        <p className={`${fieldLabel} mb-2`}>{t.lines}</p>
        <QuoteItemsEditor rows={form.rows} onChange={form.setRows} />
      </div>

      <div>
        <QuoteTotalsBox items={form.items} vatBps={tax.vat_bps} isSmallBusiness={tax.is_small_business} />
        <p className="mt-2 text-xs text-stone-400">{tax.has_settings ? t.taxFromSettings : t.taxDefault}</p>
      </div>

      {form.problem && <p className="text-sm text-amber-700">{t[`problem_${form.problem}`]}</p>}
      {!form.problem && !hasEmail && <p className="text-sm text-stone-500">{t.needsEmail}</p>}
      {message && (
        <p role={message.tone === 'error' ? 'alert' : 'status'}
          className={`rounded-xl px-4 py-3 text-sm ${message.tone === 'error' ? 'bg-red-50 text-red-700' : 'bg-emerald-50 text-emerald-800'}`}>
          {message.text}
        </p>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-stone-100 pt-4 sm:flex-row sm:justify-end">
        {quote && (
          <button type="button" onClick={remove} className={`${secondaryButton} sm:mr-auto`}>
            <Trash2 className="h-4 w-4" aria-hidden="true" />{t.delete}
          </button>
        )}
        <button type="button" onClick={() => run('preview')} disabled={Boolean(form.problem) || busy !== null} className={secondaryButton}>
          <Eye className="h-4 w-4" aria-hidden="true" />{t.preview}
        </button>
        <button type="button" onClick={() => run('save')} disabled={Boolean(form.problem) || busy !== null} className={secondaryButton}>
          {busy === 'save' ? t.saving : t.saveDraft}
        </button>
        <button type="button" onClick={() => run('send')} disabled={Boolean(form.problem) || !hasEmail || busy !== null} className={primaryButton}>
          <Send className="h-4 w-4" aria-hidden="true" />{busy === 'send' ? t.sending : t.send}
        </button>
      </div>
    </div>
  );
}

import { useState, type FormEvent } from 'react';
import { FilePlus2, Trash2 } from 'lucide-react';
import AgencyModal, { fieldInput, fieldLabel, primaryButton, secondaryButton } from '../AgencyModal';
import { fill } from './quoteDocText';
import { QuoteStatusPill } from './SellingPills';
import { deleteDeal, saveDeal } from './sellingApi';
import { centsToInput, parseEuroInput } from './sellingRules';
import { DEAL_STAGES, type Deal, type DealDraft, type Quote } from './sellingTypes';
import { useSellingText } from './useSellingText';

interface DealModalProps {
  agencyId: string;
  deal: Deal | null;
  quotes: Quote[];
  onClose: () => void;
  onSaved: () => void;
  onOpenQuote: (quote: Quote) => void;
  onNewQuote: (deal: Deal) => void;
}

const emptyDraft: DealDraft = {
  company_name: '', contact_name: '', contact_email: '', contact_phone: '', stage: 'lead',
  value_cents: 0, expected_close: null, notes: '', business_id: null,
};

/** A lead / deal: who, which stage, how much, and its quotes. */
export default function DealModal({ agencyId, deal, quotes, onClose, onSaved, onOpenQuote, onNewQuote }: DealModalProps) {
  const { t } = useSellingText();
  const [draft, setDraft] = useState<DealDraft>(deal ? { ...deal } : emptyDraft);
  const [valueText, setValueText] = useState(centsToInput(Number(deal?.value_cents ?? 0)));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dealQuotes = deal ? quotes.filter((quote) => quote.deal_id === deal.id) : [];
  const value = parseEuroInput(valueText);
  const isValid = draft.company_name.trim().length >= 2 && value !== null;

  const set = <K extends keyof DealDraft>(key: K, next: DealDraft[K]) => setDraft((current) => ({ ...current, [key]: next }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!isValid || isSaving) return;
    setIsSaving(true);
    setError(null);
    try {
      await saveDeal(agencyId, deal?.id ?? null, { ...draft, value_cents: value ?? 0 });
      onSaved();
      onClose();
    } catch (saveError) {
      setError(fill(t.actionFailed, { error: saveError instanceof Error ? saveError.message : '' }));
    } finally {
      setIsSaving(false);
    }
  };

  const remove = async () => {
    if (!deal || !window.confirm(t.deleteDealConfirm)) return;
    try {
      await deleteDeal(agencyId, deal.id);
      onSaved();
      onClose();
    } catch (deleteError) {
      setError(fill(t.actionFailed, { error: deleteError instanceof Error ? deleteError.message : '' }));
    }
  };

  return (
    <AgencyModal title={deal ? deal.company_name : t.dealNewTitle} subtitle={deal ? t.dealTitle : undefined} closeLabel={t.close} onClose={onClose}
      footer={(
        <>
          {deal && (
            <button type="button" onClick={remove} className={`${secondaryButton} sm:mr-auto`}>
              <Trash2 className="h-4 w-4" aria-hidden="true" />{t.delete}
            </button>
          )}
          <button type="button" onClick={onClose} className={secondaryButton}>{t.cancel}</button>
          <button type="submit" form="deal-form" disabled={!isValid || isSaving} className={primaryButton}>{isSaving ? t.saving : t.save}</button>
        </>
      )}>
      <form id="deal-form" onSubmit={submit} className="space-y-4">
        <label className="block">
          <span className={fieldLabel}>{t.company}</span>
          <input className={fieldInput} value={draft.company_name} maxLength={120} required onChange={(e) => set('company_name', e.target.value)} />
        </label>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block">
            <span className={fieldLabel}>{t.contactName}</span>
            <input className={fieldInput} value={draft.contact_name ?? ''} maxLength={120} onChange={(e) => set('contact_name', e.target.value)} />
          </label>
          <label className="block">
            <span className={fieldLabel}>{t.contactEmail}</span>
            <input type="email" className={fieldInput} value={draft.contact_email ?? ''} maxLength={254} onChange={(e) => set('contact_email', e.target.value)} />
          </label>
          <label className="block">
            <span className={fieldLabel}>{t.contactPhone}</span>
            <input type="tel" className={fieldInput} value={draft.contact_phone ?? ''} maxLength={30} onChange={(e) => set('contact_phone', e.target.value)} />
          </label>
          <label className="block">
            <span className={fieldLabel}>{t.stage}</span>
            <select className={fieldInput} value={draft.stage} onChange={(e) => set('stage', e.target.value as DealDraft['stage'])}>
              {DEAL_STAGES.map((stage) => <option key={stage} value={stage}>{t[`stage_${stage}`]}</option>)}
            </select>
          </label>
          <label className="block">
            <span className={fieldLabel}>{t.value}</span>
            <input inputMode="decimal" className={fieldInput} value={valueText} onChange={(e) => setValueText(e.target.value)} aria-invalid={value === null} />
          </label>
          <label className="block">
            <span className={fieldLabel}>{t.expectedClose}</span>
            <input type="date" className={fieldInput} value={draft.expected_close ?? ''} onChange={(e) => set('expected_close', e.target.value || null)} />
          </label>
        </div>
        <label className="block">
          <span className={fieldLabel}>{t.notes}</span>
          <textarea className={`${fieldInput} min-h-[80px]`} value={draft.notes ?? ''} maxLength={2000} onChange={(e) => set('notes', e.target.value)} />
        </label>
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      </form>

      {deal && (
        <section className="mt-6 border-t border-stone-100 pt-5" aria-label={t.dealQuotes}>
          <div className="flex items-center gap-3">
            <h3 className="flex-1 text-sm font-semibold text-[#1A1714]">{t.dealQuotes}</h3>
            <button type="button" onClick={() => onNewQuote(deal)} className={secondaryButton}>
              <FilePlus2 className="h-4 w-4" aria-hidden="true" />{t.quoteForDeal}
            </button>
          </div>
          {dealQuotes.length === 0 ? (
            <p className="mt-3 text-sm text-stone-500">{t.dealNoQuotes}</p>
          ) : (
            <ul className="mt-3 divide-y divide-stone-100 rounded-2xl ring-1 ring-stone-200">
              {dealQuotes.map((quote) => (
                <li key={quote.id} className="flex items-center gap-3 px-4 py-3">
                  <p className="min-w-0 flex-1 truncate text-sm font-medium text-[#1A1714]">{quote.quote_number}</p>
                  <QuoteStatusPill status={quote.display_status} />
                  <button type="button" onClick={() => onOpenQuote(quote)}
                    className="rounded-full border border-stone-200 px-3 py-1 text-sm font-medium text-stone-700 hover:bg-stone-50">{t.open}</button>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </AgencyModal>
  );
}

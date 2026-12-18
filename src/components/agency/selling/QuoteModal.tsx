import { useState } from 'react';
import AgencyModal from '../AgencyModal';
import QuoteEditor from './QuoteEditor';
import QuoteSentView from './QuoteSentView';
import { fill } from './quoteDocText';
import type { Quote, QuoteLanguage, SalesOverview } from './sellingTypes';
import { useQuoteForm, type QuoteStart } from './useQuoteForm';
import { useSellingText } from './useSellingText';

interface QuoteModalProps {
  agencyId: string;
  start: QuoteStart;
  overview: SalesOverview;
  onChanged: (quote: Quote) => void;
  onDeleted: () => void;
  onClose: () => void;
}

/** One quote in a popup: the editor while it's a draft, afterwards the read-only view with next steps. */
export default function QuoteModal({ agencyId, start, overview, onChanged, onDeleted, onClose }: QuoteModalProps) {
  const { t, lang } = useSellingText();
  const form = useQuoteForm(start, lang as QuoteLanguage, t.presetPackage);
  // A new quote gets its id on the first save; later saves update that same quote.
  const [quoteId, setQuoteId] = useState<string | null>(start.quote?.id ?? null);
  const current = quoteId ? overview.quotes.find((quote) => quote.id === quoteId) ?? start.quote : null;
  const changed = (quote: Quote) => {
    setQuoteId(quote.id);
    onChanged(quote);
  };
  const isDraft = !current || current.status === 'draft';
  return (
    <AgencyModal wide title={current ? fill(t.quoteTitle, { number: current.quote_number }) : t.quoteNewTitle} closeLabel={t.close} onClose={onClose}>
      {isDraft ? (
        <QuoteEditor agencyId={agencyId} quote={current} form={form} overview={overview} onChanged={changed}
          onDeleted={() => { onDeleted(); onClose(); }} onClose={onClose} />
      ) : (
        <QuoteSentView quote={current} overview={overview} onChanged={changed} />
      )}
    </AgencyModal>
  );
}

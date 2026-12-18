import { useCallback, useEffect, useState } from 'react';
import { loadSalesOverview } from './sellingApi';
import type { Quote, SalesOverview } from './sellingTypes';

/** Loads the selling area of an agency and keeps it fresh after changes. */
export function useSelling(agencyId: string) {
  const [overview, setOverview] = useState<SalesOverview | null>(null);
  const [hasFailed, setHasFailed] = useState(false);

  const reload = useCallback(async () => {
    try {
      setOverview(await loadSalesOverview(agencyId));
      setHasFailed(false);
    } catch (error) {
      console.error('Could not load sales:', error);
      setHasFailed(true);
    }
  }, [agencyId]);

  useEffect(() => {
    reload();
  }, [reload]);

  /** Puts a changed quote in place without a round trip (the deal list reloads separately). */
  const replaceQuote = useCallback((quote: Quote) => {
    setOverview((current) => current && {
      ...current,
      quotes: current.quotes.some((q) => q.id === quote.id)
        ? current.quotes.map((q) => (q.id === quote.id ? quote : q))
        : [quote, ...current.quotes],
    });
  }, []);

  return { overview, hasFailed, reload, replaceQuote };
}

export type Selling = ReturnType<typeof useSelling>;

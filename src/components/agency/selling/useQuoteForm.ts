import { useMemo, useState } from 'react';
import { centsToInput, DEFAULT_VALID_DAYS, isoDayInDays, parseEuroInput, quoteProblem, type QuoteProblem } from './sellingRules';
import type { Deal, Quote, QuoteDraft, QuoteItem, QuoteLanguage, QuoteRecipient, SalesClient } from './sellingTypes';
import { newRow, type ItemRow } from './QuoteItemsEditor';

export interface QuoteStart {
  quote: Quote | null;
  deal: Deal | null;
}

const rowsOf = (items: QuoteItem[]): ItemRow[] =>
  items.map((item) => ({ ...newRow(item.label, item.kind, centsToInput(item.unit_cents)), quantity: String(item.quantity) }));

/** Items from the text rows, or null when a quantity or price isn't a number yet. */
export function itemsOf(rows: ItemRow[]): QuoteItem[] | null {
  const items: QuoteItem[] = [];
  for (const row of rows) {
    const unit = parseEuroInput(row.price);
    const quantity = Number(row.quantity);
    if (unit === null || !Number.isInteger(quantity) || row.quantity === '') return null;
    items.push({ label: row.label.trim(), kind: row.kind, quantity, unit_cents: unit });
  }
  return items;
}

/** Form state of a draft quote: recipient, language, validity, note and the item rows. */
export function useQuoteForm({ quote, deal }: QuoteStart, defaultLanguage: QuoteLanguage, firstItemLabel: string) {
  const [recipient, setRecipient] = useState<QuoteRecipient>(quote?.recipient ?? {
    company_name: deal?.company_name ?? '',
    contact_name: deal?.contact_name ?? undefined,
    email: deal?.contact_email ?? undefined,
  });
  const [businessId, setBusinessId] = useState<string | null>(deal?.business_id ?? null);
  const [language, setLanguage] = useState<QuoteLanguage>(quote?.language ?? defaultLanguage);
  const [validUntil, setValidUntil] = useState(quote?.valid_until ?? isoDayInDays(DEFAULT_VALID_DAYS));
  const [intro, setIntro] = useState(quote?.intro ?? '');
  const [rows, setRows] = useState<ItemRow[]>(quote ? rowsOf(quote.items) : [newRow(firstItemLabel, 'monthly')]);

  const items = useMemo(() => itemsOf(rows), [rows]);
  const draft: QuoteDraft = {
    deal_id: quote?.deal_id ?? deal?.id ?? null,
    business_id: businessId,
    language,
    valid_until: validUntil,
    intro,
    recipient,
    items: items ?? [],
  };
  const problem: QuoteProblem | null = items === null ? 'itemAmount' : quoteProblem(draft);

  const pickClient = (client: SalesClient | null) => {
    setBusinessId(client?.id ?? null);
    if (!client) return;
    setRecipient({
      company_name: client.name,
      contact_name: client.contact_name ?? undefined,
      email: client.email ?? undefined,
      street: client.street ?? undefined,
      zip: client.zip ?? undefined,
      city: client.city ?? undefined,
    });
  };

  return {
    recipient, setRecipient, businessId, pickClient, language, setLanguage, validUntil, setValidUntil,
    intro, setIntro, rows, setRows, items: items ?? [], draft, problem,
  };
}

export type QuoteForm = ReturnType<typeof useQuoteForm>;

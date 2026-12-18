/**
 * Pipeline and quote arithmetic (pure, tested). Stage probabilities follow the common
 * CRM defaults (Twenty / Odoo): the further a deal is, the more of its value counts.
 */
import type { Deal, DealStage, QuoteDraft, QuoteItem } from './sellingTypes';

export const STAGE_PROBABILITY: Record<DealStage, number> = {
  lead: 10,
  talking: 25,
  proposal: 50,
  negotiation: 75,
  won: 100,
  lost: 0,
};

export const OPEN_STAGES: readonly DealStage[] = ['lead', 'talking', 'proposal', 'negotiation'];
export const isOpenDeal = (deal: Pick<Deal, 'stage'>): boolean => OPEN_STAGES.includes(deal.stage);

export const MONTHS_PER_YEAR = 12;
const BPS = 10_000;
const PERCENT = 100;

/** Berlin calendar month of an ISO timestamp, e.g. "2026-12". */
export const berlinMonth = (iso: string | Date): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Berlin', year: 'numeric', month: '2-digit' }).format(new Date(iso)).slice(0, 7);

export interface PipelineSummary {
  openCount: number;
  openCents: number;
  weightedCents: number;
  wonThisMonthCents: number;
  wonThisMonthCount: number;
}

/** "How much is in the pipeline": open value, value weighted by stage, and what was won this month. */
export function pipelineSummary(deals: Deal[], now: Date = new Date()): PipelineSummary {
  const month = berlinMonth(now);
  const open = deals.filter(isOpenDeal);
  const wonThisMonth = deals.filter((deal) => deal.stage === 'won' && deal.won_at && berlinMonth(deal.won_at) === month);
  return {
    openCount: open.length,
    openCents: open.reduce((sum, deal) => sum + Number(deal.value_cents), 0),
    weightedCents: Math.round(open.reduce((sum, deal) => sum + Number(deal.value_cents) * STAGE_PROBABILITY[deal.stage] / PERCENT, 0)),
    wonThisMonthCents: wonThisMonth.reduce((sum, deal) => sum + Number(deal.value_cents), 0),
    wonThisMonthCount: wonThisMonth.length,
  };
}

export const lineTotal = (item: Pick<QuoteItem, 'quantity' | 'unit_cents'>): number => item.quantity * item.unit_cents;

export interface QuoteTotals {
  oneTimeNet: number;
  monthlyNet: number;
  oneTimeVat: number;
  monthlyVat: number;
  oneTimeGross: number;
  monthlyGross: number;
  /** One-time + 12 monthly payments (net): the deal value. */
  yearValue: number;
}

export function quoteTotals(items: QuoteItem[], vatBps: number, isSmallBusiness: boolean): QuoteTotals {
  const rate = isSmallBusiness ? 0 : vatBps;
  const sum = (kind: QuoteItem['kind']) => items.filter((item) => item.kind === kind).reduce((total, item) => total + lineTotal(item), 0);
  const oneTimeNet = sum('one_time');
  const monthlyNet = sum('monthly');
  const oneTimeVat = Math.round(oneTimeNet * rate / BPS);
  const monthlyVat = Math.round(monthlyNet * rate / BPS);
  return {
    oneTimeNet, monthlyNet, oneTimeVat, monthlyVat,
    oneTimeGross: oneTimeNet + oneTimeVat,
    monthlyGross: monthlyNet + monthlyVat,
    yearValue: oneTimeNet + MONTHS_PER_YEAR * monthlyNet,
  };
}

/** "49,90" / "49.90" / "1.299,00" / "1299" -> cents; null when it isn't a clear price. */
export function parseEuroInput(value: string): number | null {
  const clean = value.replace(/\s|€/g, '');
  let normalized: string | null = null;
  if (/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(clean)) normalized = clean.replace(/\./g, '').replace(',', '.');
  else if (/^\d+([.,]\d{1,2})?$/.test(clean)) normalized = clean.replace(',', '.');
  if (normalized === null) return null;
  return Math.round(Number(normalized) * PERCENT);
}

export const centsToInput = (cents: number): string => (cents / PERCENT).toFixed(2).replace('.', ',');

const DAY_MS = 86_400_000;
export const DEFAULT_VALID_DAYS = 30;

export const isoDayInDays = (days: number, from: Date = new Date()): string =>
  new Date(from.getTime() + days * DAY_MS).toISOString().slice(0, 10);

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
export const MAX_ITEMS = 30;
export const MAX_LABEL = 120;
export const MAX_UNIT_CENTS = 10_000_000;
export const MAX_QUANTITY = 1000;

export type QuoteProblem = 'company' | 'email' | 'items' | 'itemLabel' | 'itemAmount' | 'validUntil';

/** First thing that keeps a draft from being saved, or null. */
export function quoteProblem(draft: QuoteDraft, today: string = isoDayInDays(0)): QuoteProblem | null {
  const company = draft.recipient.company_name.trim();
  if (company.length < 2 || company.length > MAX_LABEL) return 'company';
  const email = draft.recipient.email?.trim() ?? '';
  if (email && !EMAIL.test(email)) return 'email';
  if (draft.items.length === 0 || draft.items.length > MAX_ITEMS) return 'items';
  if (draft.items.some((item) => !item.label.trim() || item.label.trim().length > MAX_LABEL)) return 'itemLabel';
  if (draft.items.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY
    || !Number.isInteger(item.unit_cents) || item.unit_cents < 0 || item.unit_cents > MAX_UNIT_CENTS)) return 'itemAmount';
  if (!draft.valid_until || draft.valid_until < today) return 'validUntil';
  return null;
}

export const canSendQuote = (draft: QuoteDraft): boolean => quoteProblem(draft) === null && Boolean(draft.recipient.email?.trim());

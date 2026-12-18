/** Shapes of the agency selling area (deals, quotes) as the database returns them. */

export const DEAL_STAGES = ['lead', 'talking', 'proposal', 'negotiation', 'won', 'lost'] as const;
export type DealStage = (typeof DEAL_STAGES)[number];

export interface Deal {
  id: string;
  agency_id: string;
  business_id: string | null;
  company_name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  stage: DealStage;
  value_cents: number;
  expected_close: string | null;
  notes: string | null;
  won_at: string | null;
  lost_at: string | null;
  created_at: string;
  updated_at: string;
}

export type QuoteItemKind = 'one_time' | 'monthly';

export interface QuoteItem {
  label: string;
  kind: QuoteItemKind;
  quantity: number;
  unit_cents: number;
}

export interface QuoteRecipient {
  company_name: string;
  contact_name?: string;
  email?: string;
  street?: string;
  zip?: string;
  city?: string;
}

export type QuoteLanguage = 'de' | 'en' | 'th';
export type QuoteStatus = 'draft' | 'sent' | 'accepted' | 'declined';
export type QuoteDisplayStatus = QuoteStatus | 'expired';

export interface Seller {
  name?: string;
  street?: string;
  zip?: string;
  city?: string;
  tax_number?: string;
  vat_id?: string;
  email?: string;
  phone?: string;
}

export interface Quote {
  id: string;
  agency_id: string;
  deal_id: string;
  quote_number: string;
  public_token: string | null;
  language: QuoteLanguage;
  recipient: QuoteRecipient;
  intro: string | null;
  items: QuoteItem[];
  vat_bps: number;
  is_small_business: boolean;
  one_time_net_cents: number;
  monthly_net_cents: number;
  currency: string;
  valid_until: string;
  seller: Seller | null;
  status: QuoteStatus;
  display_status: QuoteDisplayStatus;
  sent_at: string | null;
  sent_to: string | null;
  viewed_at: string | null;
  accepted_at: string | null;
  accepted_by_name: string | null;
  declined_at: string | null;
  stripe_customer_id: string | null;
  stripe_subscription_id: string | null;
  stripe_invoice_id: string | null;
  stripe_invoice_url: string | null;
  stripe_error: string | null;
  created_at: string;
}

export interface SalesClient {
  id: string;
  name: string;
  contact_name: string | null;
  email: string | null;
  street: string | null;
  zip: string | null;
  city: string | null;
}

export interface SalesOverview {
  deals: Deal[];
  quotes: Quote[];
  clients: SalesClient[];
  tax: { vat_bps: number; is_small_business: boolean; has_settings: boolean };
  seller: Seller;
  stripe: { connected: boolean; charges_enabled: boolean; details_submitted: boolean };
}

/** What the quote form edits (a draft). */
export interface QuoteDraft {
  deal_id: string | null;
  business_id: string | null;
  language: QuoteLanguage;
  valid_until: string;
  intro: string;
  recipient: QuoteRecipient;
  items: QuoteItem[];
}

export type DealDraft = Pick<Deal, 'company_name' | 'contact_name' | 'contact_email' | 'contact_phone' | 'stage' | 'value_cents' | 'expected_close' | 'notes' | 'business_id'>;

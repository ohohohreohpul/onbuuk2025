/**
 * Turns an accepted quote into billing on the agency's connected Stripe account:
 *   customer -> one-time lines as invoice items -> monthly lines as a subscription
 *   (its first invoice picks up the one-time items) or, without monthly lines, one invoice.
 * The invoice is finalized so the customer can pay right away (hosted invoice page).
 * Every object has an idempotency key derived from the quote, so a retry is safe.
 */
import { stripeCall } from "../_shared/agencyStripe.ts";

export interface QuoteItem {
  label: string;
  kind: "one_time" | "monthly";
  quantity: number;
  unit_cents: number;
}

export interface BillingQuote {
  id: string;
  quote_number: string;
  language: string;
  status: string;
  recipient: { company_name: string; contact_name?: string; email?: string; street?: string; zip?: string; city?: string };
  items: QuoteItem[];
  vat_bps: number;
  is_small_business: boolean;
  one_time_net_cents: number;
  monthly_net_cents: number;
  valid_until: string;
  stripe_invoice_url: string | null;
}

export interface BillingResult {
  customer_id: string;
  subscription_id: string | null;
  invoice_id: string;
  invoice_url: string | null;
}

type StripeObject = { id: string } & Record<string, unknown>;
const VAT_MARKER = "agency_quote_vat";

async function taxRateFor(account: string, quote: BillingQuote): Promise<string | null> {
  if (quote.is_small_business || quote.vat_bps <= 0) return null;
  const percentage = quote.vat_bps / 100;
  const list = await stripeCall<{ data: StripeObject[] }>("tax_rates", { active: true, limit: 100 }, { account, method: "GET" });
  const existing = list.data.find((rate) =>
    rate.inclusive === false && Number(rate.percentage) === percentage && (rate.metadata as Record<string, string>)?.[VAT_MARKER] === "1");
  if (existing) return existing.id;
  const created = await stripeCall<StripeObject>("tax_rates", {
    display_name: quote.language === "de" ? "USt." : "VAT",
    percentage,
    inclusive: false,
    country: "DE",
    metadata: { [VAT_MARKER]: "1" },
  }, { account, idempotencyKey: `vat-${account}-${quote.vat_bps}` });
  return created.id;
}

const lineName = (item: QuoteItem) => item.label.slice(0, 250);

async function finalizedInvoice(account: string, invoiceId: string): Promise<StripeObject> {
  const invoice = await stripeCall<StripeObject>(`invoices/${invoiceId}`, {}, { account, method: "GET" });
  if (invoice.status !== "draft") return invoice;
  return stripeCall<StripeObject>(`invoices/${invoiceId}/finalize`, {}, { account, idempotencyKey: `finalize-${invoiceId}` });
}

export async function createStripeBilling(account: string, quote: BillingQuote, paymentTermDays: number): Promise<BillingResult> {
  const key = (part: string) => `quote-${quote.id}-${part}`;
  const { recipient } = quote;
  const customer = await stripeCall<StripeObject>("customers", {
    name: recipient.company_name,
    email: recipient.email,
    address: recipient.street || recipient.city
      ? { line1: recipient.street, postal_code: recipient.zip, city: recipient.city, country: "DE" }
      : undefined,
    preferred_locales: [quote.language === "th" ? "th" : quote.language === "en" ? "en" : "de"],
    metadata: { quote_number: quote.quote_number, contact_name: recipient.contact_name },
  }, { account, idempotencyKey: key("customer") });

  const taxRate = await taxRateFor(account, quote);
  const taxRates = taxRate ? [taxRate] : undefined;
  const daysUntilDue = Math.min(Math.max(paymentTermDays || 14, 1), 90);

  const oneTime = quote.items.filter((item) => item.kind === "one_time");
  const monthly = quote.items.filter((item) => item.kind === "monthly");

  for (const [index, item] of oneTime.entries()) {
    if (item.unit_cents * item.quantity <= 0) continue;
    await stripeCall("invoiceitems", {
      customer: customer.id,
      currency: "eur",
      amount: item.unit_cents * item.quantity,
      description: item.quantity > 1 ? `${lineName(item)} × ${item.quantity}` : lineName(item),
      tax_rates: taxRates,
    }, { account, idempotencyKey: key(`item-${index}`) });
  }

  const paidMonthly = monthly.filter((item) => item.unit_cents > 0);
  if (paidMonthly.length > 0) {
    const items = [];
    for (const [index, item] of paidMonthly.entries()) {
      const product = await stripeCall<StripeObject>("products", { name: lineName(item), metadata: { quote_number: quote.quote_number } },
        { account, idempotencyKey: key(`product-${index}`) });
      items.push({
        price_data: { currency: "eur", product: product.id, unit_amount: item.unit_cents, recurring: { interval: "month" } },
        quantity: item.quantity,
      });
    }
    const subscription = await stripeCall<StripeObject>("subscriptions", {
      customer: customer.id,
      items,
      collection_method: "send_invoice",
      days_until_due: daysUntilDue,
      default_tax_rates: taxRates,
      metadata: { quote_number: quote.quote_number },
    }, { account, idempotencyKey: key("subscription") });
    const invoice = await finalizedInvoice(account, String(subscription.latest_invoice));
    return {
      customer_id: customer.id,
      subscription_id: subscription.id,
      invoice_id: invoice.id,
      invoice_url: (invoice.hosted_invoice_url as string | null) ?? null,
    };
  }

  const draft = await stripeCall<StripeObject>("invoices", {
    customer: customer.id,
    collection_method: "send_invoice",
    days_until_due: daysUntilDue,
    pending_invoice_items_behavior: "include",
    default_tax_rates: taxRates,
    metadata: { quote_number: quote.quote_number },
  }, { account, idempotencyKey: key("invoice") });
  const invoice = await finalizedInvoice(account, draft.id);
  return { customer_id: customer.id, subscription_id: null, invoice_id: invoice.id, invoice_url: (invoice.hosted_invoice_url as string | null) ?? null };
}

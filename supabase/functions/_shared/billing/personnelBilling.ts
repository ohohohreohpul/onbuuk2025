// Personal (staff app) billing: one Stripe subscription per shop, kind = zenno_personnel.
// One graduated price: up to 3 people 10 € flat, every further person 5 €, all net + 19 % VAT.
// Quantity = active (not archived) people, at least 1.

import type Stripe from "npm:stripe@17.7.0";

export const PERSONNEL_KIND = "zenno_personnel";
const PRICE_LOOKUP_KEY = "zenno_personnel_monthly_v1";
const INCLUDED_PEOPLE = 3;
const BASE_CENTS = 1000;
const EXTRA_CENTS = 500;
const VAT_PERCENT = 19;
const VAT_KIND = "zenno_vat_de_19";

/** The Personal price, found by lookup key or created once. */
export async function personnelPriceId(stripe: Stripe): Promise<string> {
  const existing = await stripe.prices.list({ lookup_keys: [PRICE_LOOKUP_KEY], active: true, limit: 1 });
  if (existing.data[0]) return existing.data[0].id;
  const created = await stripe.prices.create({
    currency: "eur",
    recurring: { interval: "month" },
    billing_scheme: "tiered",
    tiers_mode: "graduated",
    tiers: [
      { up_to: INCLUDED_PEOPLE, flat_amount: BASE_CENTS, unit_amount: 0 },
      { up_to: "inf", unit_amount: EXTRA_CENTS },
    ],
    tax_behavior: "exclusive",
    lookup_key: PRICE_LOOKUP_KEY,
    product_data: { name: "Personal", metadata: { kind: PERSONNEL_KIND } },
  });
  return created.id;
}

/** German VAT added on top of the net price (found by metadata or created once). */
export async function vatRateId(stripe: Stripe): Promise<string> {
  for await (const rate of stripe.taxRates.list({ active: true, limit: 100 })) {
    if (rate.metadata?.kind === VAT_KIND) return rate.id;
  }
  const created = await stripe.taxRates.create({
    display_name: "MwSt.", percentage: VAT_PERCENT, inclusive: false, country: "DE", jurisdiction: "DE",
    metadata: { kind: VAT_KIND },
  });
  return created.id;
}

export const seatQuantity = (activePeople: number) => Math.max(1, activePeople);

/** The shop's Personal subscription that still runs, if any. */
export async function runningPersonnelSubscription(stripe: Stripe, customerId: string): Promise<Stripe.Subscription | null> {
  const list = await stripe.subscriptions.list({ customer: customerId, status: "all", limit: 20 });
  return list.data.find((sub) => sub.metadata?.kind === PERSONNEL_KIND && ["active", "trialing", "past_due"].includes(sub.status)) ?? null;
}

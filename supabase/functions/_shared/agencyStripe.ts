/**
 * Stripe calls on behalf of an agency's connected account (Stripe Connect, Standard).
 * The platform key comes from the project's secrets; agencies never paste keys.
 * Pattern copied from Stripe's Connect docs: platform key + Stripe-Account header,
 * one idempotency key per object so a retry never creates a second customer or invoice.
 */

export class StripeError extends Error {}

type Params = Record<string, unknown>;

/** Stripe's form encoding: a[b][0][c]=1. */
export function formEncode(params: Params, prefix = ""): URLSearchParams {
  const out = new URLSearchParams();
  const walk = (value: unknown, key: string) => {
    if (value === undefined || value === null) return;
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${key}[${index}]`));
      return;
    }
    if (typeof value === "object") {
      for (const [child, childValue] of Object.entries(value as Params)) walk(childValue, key ? `${key}[${child}]` : child);
      return;
    }
    out.append(key, String(value));
  };
  walk(params, prefix);
  return out;
}

export interface StripeCallOptions {
  account?: string;
  idempotencyKey?: string;
  method?: "GET" | "POST";
}

export async function stripeCall<T = Record<string, unknown>>(path: string, params: Params = {}, options: StripeCallOptions = {}): Promise<T> {
  const key = Deno.env.get("STRIPE_SECRET_KEY");
  if (!key) throw new StripeError("Stripe is not configured.");
  const method = options.method ?? "POST";
  const body = formEncode(params);
  const url = method === "GET" && [...body.keys()].length ? `https://api.stripe.com/v1/${path}?${body}` : `https://api.stripe.com/v1/${path}`;
  const headers: Record<string, string> = { Authorization: `Bearer ${key}` };
  if (method === "POST") headers["Content-Type"] = "application/x-www-form-urlencoded";
  if (options.account) headers["Stripe-Account"] = options.account;
  if (options.idempotencyKey) headers["Idempotency-Key"] = options.idempotencyKey;
  const response = await fetch(url, { method, headers, body: method === "POST" ? body : undefined });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = (data as { error?: { message?: string } }).error?.message ?? `Stripe ${response.status}`;
    throw new StripeError(message);
  }
  return data as T;
}

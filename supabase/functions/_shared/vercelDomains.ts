// Vercel domain helpers shared by custom-domain (shop domains) and agency-domain (agency app domains).
// Secrets: VERCEL_TOKEN, VERCEL_PROJECT_ID, VERCEL_TEAM_ID.

export class InputError extends Error {}

export const DOMAIN = /^(?=.{4,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
export const PLATFORM = /(^|\.)(zennohq\.(com|studio)|onbuuk\.com|vercel\.app|supabase\.co)$/;
const VERCEL_TIMEOUT_MS = 10_000;

export interface DnsRecord { type: string; name: string; value: string }

export function normalizeDomain(input: unknown): string {
  const domain = String(input ?? "").trim().toLowerCase().replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/\.$/, "");
  if (!DOMAIN.test(domain)) throw new InputError("Please enter a domain like booking.my-spa.de");
  if (PLATFORM.test(domain)) throw new InputError("This address belongs to the platform. Please use your own domain.");
  return domain;
}

export async function vercel(path: string, init: RequestInit = {}): Promise<{ status: number; body: Record<string, unknown> }> {
  const token = Deno.env.get("VERCEL_TOKEN");
  const team = Deno.env.get("VERCEL_TEAM_ID");
  if (!token || !Deno.env.get("VERCEL_PROJECT_ID") || !team) throw new Error("Vercel is not configured");
  const separator = path.includes("?") ? "&" : "?";
  const response = await fetch(`https://api.vercel.com${path}${separator}teamId=${encodeURIComponent(team)}`, {
    ...init,
    signal: AbortSignal.timeout(VERCEL_TIMEOUT_MS),
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  return { status: response.status, body: await response.json().catch(() => ({})) };
}

export const project = () => encodeURIComponent(Deno.env.get("VERCEL_PROJECT_ID") ?? "");

/** The records the owner sets at their domain provider. */
export function dnsRecords(domain: string, verification: unknown): DnsRecord[] {
  const isApex = domain.split(".").length === 2;
  const records: DnsRecord[] = isApex
    ? [{ type: "A", name: "@", value: "76.76.21.21" }]
    : [{ type: "CNAME", name: domain.split(".").slice(0, -2).join("."), value: "cname.vercel-dns.com" }];
  for (const item of Array.isArray(verification) ? verification : []) {
    const v = item as { type?: string; domain?: string; value?: string };
    if (v.type && v.domain && v.value) records.push({ type: v.type, name: v.domain, value: v.value });
  }
  return records;
}

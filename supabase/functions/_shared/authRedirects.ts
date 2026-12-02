/**
 * Supabase Auth only sends people back to addresses on its redirect allow-list
 * (password reset, magic link, email confirmation). A shop that logs in on its own
 * domain needs that domain on the list, otherwise the links fall back to the
 * platform address. This keeps one `https://<domain>/**` entry per verified domain.
 *
 * Needs the secret SUPABASE_MANAGEMENT_TOKEN (a Supabase access token with access
 * to this project). Without it the domain still works; only the email links point
 * at the platform address.
 */

const MANAGEMENT_API = "https://api.supabase.com/v1";
const TIMEOUT_MS = 10_000;

export const redirectEntry = (domain: string) => `https://${domain.toLowerCase()}/**`;

/** The new allow-list with `domain` added or removed; other entries are kept as they are. */
export function nextAllowList(current: string, domain: string, shouldInclude: boolean): string {
  const entry = redirectEntry(domain);
  const entries = current.split(",").map((item) => item.trim()).filter(Boolean);
  const others = entries.filter((item) => item !== entry);
  return (shouldInclude ? [...others, entry] : others).join(",");
}

function projectRef(): string | null {
  const host = new URL(Deno.env.get("SUPABASE_URL") ?? "http://invalid").hostname;
  return host.endsWith(".supabase.co") ? host.split(".")[0] : null;
}

/** Adds or removes a shop domain on the Auth redirect allow-list. Never throws. */
export async function setAuthRedirect(domain: string, shouldInclude: boolean): Promise<boolean> {
  const token = Deno.env.get("SUPABASE_MANAGEMENT_TOKEN");
  const ref = projectRef();
  if (!token || !ref) {
    console.warn("auth redirect list not updated: SUPABASE_MANAGEMENT_TOKEN or project ref missing");
    return false;
  }
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const url = `${MANAGEMENT_API}/projects/${ref}/config/auth`;
  try {
    const current = await fetch(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!current.ok) {
      console.error("auth config read failed:", current.status, await current.text());
      return false;
    }
    const config = await current.json() as { uri_allow_list?: string | null };
    const before = config.uri_allow_list ?? "";
    const after = nextAllowList(before, domain, shouldInclude);
    if (after === before) return true;
    const updated = await fetch(url, {
      method: "PATCH",
      headers,
      body: JSON.stringify({ uri_allow_list: after }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!updated.ok) {
      console.error("auth config update failed:", updated.status, await updated.text());
      return false;
    }
    return true;
  } catch (error) {
    console.error("auth redirect list update failed:", error);
    return false;
  }
}

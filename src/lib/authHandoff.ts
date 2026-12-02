/**
 * Login emails (password reset, magic link) on a shop's own address.
 *
 * Supabase Auth only returns people to addresses on its redirect list, and every
 * shop domain would have to be added there. Instead the email returns to the app
 * host, which is on the list, and this page passes the login on to the shop's
 * address at once:
 *
 *   https://book.zennohq.com/auth/continue?to=https://shop.example.de/reset-password#access_token=…
 *     -> https://shop.example.de/reset-password#access_token=…
 *
 * It must run before the Supabase client starts, or the client would take the
 * login for the app host itself. So it uses plain fetch and is loaded first.
 */
import { appUrl, classifyHost, isDevHost } from './tenantHost';

export const AUTH_HANDOFF_PATH = '/auth/continue';

/** Pages a login email may lead to. */
const RETURN_PATHS = new Set(['/reset-password', '/admin', '/login']);

/** Where a login email should send the user back to, for a page on this address. */
export function authReturnUrl(path: string): string {
  const own = `${window.location.origin}${path}`;
  if (classifyHost(window.location.hostname) !== 'shop') return own;
  return `${appUrl(AUTH_HANDOFF_PATH)}?to=${encodeURIComponent(own)}`;
}

export const isAuthHandoff = (): boolean => window.location.pathname === AUTH_HANDOFF_PATH;

/** The shop address to continue on, or null when `to` is not a page we send logins to. */
export function parseReturnTarget(to: string | null): URL | null {
  if (!to) return null;
  let target: URL;
  try {
    target = new URL(to);
  } catch {
    return null;
  }
  const isSecure = target.protocol === 'https:' || isDevHost(target.hostname);
  if (!isSecure || !RETURN_PATHS.has(target.pathname) || target.username || target.password) return null;
  if (classifyHost(target.hostname) !== 'shop') return null;
  return target;
}

/** True when the host is a live shop address (its verified domain or subdomain). */
async function isShopAddress(host: string): Promise<boolean> {
  if (isDevHost(host.split(':')[0])) return true;
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/resolve_tenant`, {
    method: 'POST',
    headers: {
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_host: host }),
  });
  if (!response.ok) throw new Error(`resolve_tenant failed: ${response.status}`);
  const rows = await response.json() as unknown[];
  return Array.isArray(rows) && rows.length > 0;
}

/**
 * Sends the login on to the shop's address. Anything that is not a live shop page
 * continues on this host instead, so a link can never hand a login to a stranger.
 */
export async function runAuthHandoff(): Promise<void> {
  const params = new URLSearchParams(window.location.search);
  const target = parseReturnTarget(params.get('to'));
  params.delete('to');
  const rest = params.toString();

  let isAllowed = false;
  if (target) {
    try {
      isAllowed = await isShopAddress(target.host);
    } catch (error) {
      console.error('Could not check the shop address for this login link:', error);
    }
  }

  const path = target && RETURN_PATHS.has(target.pathname) ? target.pathname : '/reset-password';
  const base = isAllowed && target ? `${target.origin}${target.pathname}` : path;
  window.location.replace(`${base}${rest ? `?${rest}` : ''}${window.location.hash}`);
}

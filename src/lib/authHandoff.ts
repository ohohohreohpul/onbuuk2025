/**
 * Login emails (password reset, magic link) on a shop's or an agency's own address.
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
import { classifyHost, isDevHost, platformAppUrl } from './tenantHost';
import { isNativeApp, nativeAgencyHost } from './native/platform';

export const AUTH_HANDOFF_PATH = '/auth/continue';

/** Pages a login email may lead to. */
const RETURN_PATHS = new Set(['/reset-password', '/admin', '/login']);

/** Where a login email should send the user back to, for a page on this address. */
export function authReturnUrl(path: string): string {
  // The iOS app has no web address of its own: the email opens the web app (or, with
  // universal links set up, the app itself), on the agency's address for an agency build.
  if (isNativeApp()) {
    const agencyHost = nativeAgencyHost();
    if (!agencyHost) return platformAppUrl(path);
    return `${platformAppUrl(AUTH_HANDOFF_PATH)}?to=${encodeURIComponent(`https://${agencyHost}${path}`)}`;
  }
  const own = `${window.location.origin}${path}`;
  if (classifyHost(window.location.hostname) !== 'shop') return own;
  return `${platformAppUrl(AUTH_HANDOFF_PATH)}?to=${encodeURIComponent(own)}`;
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

async function callRpc(name: string, host: string): Promise<unknown> {
  const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: 'POST',
    headers: {
      apikey: import.meta.env.VITE_SUPABASE_ANON_KEY,
      Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ p_host: host }),
  });
  if (!response.ok) throw new Error(`${name} failed: ${response.status}`);
  return response.json();
}

/** True when the host is a live shop address or an agency's own address (white label). */
async function isShopAddress(host: string): Promise<boolean> {
  if (isDevHost(host.split(':')[0])) return true;
  const shops = await callRpc('resolve_tenant', host);
  if (Array.isArray(shops) && shops.length > 0) return true;
  const agency = await callRpc('get_agency_for_host', host);
  return agency !== null && typeof agency === 'object';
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

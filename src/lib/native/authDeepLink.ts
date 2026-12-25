/**
 * Links that open the iOS app: the custom scheme (zenno://auth-callback#access_token=...)
 * after a sign-in in the system browser, and later universal links
 * (https://<app host>/reset-password#...) once Apple's site association is set up.
 */

export type DeepLink =
  | { kind: 'session'; accessToken: string; refreshToken: string }
  | { kind: 'code'; code: string }
  | { kind: 'path'; path: string };

const IN_APP_PATH = /^\/[a-z0-9\-/]*$/i;

function paramsOf(url: URL): URLSearchParams {
  const params = new URLSearchParams(url.search);
  new URLSearchParams(url.hash.replace(/^#/, '')).forEach((value, key) => params.set(key, value));
  return params;
}

/**
 * What an incoming link asks for, or null when it is not one we act on.
 * Only our own scheme and our own web hosts are accepted; anything else is ignored.
 */
export function parseDeepLink(raw: string, scheme: string, appHosts: readonly string[]): DeepLink | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }

  const isOwnScheme = url.protocol === `${scheme}:`;
  const isOwnHost = url.protocol === 'https:' && appHosts.includes(url.hostname.toLowerCase());
  if (!isOwnScheme && !isOwnHost) return null;

  const params = paramsOf(url);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  // Email links (reset, invite, magic link) still go to their own page, which reads the tokens itself.
  const isPasswordLink = ['recovery', 'invite', 'magiclink'].includes(params.get('type') ?? '');
  if (accessToken && refreshToken && !isPasswordLink) return { kind: 'session', accessToken, refreshToken };

  const code = params.get('code');
  if (code && isOwnScheme) return { kind: 'code', code };

  if (isOwnHost && IN_APP_PATH.test(url.pathname)) {
    return { kind: 'path', path: `${url.pathname}${url.search}${url.hash}` };
  }
  return null;
}

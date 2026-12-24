import { isNativeApp, NATIVE_URL_SCHEME, nativeAgencyHost } from './platform';
import { parseDeepLink, type DeepLink } from './authDeepLink';
import { APP_HOST } from '../tenantHost';
import { startPush } from './push';

/**
 * Starts the parts only the iOS app has: status bar, links that open the app,
 * and a class on <html> so CSS can tell the app from a browser. No-op in browsers.
 */

function appHosts(): string[] {
  return [APP_HOST, nativeAgencyHost()].filter((host): host is string => Boolean(host));
}

async function followDeepLink(link: DeepLink): Promise<void> {
  if (link.kind === 'path') {
    window.location.href = link.path;
    return;
  }
  const { supabase } = await import('../supabase');
  const { error } = link.kind === 'session'
    ? await supabase.auth.setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
    : await supabase.auth.exchangeCodeForSession(link.code);
  if (error) {
    console.error('Sign-in from the browser could not be finished:', error.message);
    window.location.href = `/login?error=${encodeURIComponent(error.message)}`;
    return;
  }
  const { Browser } = await import('@capacitor/browser');
  await Browser.close().catch(() => undefined);
  // The login page finds the session and opens the right admin (shop, staff or agency).
  window.location.href = '/login';
}

export async function startNativeShell(): Promise<void> {
  if (!isNativeApp()) return;
  document.documentElement.classList.add('native-app');

  const [{ App }, { StatusBar, Style }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/status-bar'),
  ]);

  StatusBar.setStyle({ style: Style.Light }).catch((error) => console.error('Status bar style failed:', error));
  startPush().catch((error) => console.error('Push setup failed:', error));

  await App.addListener('appUrlOpen', ({ url }) => {
    const link = parseDeepLink(url, NATIVE_URL_SCHEME, appHosts());
    if (!link) return;
    followDeepLink(link).catch((error) => console.error('Could not open link in the app:', error));
  });
}

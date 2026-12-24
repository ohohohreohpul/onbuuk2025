import { Capacitor } from '@capacitor/core';

/**
 * True inside the iOS app (Capacitor shell), false in any browser.
 * The web build is the same code: every native-only branch checks this.
 */
export const isNativeApp = (): boolean => Capacitor.isNativePlatform();

/**
 * An agency's own app build (white label) is pinned to that agency's address, e.g. app.rerd.io.
 * Set at build time with VITE_NATIVE_AGENCY_HOST; empty for the Zenno app.
 */
export function nativeAgencyHost(): string | null {
  if (!isNativeApp()) return null;
  const host = (import.meta.env.VITE_NATIVE_AGENCY_HOST as string | undefined)?.trim().toLowerCase();
  return host || null;
}

/** Custom URL scheme the app answers to (Info.plist CFBundleURLSchemes), e.g. zenno://auth-callback. */
export const NATIVE_URL_SCHEME = ((import.meta.env.VITE_NATIVE_URL_SCHEME as string | undefined) || 'zenno').trim();

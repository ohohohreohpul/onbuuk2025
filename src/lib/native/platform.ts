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

/** Custom URL scheme the app answers to (Info.plist CFBundleURLSchemes), e.g. rerd://auth-callback. */
export const NATIVE_URL_SCHEME = ((import.meta.env.VITE_NATIVE_URL_SCHEME as string | undefined) || 'zenno').trim();

/**
 * Plans, upgrades and AI-reply packs are digital purchases: inside the iOS app they would need
 * Apple's in-app purchase (App Store rule 3.1.1). The app sells none of them and shows no way to
 * buy them; shops manage their plan on the web (rule 3.1.3(b)). See docs/ios-app.md.
 */
export const canSellPlans = (): boolean => !isNativeApp();

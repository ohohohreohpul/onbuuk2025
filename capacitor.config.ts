import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The iOS app: the same React build as the web (dist/), shipped inside a native shell.
 * See docs/ios-app.md for what goes in the app and how an agency build differs.
 *
 * This is RERD's app (white label: it never shows Zenno). Another brand builds from the
 * same project by overriding these, plus VITE_NATIVE_AGENCY_HOST, in npm run ios:build.
 */
const config: CapacitorConfig = {
  appId: process.env.NATIVE_APP_ID || 'io.rerd.app',
  appName: process.env.NATIVE_APP_NAME || 'RERD',
  webDir: 'dist',
  ios: {
    // The page draws under the status bar and home indicator; CSS keeps content clear
    // with env(safe-area-inset-*).
    contentInset: 'never',
    backgroundColor: '#F6F3EE',
    scheme: 'capacitor',
    // Safari Web Inspector works on debug builds only.
    webContentsDebuggingEnabled: process.env.NODE_ENV !== 'production',
  },
  plugins: {
    StatusBar: { style: 'LIGHT', overlaysWebView: true },
  },
};

export default config;

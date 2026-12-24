import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The iOS app: the same React build as the web (dist/), shipped inside a native shell.
 * See docs/ios-app.md for what goes in the app and how an agency build differs.
 *
 * An agency build (white label) overrides these with environment variables, e.g.
 *   NATIVE_APP_ID=io.rerd.app NATIVE_APP_NAME="RERD" VITE_NATIVE_AGENCY_HOST=app.rerd.io
 */
const config: CapacitorConfig = {
  appId: process.env.NATIVE_APP_ID || 'com.zennohq.app',
  appName: process.env.NATIVE_APP_NAME || 'Zenno',
  webDir: 'dist',
  ios: {
    // The page draws under the status bar and home indicator; CSS keeps content clear
    // with env(safe-area-inset-*).
    contentInset: 'never',
    backgroundColor: '#FAFAF9',
    scheme: 'capacitor',
    // Safari Web Inspector works on debug builds only.
    webContentsDebuggingEnabled: process.env.NODE_ENV !== 'production',
  },
  plugins: {
    StatusBar: { style: 'LIGHT', overlaysWebView: true },
  },
};

export default config;

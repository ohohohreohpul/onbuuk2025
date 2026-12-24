import { SUITE_APPS, type AppKey } from './apps';
import { APP_LAUNCHER_TEXT } from '../../components/suite/appLauncherText';

/**
 * The one app list, published as /suite-apps.json at build time (see vite.config.ts).
 * Other suite apps on this address (E-Rechnung under /rechnung) read it for their
 * app menu, so a new app is added in SUITE_APPS only and shows up everywhere.
 */
export const SUITE_APPS_MANIFEST_PATH = 'suite-apps.json';
export const SUITE_APPS_MANIFEST_VERSION = 1;

/** lucide-react icon names; a Record so a new AppKey fails the type check until it gets one. */
const ICON_NAMES: Record<AppKey, string> = {
  booking: 'CalendarDays',
  invoices: 'FileText',
  legal: 'Scale',
  personnel: 'UsersRound',
  'client-portal': 'Building2',
};

export interface SuiteAppsManifest {
  version: number;
  apps: {
    key: AppKey;
    href: string;
    audience: 'shop' | 'agency';
    defaultEnabled: boolean;
    isCore: boolean;
    icon: string;
    label: Record<'de' | 'en' | 'th', string>;
    hint: Record<'de' | 'en' | 'th', string>;
  }[];
}

export function buildSuiteAppsManifest(): SuiteAppsManifest {
  const text = APP_LAUNCHER_TEXT;
  return {
    version: SUITE_APPS_MANIFEST_VERSION,
    apps: SUITE_APPS.map((app) => ({
      key: app.key,
      href: app.href,
      audience: app.audience,
      defaultEnabled: app.defaultEnabled,
      isCore: Boolean(app.isCore),
      icon: ICON_NAMES[app.key],
      label: { de: text.de[`app_${app.key}`], en: text.en[`app_${app.key}`], th: text.th[`app_${app.key}`] },
      hint: { de: text.de[`hint_${app.key}`], en: text.en[`hint_${app.key}`], th: text.th[`hint_${app.key}`] },
    })),
  };
}

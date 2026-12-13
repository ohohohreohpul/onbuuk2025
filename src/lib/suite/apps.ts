/**
 * The suite's apps. One entry per app; the launcher shows the ones a person may use.
 * Labels live in src/components/suite/appLauncherText.ts (neutral names, never "Zenno",
 * so white-label agencies show them under their own brand).
 */
export type AppKey = 'booking' | 'invoices' | 'client-portal';

export interface SuiteApp {
  key: AppKey;
  /** Where the app opens, on the current host (paths keep white-label domains working). */
  href: string;
  /** 'shop' = needs a shop open; 'agency' = only for members of an agency. */
  audience: 'shop' | 'agency';
  /** On unless the shop switched it off. */
  defaultEnabled: boolean;
  /** Core apps cannot be switched off. */
  isCore?: boolean;
}

export const SUITE_APPS: readonly SuiteApp[] = [
  { key: 'booking', href: '/admin', audience: 'shop', defaultEnabled: true, isCore: true },
  // E-Rechnung: its own app (erechnung-main), served on this same address under /rechnung so it
  // shares the login and white label (vercel.json proxies it).
  { key: 'invoices', href: '/rechnung', audience: 'shop', defaultEnabled: true },
  { key: 'client-portal', href: '/agency', audience: 'agency', defaultEnabled: true },
];

export interface AppContext {
  hasShop: boolean;
  isAgencyMember: boolean;
  /** The shop's stored switches: app key -> on/off. */
  switches: Readonly<Record<string, boolean>>;
}

function isSwitchedOn(app: SuiteApp, switches: AppContext['switches']): boolean {
  if (app.isCore) return true;
  return switches[app.key] ?? app.defaultEnabled;
}

export function visibleApps(context: AppContext): SuiteApp[] {
  return SUITE_APPS.filter((app) => {
    if (app.audience === 'agency') return context.isAgencyMember;
    return context.hasShop && isSwitchedOn(app, context.switches);
  });
}

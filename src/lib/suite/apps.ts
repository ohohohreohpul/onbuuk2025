/**
 * The suite's apps. One entry per app; the launcher shows the ones a person may use.
 * Labels live in src/components/suite/appLauncherText.ts (neutral names, never "Zenno",
 * so white-label agencies show them under their own brand).
 */
export type AppKey = 'booking' | 'invoices' | 'legal' | 'personnel' | 'client-portal';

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
  // Rechtstexte: Impressum, Datenschutz, AGB, Widerruf from templates; a view inside the admin.
  { key: 'legal', href: '/admin?view=legal', audience: 'shop', defaultEnabled: true },
  // Personal: employees, working-time records, start duties, documents; a view inside the admin.
  { key: 'personnel', href: '/admin?view=personnel', audience: 'shop', defaultEnabled: true },
  { key: 'client-portal', href: '/agency', audience: 'agency', defaultEnabled: true },
];

export interface AppContext {
  hasShop: boolean;
  isAgencyMember: boolean;
  /** The shop's stored switches: app key -> on/off. */
  switches: Readonly<Record<string, boolean>>;
}

type Switches = AppContext['switches'];

function isSwitchedOn(app: SuiteApp, switches: Switches): boolean {
  if (app.isCore) return true;
  return switches[app.key] ?? app.defaultEnabled;
}

/** Is this app on for the shop? Unknown keys count as off. */
export function isAppOn(key: AppKey, switches: Switches): boolean {
  const app = SUITE_APPS.find((candidate) => candidate.key === key);
  return app ? isSwitchedOn(app, switches) : false;
}

/** Switches to use when the stored ones could not be read: every optional app off. */
export function switchesWhenUnreadable(): Switches {
  return Object.fromEntries(SUITE_APPS.filter((app) => !app.isCore).map((app) => [app.key, false]));
}

/** The apps a shop manages on its Apps page (agency-only apps live with the agency). */
export function manageableShopApps(): SuiteApp[] {
  return SUITE_APPS.filter((app) => app.audience === 'shop');
}

export function visibleApps(context: AppContext): SuiteApp[] {
  return SUITE_APPS.filter((app) => {
    if (app.audience === 'agency') return context.isAgencyMember;
    return context.hasShop && isSwitchedOn(app, context.switches);
  });
}

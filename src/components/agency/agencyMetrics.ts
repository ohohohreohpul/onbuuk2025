import type { Agency, AgencyClient } from './agencyApi';

/** Partner pricing (2026-11-19): Agency 297 € incl. 10 shops, +29 € per extra shop; Unlimited 497 €. */
export const AGENCY_PLAN_CENTS = 29_700;
export const AGENCY_UNLIMITED_CENTS = 49_700;
export const EXTRA_CLIENT_CENTS = 2_900;

export type SetupStage = 'services' | 'team' | 'first_booking' | 'live';

/** How far a client shop got: the next thing it needs before it takes bookings. */
export function setupStage(client: Pick<AgencyClient, 'services_count' | 'specialists_count' | 'bookings_total'>): SetupStage {
  if (Number(client.services_count) === 0) return 'services';
  if (Number(client.specialists_count) === 0) return 'team';
  if (Number(client.bookings_total) === 0) return 'first_booking';
  return 'live';
}

export const isClientActive = (client: Pick<AgencyClient, 'subscription_status'>): boolean =>
  client.subscription_status === 'active';

export interface AgencySummary {
  activeClients: number;
  includedClients: number | null;
  extraClients: number;
  monthlyFeeCents: number;
  needsSetup: number;
  bookings30d: number;
}

/** What the agency pays Zenno this month and how its clients are doing. Paused clients aren't billed. */
export function agencySummary(agency: Pick<Agency, 'plan' | 'included_clients'>, clients: AgencyClient[]): AgencySummary {
  const active = clients.filter(isClientActive);
  const isUnlimited = agency.plan === 'agency_unlimited';
  const extraClients = isUnlimited ? 0 : Math.max(0, active.length - agency.included_clients);
  return {
    activeClients: active.length,
    includedClients: isUnlimited ? null : agency.included_clients,
    extraClients,
    monthlyFeeCents: isUnlimited ? AGENCY_UNLIMITED_CENTS : AGENCY_PLAN_CENTS + extraClients * EXTRA_CLIENT_CENTS,
    needsSetup: active.filter((client) => setupStage(client) !== 'live').length,
    bookings30d: clients.reduce((sum, client) => sum + Number(client.bookings_30d), 0),
  };
}

export const formatEuro = (cents: number, locale: string): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(cents / 100);

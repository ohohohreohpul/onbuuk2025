import { describe, expect, it } from 'vitest';
import { agencySummary, setupStage } from './agencyMetrics';
import type { AgencyClient } from './agencyApi';

const client = (overrides: Partial<AgencyClient> = {}): AgencyClient => ({
  id: crypto.randomUUID(),
  name: 'Lotus',
  permalink: 'lotus',
  plan_type: 'social',
  subscription_status: 'active',
  is_active: true,
  created_at: '2026-11-19T10:00:00Z',
  owner_email: null,
  owner_name: null,
  owner_has_login: false,
  services_count: 3,
  specialists_count: 2,
  bookings_total: 10,
  bookings_30d: 4,
  last_booking_at: null,
  ai_monthly_allowance: 1000,
  ai_used_this_month: 0,
  has_logo: false,
  has_hours: false,
  online_bookings: 0,
  profile: null,
  app_switches: {},
  ...overrides,
});

describe('setupStage', () => {
  it('asks for services first, then team, then the first booking', () => {
    expect(setupStage(client({ services_count: 0, specialists_count: 0, bookings_total: 0 }))).toBe('services');
    expect(setupStage(client({ specialists_count: 0, bookings_total: 0 }))).toBe('team');
    expect(setupStage(client({ bookings_total: 0 }))).toBe('first_booking');
    expect(setupStage(client())).toBe('live');
  });
});

describe('agencySummary', () => {
  it('charges the base fee while within the included shops', () => {
    const summary = agencySummary({ plan: 'agency', included_clients: 10 }, [client(), client()]);
    expect(summary.monthlyFeeCents).toBe(29_700);
    expect(summary.extraClients).toBe(0);
    expect(summary.activeClients).toBe(2);
  });

  it('adds 29 € per active shop above the included ten and skips paused shops', () => {
    const clients = [
      ...Array.from({ length: 12 }, () => client()),
      client({ subscription_status: 'canceled' }),
    ];
    const summary = agencySummary({ plan: 'agency', included_clients: 10 }, clients);
    expect(summary.activeClients).toBe(12);
    expect(summary.extraClients).toBe(2);
    expect(summary.monthlyFeeCents).toBe(29_700 + 2 * 2_900);
  });

  it('has a flat fee and no limit on Unlimited', () => {
    const summary = agencySummary({ plan: 'agency_unlimited', included_clients: 10 }, Array.from({ length: 40 }, () => client()));
    expect(summary.monthlyFeeCents).toBe(49_700);
    expect(summary.includedClients).toBeNull();
  });

  it('counts active shops that still need setup and sums recent bookings', () => {
    const summary = agencySummary({ plan: 'agency', included_clients: 10 }, [
      client({ services_count: 0, bookings_30d: 0 }),
      client({ bookings_30d: 5 }),
    ]);
    expect(summary.needsSetup).toBe(1);
    expect(summary.bookings30d).toBe(5);
  });
});

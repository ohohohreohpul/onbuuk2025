import { describe, it, expect } from 'vitest';
import { isAppOn, manageableShopApps, visibleApps, switchesWhenUnreadable } from '../apps';

const keys = (apps: { key: string }[]) => apps.map((app) => app.key);

describe('visibleApps', () => {
  it('shows the shop apps to a shop admin', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: {} }))).toEqual(['booking', 'invoices', 'legal', 'personnel']);
  });

  it('opens E-Rechnung on the same address, so login and white label carry over', () => {
    const invoices = visibleApps({ hasShop: true, isAgencyMember: false, switches: {} }).find((app) => app.key === 'invoices');
    expect(invoices?.href).toBe('/rechnung');
  });

  it('opens Rechtstexte as a view inside the admin', () => {
    const legal = visibleApps({ hasShop: true, isAgencyMember: false, switches: {} }).find((app) => app.key === 'legal');
    expect(legal?.href).toBe('/admin?view=legal');
  });

  it('hides Rechtstexte when the shop switched it off', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: { legal: false } }))).toEqual(['booking', 'invoices', 'personnel']);
  });

  it('does not offer E-Rechnung without a shop', () => {
    expect(keys(visibleApps({ hasShop: false, isAgencyMember: true, switches: { invoices: true } }))).not.toContain('invoices');
  });

  it('adds the client portal only for agency members', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: true, switches: {} }))).toEqual(['booking', 'invoices', 'legal', 'personnel', 'client-portal']);
  });

  it('shows only the client portal to an agency member without a shop', () => {
    expect(keys(visibleApps({ hasShop: false, isAgencyMember: true, switches: {} }))).toEqual(['client-portal']);
  });

  it('hides an app the shop switched off', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: { invoices: false } }))).toEqual(['booking', 'legal', 'personnel']);
  });

  it('never hides booking, the core app', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: { booking: false } }))).toContain('booking');
  });

  it('ignores switches for apps it does not know', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: { mystery: true } }))).toEqual(['booking', 'invoices', 'legal', 'personnel']);
  });
});

describe('isAppOn', () => {
  it('uses the default when the shop stored nothing', () => {
    expect(isAppOn('invoices', {})).toBe(true);
  });

  it('follows the stored switch', () => {
    expect(isAppOn('invoices', { invoices: false })).toBe(false);
  });

  it('keeps core apps on even if a switch says off', () => {
    expect(isAppOn('booking', { booking: false })).toBe(true);
  });
});

describe('manageableShopApps', () => {
  it('lists the shop apps, core first, without agency-only apps', () => {
    expect(keys(manageableShopApps())).toEqual(['booking', 'invoices', 'legal', 'personnel']);
  });
});

describe('switchesWhenUnreadable', () => {
  it('turns every optional app off but keeps the booking core', () => {
    const switches = switchesWhenUnreadable();
    expect(isAppOn('booking', switches)).toBe(true);
    expect(isAppOn('invoices', switches)).toBe(false);
    expect(isAppOn('legal', switches)).toBe(false);
    expect(isAppOn('personnel', switches)).toBe(false);
  });
});

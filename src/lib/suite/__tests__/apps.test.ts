import { describe, it, expect } from 'vitest';
import { visibleApps } from '../apps';

const keys = (apps: { key: string }[]) => apps.map((app) => app.key);

describe('visibleApps', () => {
  it('shows the shop apps to a shop admin', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: {} }))).toEqual(['booking', 'invoices']);
  });

  it('opens E-Rechnung on the same address, so login and white label carry over', () => {
    const invoices = visibleApps({ hasShop: true, isAgencyMember: false, switches: {} }).find((app) => app.key === 'invoices');
    expect(invoices?.href).toBe('/rechnung');
  });

  it('does not offer E-Rechnung without a shop', () => {
    expect(keys(visibleApps({ hasShop: false, isAgencyMember: true, switches: { invoices: true } }))).not.toContain('invoices');
  });

  it('adds the client portal only for agency members', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: true, switches: {} }))).toEqual(['booking', 'invoices', 'client-portal']);
  });

  it('shows only the client portal to an agency member without a shop', () => {
    expect(keys(visibleApps({ hasShop: false, isAgencyMember: true, switches: {} }))).toEqual(['client-portal']);
  });

  it('hides an app the shop switched off', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: { invoices: false } }))).toEqual(['booking']);
  });

  it('never hides booking, the core app', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: { booking: false } }))).toContain('booking');
  });

  it('ignores switches for apps it does not know', () => {
    expect(keys(visibleApps({ hasShop: true, isAgencyMember: false, switches: { mystery: true } }))).toEqual(['booking', 'invoices']);
  });
});

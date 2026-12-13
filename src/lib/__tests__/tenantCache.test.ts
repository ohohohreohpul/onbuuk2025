import { describe, expect, it } from 'vitest';
import { isUsableCachedTenant, parseCachedTenant, TENANT_CACHE_MAX_AGE_MS, type CachedTenant } from '../tenantCache';

const SHOP_ID = '11111111-1111-1111-1111-111111111111';
const OTHER_ID = '22222222-2222-2222-2222-222222222222';
const NOW = 1_000_000_000_000;

const brand = {
  agency_id: '33333333-3333-3333-3333-333333333333',
  name: 'RERD',
  logo_url: null,
  favicon_url: null,
  primary_color: '#111111',
  support_email: null,
  sender_name: 'RERD',
  terms_url: null,
  privacy_url: null,
};

const tenant = (overrides: Partial<CachedTenant> = {}): CachedTenant => ({
  businessId: SHOP_ID,
  businessName: 'SATUUU99',
  subdomain: 'satuuu99',
  customDomain: null,
  planType: 'starter',
  language: 'de',
  hostKind: 'agency',
  brand,
  ...overrides,
});

const ADMIN_ID = 'admin-1';
const raw = (value: CachedTenant, savedAt = NOW) => JSON.stringify({ savedAt, adminUserId: ADMIN_ID, tenant: value });

describe('parseCachedTenant', () => {
  it('reads a saved tenant', () => {
    expect(parseCachedTenant(raw(tenant()))?.tenant.businessId).toBe(SHOP_ID);
  });

  it('drops missing, broken or tampered entries', () => {
    expect(parseCachedTenant(null)).toBeNull();
    expect(parseCachedTenant('{not json')).toBeNull();
    expect(parseCachedTenant(raw(tenant({ planType: 'gold' as CachedTenant['planType'] })))).toBeNull();
    expect(parseCachedTenant(raw(tenant({ hostKind: 'evil' as CachedTenant['hostKind'] })))).toBeNull();
    expect(parseCachedTenant(raw(tenant({ brand: { name: 'x' } as unknown as CachedTenant['brand'] })))).toBeNull();
    expect(parseCachedTenant(JSON.stringify({ tenant: tenant() }))).toBeNull();
  });
});

describe('isUsableCachedTenant', () => {
  const options = { adminUserId: ADMIN_ID, requestedBusinessId: SHOP_ID, now: NOW };

  it('uses a branded shop that every request already targets', () => {
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant())), options)).toBe(true);
  });

  it('never shows another shop than the one requests go to', () => {
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant())), { ...options, requestedBusinessId: OTHER_ID })).toBe(false);
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant())), { ...options, requestedBusinessId: null })).toBe(false);
  });

  it('only serves the login that saved it (another person, or after logout)', () => {
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant())), { ...options, adminUserId: 'admin-2' })).toBe(false);
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant())), { ...options, adminUserId: null })).toBe(false);
  });

  it('never uses an unbranded shop outside Zenno\'s own app host (no Zenno flash)', () => {
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant({ brand: null, hostKind: 'shop' }))), options)).toBe(false);
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant({ brand: null, hostKind: 'agency' }))), options)).toBe(false);
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant({ brand: null, hostKind: 'app' }))), options)).toBe(true);
  });

  it('ignores old or future-dated entries', () => {
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant(), NOW - TENANT_CACHE_MAX_AGE_MS - 1)), options)).toBe(false);
    expect(isUsableCachedTenant(parseCachedTenant(raw(tenant(), NOW + 60_000)), options)).toBe(false);
  });
});

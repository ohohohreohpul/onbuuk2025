import type { TenantInfo } from './tenantContext';
import type { ShopBrand } from './shopBrand';

/**
 * Last resolved admin shop per address, so a returning owner sees the admin at once
 * while TenantProvider checks it again in the background.
 *
 * Only used when it cannot show the wrong shop or the wrong brand:
 * - it must have been saved for the same admin login on this device (logout clears it),
 * - the cached shop must be the shop every request already targets (x-zenno-business),
 * - on any address but Zenno's own app host it must carry a brand (white label:
 *   a cached "no agency" could flash Zenno for a shop that has since joined an agency).
 */
export type CachedTenant = Omit<TenantInfo, 'isLoading'>;

interface CacheEntry {
  savedAt: number;
  adminUserId: string;
  tenant: CachedTenant;
}

const KEY_PREFIX = 'zenno:tenant:';
export const TENANT_CACHE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const LANGUAGES = new Set(['en', 'de', 'th']);
const PLAN_TYPES = new Set(['starter', 'professional', 'enterprise']);
const HOST_KINDS = new Set(['app', 'legacy-app', 'shop', 'agency']);

const isString = (value: unknown): value is string => typeof value === 'string';
const isOptionalString = (value: unknown): boolean => value === null || isString(value);

function isBrand(value: unknown): value is ShopBrand {
  if (!value || typeof value !== 'object') return false;
  const brand = value as Record<string, unknown>;
  return isString(brand.agency_id) && isString(brand.name) && isString(brand.primary_color)
    && isOptionalString(brand.logo_url) && isOptionalString(brand.favicon_url);
}

/** Stored data is untrusted: anything that does not look exactly like a tenant is dropped. */
export function parseCachedTenant(raw: string | null): CacheEntry | null {
  if (!raw) return null;
  try {
    const entry = JSON.parse(raw) as { savedAt?: unknown; adminUserId?: unknown; tenant?: Record<string, unknown> };
    const tenant = entry?.tenant;
    if (typeof entry?.savedAt !== 'number' || !isString(entry.adminUserId) || !tenant || typeof tenant !== 'object') return null;
    const isValid = isString(tenant.businessId) && isOptionalString(tenant.businessName)
      && isOptionalString(tenant.subdomain) && isOptionalString(tenant.customDomain)
      && PLAN_TYPES.has(tenant.planType as string) && LANGUAGES.has(tenant.language as string)
      && HOST_KINDS.has(tenant.hostKind as string) && (tenant.brand === null || isBrand(tenant.brand));
    return isValid ? { savedAt: entry.savedAt, adminUserId: entry.adminUserId, tenant: tenant as unknown as CachedTenant } : null;
  } catch {
    return null;
  }
}

interface UsableOptions {
  adminUserId: string | null;
  requestedBusinessId: string | null;
  now: number;
}

export function isUsableCachedTenant(entry: CacheEntry | null, { adminUserId, requestedBusinessId, now }: UsableOptions): entry is CacheEntry {
  if (!entry || !requestedBusinessId || !adminUserId) return false;
  if (entry.adminUserId !== adminUserId) return false;
  if (now - entry.savedAt > TENANT_CACHE_MAX_AGE_MS || entry.savedAt > now) return false;
  if (entry.tenant.businessId !== requestedBusinessId) return false;
  return entry.tenant.brand !== null || entry.tenant.hostKind === 'app';
}

export function readCachedTenant(host: string, options: UsableOptions): CachedTenant | null {
  try {
    const entry = parseCachedTenant(localStorage.getItem(`${KEY_PREFIX}${host}`));
    return isUsableCachedTenant(entry, options) ? entry.tenant : null;
  } catch {
    return null;
  }
}

/** Saves a resolved shop for this login, or forgets the address when there is no shop or login. */
export function writeCachedTenant(host: string, tenant: CachedTenant | null, adminUserId: string | null, now: number): void {
  try {
    const key = `${KEY_PREFIX}${host}`;
    if (!tenant?.businessId || !adminUserId) {
      localStorage.removeItem(key);
      return;
    }
    const entry: CacheEntry = { savedAt: now, adminUserId, tenant };
    localStorage.setItem(key, JSON.stringify(entry));
  } catch (error) {
    // Private mode or full storage: the next visit simply loads without the cache.
    console.warn('Could not remember this shop for the next visit:', error);
  }
}

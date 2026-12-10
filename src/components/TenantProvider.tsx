import { useEffect, useState } from 'react';
import { TenantContext, TenantInfo } from '../lib/tenantContext';
import { supabase } from '../lib/supabase';
import { loadShopBrand } from '../lib/shopBrand';
import { loadAgencyForHost, type AgencyHost } from '../lib/agencyHost';
import {
  ARE_SHOP_SUBDOMAINS_LIVE,
  classifyHost,
  hostUrl,
  isAppOnlyPath,
  isDevHost,
  setAgencyAppOrigin,
  shopUrl,
  type HostKind,
} from '../lib/tenantHost';

/**
 * Resolves the current business from the hostname only.
 *
 * - Shop hosts (salon-a.zennohq.com, salon-a.de) ask the server via
 *   resolve_tenant(host). Nothing else can select a business on a shop host:
 *   no path segment, no localStorage.
 * - The app host serves admin/login/sign-up. Admin screens get their business
 *   from the signed-in account (get_admin_business_id), never from the URL.
 * - Old links on the app host (/salon-a/...) redirect to the shop's own host.
 */

/** Paths on the app host that are platform pages, not old shop links. */
const APP_HOST_SYSTEM_PATHS = new Set([
  'admin', 'staff', 'superadmin', 'login', 'register', 'signup', 'signup-success',
  'forgot-password', 'reset-password', 'cancel', 'account', 'accept-invite',
  'booking-success', 'gift-card-success', 'payment-cancelled', 'approve-booking',
]);

const ADMIN_PATH = /(^|\/)(admin|staff|superadmin)(\/|$)/;

interface BusinessRow {
  id: string;
  name: string;
  permalink: string;
  plan_type: TenantInfo['planType'];
  language?: string | null;
}

const toLanguage = (value: string | null | undefined): TenantInfo['language'] => (value === 'de' || value === 'th' ? value : 'en');

interface ResolvedTenantRow {
  business_id: string;
  business_name: string;
  permalink: string;
  plan_type: TenantInfo['planType'];
  match_type: 'custom_domain' | 'platform_subdomain';
  primary_host: string;
  is_primary_host: boolean;
  language?: string | null;
}

type Resolution =
  | { kind: 'tenant'; business: BusinessRow; customDomain: string | null }
  | { kind: 'none' }
  | { kind: 'redirecting' };

const EMPTY_TENANT = {
  businessId: null,
  businessName: null,
  subdomain: null,
  customDomain: null,
  planType: 'starter' as const,
  language: 'en' as const,
  brand: null,
};

const currentPathWithQuery = () =>
  `${window.location.pathname}${window.location.search}${window.location.hash}`;

async function resolveShopHost(): Promise<Resolution> {
  const { data, error } = await supabase.rpc('resolve_tenant', { p_host: window.location.host });
  if (error) {
    console.error('Could not resolve shop for this address:', error);
    throw new Error('We could not load this shop right now.');
  }

  const row = (data as ResolvedTenantRow[] | null)?.[0];
  if (!row) return { kind: 'none' };

  // One canonical address per shop (e.g. its custom domain). Skipped locally.
  if (!row.is_primary_host && !isDevHost(window.location.hostname)) {
    window.location.replace(hostUrl(row.primary_host, currentPathWithQuery()));
    return { kind: 'redirecting' };
  }

  // resolve_tenant returns the language; the extra query only covers an older database.
  let language = row.language;
  if (language === undefined) {
    const { data: languageRow } = await supabase.from('businesses').select('language').eq('id', row.business_id).maybeSingle();
    language = (languageRow as { language?: string } | null)?.language ?? null;
  }

  return {
    kind: 'tenant',
    business: {
      id: row.business_id,
      name: row.business_name,
      permalink: row.permalink,
      plan_type: row.plan_type,
      language,
    },
    customDomain: row.match_type === 'custom_domain' ? window.location.hostname : null,
  };
}

async function fetchBusiness(column: 'id' | 'permalink', value: string): Promise<BusinessRow | null> {
  const { data, error } = await supabase
    .from('businesses')
    .select('id, name, permalink, plan_type, language')
    .eq(column, value)
    .eq('is_active', true)
    .maybeSingle();

  if (error) {
    console.error('Could not load business:', error);
    throw new Error('We could not load this business right now.');
  }
  return data as BusinessRow | null;
}

async function resolveAdminBusiness(): Promise<Resolution> {
  const { data: sessionData } = await supabase.auth.getSession();
  if (!sessionData.session) return { kind: 'none' };

  const { data: businessId, error } = await supabase.rpc('get_admin_business_id');
  if (error) {
    console.error('Could not determine your business:', error);
    throw new Error('We could not determine your business.');
  }
  if (!businessId) return { kind: 'none' };

  const business = await fetchBusiness('id', businessId as string);
  return business ? { kind: 'tenant', business, customDomain: null } : { kind: 'none' };
}

async function resolveAppHost(isAgencyHost = false): Promise<Resolution> {
  const { pathname, search, hash } = window.location;

  if (ADMIN_PATH.test(pathname)) return resolveAdminBusiness();

  const [firstSegment, ...rest] = pathname.split('/').filter(Boolean);
  if (!firstSegment || APP_HOST_SYSTEM_PATHS.has(firstSegment) || isAppOnlyPath(pathname)) {
    return { kind: 'none' };
  }

  // An old shop link: /salon-a/... on the app host.
  const business = await fetchBusiness('permalink', firstSegment.toLowerCase());
  if (!business) return { kind: 'none' };

  // On an agency's own address the booking page stays there (white label).
  if (!isAgencyHost && (ARE_SHOP_SUBDOMAINS_LIVE || isDevHost(window.location.hostname))) {
    window.location.replace(shopUrl(business.permalink, `/${rest.join('/')}${search}${hash}`));
    return { kind: 'redirecting' };
  }

  // Transitional: serve the old link in place until shop subdomains are live.
  return { kind: 'tenant', business, customDomain: null };
}

interface HostResolution {
  hostKind: HostKind;
  result: Resolution;
  agency: AgencyHost | null;
}

/**
 * Shop hosts may also be an agency's own app address (white label). Shops win:
 * the database never lets a shop address and an agency address be the same.
 */
async function resolve(hostKind: HostKind): Promise<HostResolution> {
  if (hostKind !== 'shop') return { hostKind, result: await resolveAppHost(), agency: null };

  const [shop, agency] = await Promise.all([resolveShopHost(), loadAgencyForHost()]);
  if (shop.kind !== 'none' || !agency) return { hostKind, result: shop, agency: null };

  setAgencyAppOrigin(window.location.origin);
  return { hostKind: 'agency', result: await resolveAppHost(true), agency };
}

export function TenantProvider({ children }: { children: React.ReactNode }) {
  const [initialHostKind] = useState<HostKind>(() => classifyHost(window.location.hostname));
  const [tenantInfo, setTenantInfo] = useState<TenantInfo>({ ...EMPTY_TENANT, hostKind: initialHostKind, isLoading: true });

  useEffect(() => {
    let isCancelled = false;

    resolve(initialHostKind)
      .then(async ({ hostKind, result, agency }) => {
        if (isCancelled || result.kind === 'redirecting') return;
        if (result.kind === 'none') {
          setTenantInfo({ ...EMPTY_TENANT, hostKind, brand: agency, isLoading: false });
          return;
        }
        // Loaded before the first render of the shop so Zenno branding never flashes for agency clients.
        const shopBrand = await loadShopBrand(result.business.id);
        if (isCancelled) return;
        // An agency's address only serves that agency's own client shops.
        if (agency && shopBrand?.agency_id !== agency.agency_id) {
          setTenantInfo({ ...EMPTY_TENANT, hostKind, brand: agency, isLoading: false });
          return;
        }
        const brand = shopBrand ?? agency;
        setTenantInfo({
          businessId: result.business.id,
          businessName: result.business.name,
          subdomain: result.business.permalink,
          customDomain: result.customDomain,
          planType: result.business.plan_type,
          language: toLanguage(result.business.language),
          hostKind,
          brand,
          isLoading: false,
        });
      })
      .catch((error) => {
        console.error('Tenant resolution failed:', error);
        if (!isCancelled) setTenantInfo({ ...EMPTY_TENANT, hostKind: initialHostKind, isLoading: false });
      });

    return () => {
      isCancelled = true;
    };
  }, [initialHostKind]);

  return <TenantContext.Provider value={tenantInfo}>{children}</TenantContext.Provider>;
}

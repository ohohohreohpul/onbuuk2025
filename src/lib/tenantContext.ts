import { createContext, useContext } from 'react';
import type { HostKind } from './tenantHost';
import type { ShopBrand } from './shopBrand';

export interface TenantInfo {
  businessId: string | null;
  businessName: string | null;
  /** The business permalink, which is also its platform subdomain. */
  subdomain: string | null;
  customDomain: string | null;
  planType: 'starter' | 'professional' | 'enterprise';
  /** Language of the business's customer-facing pages. */
  language: 'en' | 'de' | 'th';
  hostKind: HostKind;
  /** White label: the agency brand of this shop, or null for a direct Zenno shop. */
  brand: ShopBrand | null;
  isLoading: boolean;
}

export const TenantContext = createContext<TenantInfo>({
  businessId: null,
  businessName: null,
  subdomain: null,
  customDomain: null,
  planType: 'starter',
  language: 'en',
  hostKind: 'app',
  brand: null,
  isLoading: true,
});

export const useTenant = () => useContext(TenantContext);

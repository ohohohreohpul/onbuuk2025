import { useEffect, useState } from 'react';
import { supabase } from './supabase';

/**
 * White label: the brand a shop shows to its team and guests.
 * null = a direct Zenno shop (show Zenno). Otherwise the shop's agency brand,
 * and Zenno's name, logo and links stay hidden.
 */
export interface ShopBrand {
  agency_id: string;
  name: string;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string;
  support_email: string | null;
  sender_name: string;
  terms_url: string | null;
  privacy_url: string | null;
}

const cache = new Map<string, Promise<ShopBrand | null>>();

/** One request per shop per page load; errors fall back to "no agency" but are logged. */
export function loadShopBrand(businessId: string): Promise<ShopBrand | null> {
  const cached = cache.get(businessId);
  if (cached) return cached;
  const request = (async () => {
    const { data, error } = await supabase.rpc('get_shop_brand', { p_business_id: businessId });
    if (error) {
      console.error('Could not load the shop brand:', error);
      cache.delete(businessId);
      return null;
    }
    return (data as ShopBrand | null) ?? null;
  })();
  cache.set(businessId, request);
  return request;
}

export interface ShopBrandState {
  brand: ShopBrand | null;
  /** True until the lookup finished: hide Zenno-only UI meanwhile so it never flashes for agency clients. */
  isLoading: boolean;
}

export function useShopBrand(businessId: string | null | undefined): ShopBrandState {
  const [state, setState] = useState<ShopBrandState>({ brand: null, isLoading: Boolean(businessId) });

  useEffect(() => {
    if (!businessId) {
      setState({ brand: null, isLoading: false });
      return;
    }
    let isCurrent = true;
    setState((current) => ({ ...current, isLoading: true }));
    loadShopBrand(businessId).then((brand) => {
      if (isCurrent) setState({ brand, isLoading: false });
    });
    return () => { isCurrent = false; };
  }, [businessId]);

  return state;
}

/** Initials for a brand without a logo, e.g. "Glow Partners" → "GP". */
export function brandInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return `${parts[0]?.[0] ?? ''}${parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? ''}`.toUpperCase();
}

/** A square SVG icon with the brand initials, for agencies without a favicon or logo. */
export function brandIconDataUrl(brand: Pick<ShopBrand, 'name' | 'primary_color'>): string {
  const initials = brandInitials(brand.name).replace(/[^A-Z0-9]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${brand.primary_color}"/><text x="32" y="41" font-family="Arial,sans-serif" font-size="26" font-weight="700" fill="#fff" text-anchor="middle">${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

/** Page defaults (title, favicon, share image) when a shop belongs to an agency: never Zenno's. */
export function brandPageDefaults(brand: ShopBrand, shopName: string | null) {
  return {
    title: shopName || brand.name,
    description: shopName ? `${shopName} · ${brand.name}` : brand.name,
    favicon: brand.favicon_url || brand.logo_url || brandIconDataUrl(brand),
    ogImage: brand.logo_url || '',
  };
}

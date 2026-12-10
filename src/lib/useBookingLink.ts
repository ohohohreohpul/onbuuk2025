import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { useTenant } from './tenantContext';
import { bookingLinkFor, type ShopPublicHosts } from './bookingLink';

/** The shop's public hosts (own domain, agency address); null while loading or for none. */
export function useShopPublicHosts(): ShopPublicHosts | null {
  const { businessId } = useTenant();
  const [hosts, setHosts] = useState<ShopPublicHosts | null>(null);

  useEffect(() => {
    if (!businessId) return;
    let isCurrent = true;
    supabase.rpc('get_shop_public_hosts', { p_business_id: businessId }).then(({ data, error }) => {
      if (error) {
        console.error('Could not load the shop booking address:', error.message);
        return;
      }
      if (isCurrent) setHosts((data as ShopPublicHosts | null) ?? null);
    });
    return () => { isCurrent = false; };
  }, [businessId]);

  return hosts;
}

/** The booking link guests get for this shop (see bookingLinkFor). */
export function useBookingLink(permalink: string | null | undefined): string {
  const hosts = useShopPublicHosts();
  return permalink ? bookingLinkFor(permalink, hosts) : '';
}

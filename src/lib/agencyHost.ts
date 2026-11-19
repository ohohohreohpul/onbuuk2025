import { supabase } from './supabase';
import type { ShopBrand } from './shopBrand';

/** An agency whose app (login, partner portal, client admin) is served at this address. */
export interface AgencyHost extends ShopBrand {
  slug: string;
}

let request: Promise<AgencyHost | null> | null = null;

/** Looks up the current address once per page load. Errors count as "not an agency" (the shop flow runs). */
export function loadAgencyForHost(host: string = window.location.host): Promise<AgencyHost | null> {
  if (!request) {
    request = (async () => {
      const { data, error } = await supabase.rpc('get_agency_for_host', { p_host: host });
      if (error) {
        console.error('Could not check whether this address belongs to an agency:', error);
        return null;
      }
      return (data as AgencyHost | null) ?? null;
    })();
  }
  return request;
}

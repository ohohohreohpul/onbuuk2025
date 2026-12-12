import { useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { visibleApps, type SuiteApp } from './apps';

/**
 * The apps the signed-in person may open. Loads the open shop's switches and the
 * agency membership once. Anything that fails to load counts as "not available",
 * so the launcher never offers an app that would not open.
 */
export function useSuiteApps(): SuiteApp[] {
  const [apps, setApps] = useState<SuiteApp[]>([]);

  useEffect(() => {
    let isCurrent = true;
    const load = async () => {
      const [shop, switches, agencies] = await Promise.all([
        supabase.rpc('get_admin_business_id'),
        supabase.rpc('get_my_app_switches'),
        supabase.rpc('get_my_agencies'),
      ]);
      if (shop.error) console.error('Could not check the open shop:', shop.error);
      if (switches.error) console.error('Could not load the app switches:', switches.error);
      if (agencies.error) console.error('Could not check agency membership:', agencies.error);
      if (!isCurrent) return;
      setApps(visibleApps({
        hasShop: Boolean(shop.data),
        isAgencyMember: Array.isArray(agencies.data) && agencies.data.length > 0,
        switches: (switches.data && typeof switches.data === 'object' ? switches.data : {}) as Record<string, boolean>,
      }));
    };
    load();
    return () => { isCurrent = false; };
  }, []);

  return apps;
}

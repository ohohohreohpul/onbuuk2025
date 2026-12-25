import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../supabase';
import { loadAdminBusinessId } from '../adminBusinessId';
import { cachedRequest } from '../requestCache';
import { switchesWhenUnreadable, visibleApps, type SuiteApp } from './apps';

/** Fired after a shop's app switches change, so the launcher and menus refresh. */
export const SUITE_APPS_CHANGED_EVENT = 'zenno:suite-apps-changed';

type Switches = Record<string, boolean>;

export interface AppSwitchState {
  /** The open shop's id; null when none is open or it could not be loaded. */
  businessId: string | null;
  switches: Switches;
  isLoaded: boolean;
}

const EMPTY: AppSwitchState = { businessId: null, switches: {}, isLoaded: false };

/** The open shop (shared lookup) and its stored app switches; reloads whenever they change. */
export function useAppSwitches(): AppSwitchState {
  const [state, setState] = useState<AppSwitchState>(EMPTY);

  const load = useCallback(async (isCurrent: () => boolean) => {
    const [shop, switches] = await Promise.all([
      loadAdminBusinessId(),
      supabase.rpc('get_my_app_switches'),
    ]);
    if (shop.error) console.error('Could not check the open shop:', shop.error);
    if (switches.error) console.error('Could not load the app switches:', switches.error);
    if (!isCurrent()) return;
    setState({
      businessId: typeof shop.data === 'string' ? shop.data : null,
      // Unreadable switches count as off: never show an app the shop may have switched off.
      switches: !switches.error && switches.data && typeof switches.data === 'object'
        ? (switches.data as Switches)
        : switchesWhenUnreadable(),
      isLoaded: true,
    });
  }, []);

  useEffect(() => {
    let isCurrent = true;
    const reload = () => { load(() => isCurrent); };
    reload();
    window.addEventListener(SUITE_APPS_CHANGED_EVENT, reload);
    return () => {
      isCurrent = false;
      window.removeEventListener(SUITE_APPS_CHANGED_EVENT, reload);
    };
  }, [load]);

  return state;
}

async function loadIsAgencyMember(): Promise<boolean> {
  const { data, error } = await supabase.rpc('get_my_agencies');
  if (error) {
    console.error('Could not check agency membership:', error);
    return false;
  }
  return Array.isArray(data) && data.length > 0;
}

/** Is the signed-in person a member of any agency? Asked once, shared by every launcher. */
function useIsAgencyMember(): boolean {
  const [isMember, setIsMember] = useState(false);
  useEffect(() => {
    let isCurrent = true;
    cachedRequest('agency-member', loadIsAgencyMember)
      .then((value) => { if (isCurrent) setIsMember(value); })
      .catch((error) => console.error('Could not check agency membership:', error));
    return () => { isCurrent = false; };
  }, []);
  return isMember;
}

/**
 * The apps the signed-in person may open. Anything that fails to load counts as
 * "not available", so the launcher never offers an app that would not open.
 */
export function useSuiteApps(): SuiteApp[] {
  const { businessId, switches, isLoaded } = useAppSwitches();
  const isAgencyMember = useIsAgencyMember();
  if (!isLoaded) return [];
  return visibleApps({ hasShop: Boolean(businessId), isAgencyMember, switches });
}

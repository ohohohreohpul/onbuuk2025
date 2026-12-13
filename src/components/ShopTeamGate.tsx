import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { loadAdminBusinessId } from '../lib/adminBusinessId';
import { useTenant } from '../lib/tenantContext';
import { appUrl } from '../lib/tenantHost';

/**
 * On a shop's own address, the admin is only for that shop's team. Anyone else
 * who is signed in (another shop's team, a brand-new account) continues on the
 * app host, where their own shop or the sign-up flow is handled. Signed-out
 * visitors stay: the admin sends them to this address's /login.
 */
export default function ShopTeamGate({ children }: { children: React.ReactNode }) {
  const { hostKind, businessId } = useTenant();
  const [isAllowed, setIsAllowed] = useState(hostKind !== 'shop');

  useEffect(() => {
    if (hostKind !== 'shop') return;
    let isCancelled = false;

    const leaveForAppHost = () => {
      const { pathname, search, hash } = window.location;
      window.location.replace(appUrl(`${pathname}${search}${hash}`));
    };

    (async () => {
      const { data: sessionData } = await supabase.auth.getSession();
      if (isCancelled) return;
      if (!sessionData.session) {
        setIsAllowed(true);
        return;
      }
      const { data: ownBusinessId, error } = await loadAdminBusinessId();
      if (isCancelled) return;
      if (error) {
        console.error('Could not check which shop this account belongs to:', error);
        leaveForAppHost();
        return;
      }
      if (ownBusinessId && ownBusinessId === businessId) {
        setIsAllowed(true);
        return;
      }
      leaveForAppHost();
    })();

    return () => {
      isCancelled = true;
    };
  }, [hostKind, businessId]);

  if (!isAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-stone-50">
        <div className="text-stone-600">Loading...</div>
      </div>
    );
  }
  return <>{children}</>;
}

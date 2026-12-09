import { useEffect, useState } from 'react';
import { loadShopPageProfile } from '../lib/shopPageData';
import { useTenant } from '../lib/tenantContext';
import { BRAND_LOGO, BRAND_SITE_URL } from '../lib/brand';
import { isPaidPlanType } from '../lib/plans';
import { brandInitials } from '../lib/shopBrand';

export function PoweredByZenno() {
  const tenant = useTenant();
  const [shouldShow, setShouldShow] = useState(true);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function checkVisibility() {
      if (!tenant.businessId) {
        setShouldShow(true);
        setIsLoading(false);
        return;
      }

      const business = await loadShopPageProfile(tenant.businessId).catch((error) => {
        console.error('Could not load the badge setting:', error);
        return null;
      });

      const isPro = isPaidPlanType(business?.plan_type);
      const isFree = business?.plan_type === 'free' || business?.plan_type === 'starter';

      if (isFree) {
        setShouldShow(true);
      } else if (isPro && business?.hide_powered_by_badge) {
        setShouldShow(false);
      } else {
        setShouldShow(true);
      }

      setIsLoading(false);
    }

    checkVisibility();
  }, [tenant.businessId]);

  if (isLoading || !shouldShow) {
    return null;
  }

  // Agency client (white label): show the agency, never Zenno.
  if (tenant.brand) {
    const { brand } = tenant;
    return (
      <div aria-label={`Powered by ${brand.name}`} className="fixed bottom-4 left-4 z-50">
        <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-lg">
          <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-stone-400">Powered by</span>
          {brand.logo_url ? (
            <img src={brand.logo_url} alt={brand.name} className="h-4 w-auto max-w-[96px] object-contain" />
          ) : (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-stone-700">
              <span aria-hidden="true" className="inline-flex h-4 w-4 items-center justify-center rounded text-[8px] font-bold text-white"
                style={{ backgroundColor: brand.primary_color }}>{brandInitials(brand.name)}</span>
              {brand.name}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <a
      href={BRAND_SITE_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Powered by Zenno"
      className="fixed bottom-4 left-4 z-50 group"
    >
      <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-3 py-2 shadow-lg transition-all duration-300 group-hover:-translate-y-0.5 group-hover:shadow-xl">
        <span className="text-[10px] font-medium uppercase tracking-[0.14em] text-stone-400">
          Powered by
        </span>
        <img src={BRAND_LOGO} alt="Zenno" className="h-4 w-auto" />
      </div>
    </a>
  );
}

import { BRAND_LOGO, BRAND_LOGO_LIGHT, BRAND_NAME } from '../../lib/brand';
import { brandInitials, type ShopBrand } from '../../lib/shopBrand';

interface BrandMarkProps {
  /** The shop's own logo, if it uploaded one. */
  shopLogoUrl: string | null;
  /** Agency brand for agency clients (white label), else null. */
  brand: ShopBrand | null;
  /** Dark sidebar uses the light Zenno logo. */
  tone: 'dark' | 'light';
  imgClassName: string;
  shopLogoAlt: string;
}

/** Logo in the admin chrome: the shop's own logo, else its agency's, else Zenno's. */
export default function BrandMark({ shopLogoUrl, brand, tone, imgClassName, shopLogoAlt }: BrandMarkProps) {
  if (shopLogoUrl) return <img src={shopLogoUrl} alt={shopLogoAlt} className={imgClassName} />;

  // Agency logos are made for light backgrounds: on light chrome show the full logo,
  // on the dark sidebar the agency's square icon with its name (below).
  if (brand?.logo_url && tone === 'light') return <img src={brand.logo_url} alt={brand.name} className={imgClassName} />;

  if (brand) {
    return (
      <span className={`flex items-center gap-2 font-semibold ${tone === 'dark' ? 'text-white' : 'text-[#1A1714]'}`}>
        {brand.favicon_url ? (
          <img src={brand.favicon_url} alt="" aria-hidden="true" className="h-8 w-8 rounded-lg object-cover" />
        ) : (
          <span aria-hidden="true" className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[11px] font-bold text-white"
            style={{ backgroundColor: brand.primary_color }}>
            {brandInitials(brand.name)}
          </span>
        )}
        <span className="truncate text-base tracking-tight">{brand.name}</span>
      </span>
    );
  }

  return <img src={tone === 'dark' ? BRAND_LOGO_LIGHT : BRAND_LOGO} alt={BRAND_NAME} className={imgClassName} />;
}

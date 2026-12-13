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

  if (brand?.logo_url) {
    const logo = <img src={brand.logo_url} alt={brand.name} className={imgClassName} />;
    // Agency logos are made for light backgrounds: on the dark sidebar they sit on a light plate.
    return tone === 'dark' ? <span className="inline-flex rounded-2xl bg-white/95 px-3 py-2 shadow-sm">{logo}</span> : logo;
  }

  if (brand) {
    return (
      <span className={`flex items-center gap-2 font-semibold ${tone === 'dark' ? 'text-white' : 'text-[#1A1714]'}`}>
        <span aria-hidden="true" className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[11px] font-bold text-white"
          style={{ backgroundColor: brand.primary_color }}>
          {brandInitials(brand.name)}
        </span>
        <span className="truncate text-sm">{brand.name}</span>
      </span>
    );
  }

  return <img src={tone === 'dark' ? BRAND_LOGO_LIGHT : BRAND_LOGO} alt={BRAND_NAME} className={imgClassName} />;
}

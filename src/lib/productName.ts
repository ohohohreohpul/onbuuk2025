import { BRAND_NAME } from './brand';

/** Replaces {product} in every text: the agency's name for agency clients (white label), else Zenno. */
export function withProductName<T extends Record<string, string>>(text: T, productName: string): T {
  return Object.fromEntries(
    Object.entries(text).map(([key, value]) => [key, value.split('{product}').join(productName)]),
  ) as T;
}

/** The product name a shop's team and guests see: its agency's name (white label), else Zenno. */
export const productNameFor = (brand: { name: string } | null | undefined): string => brand?.name ?? BRAND_NAME;

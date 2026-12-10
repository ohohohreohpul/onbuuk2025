import { useMemo } from 'react';
import { useAdminText } from './adminLanguage';
import type { Translations } from './bookingLanguage';
import { productNameFor, withProductName } from './productName';
import { useTenant } from './tenantContext';

/** Admin texts with {product} filled in, so agency clients never see Zenno's name. */
export function useBrandedText<T extends Record<string, string>>(translations: Translations<T>) {
  const text = useAdminText(translations);
  const { brand } = useTenant();
  const productName = productNameFor(brand);
  const t = useMemo(() => withProductName(text.t, productName), [text.t, productName]);
  return { ...text, t, productName, isWhiteLabel: Boolean(brand) };
}

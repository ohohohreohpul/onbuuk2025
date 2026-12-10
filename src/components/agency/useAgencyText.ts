import { useMemo } from 'react';
import { useAdminText } from '../../lib/adminLanguage';
import { BRAND_NAME } from '../../lib/brand';
import { useTenant } from '../../lib/tenantContext';
import { AGENCY_TEXT, withProductName } from './agencyText';

/** Agency portal texts in the admin language, never naming Zenno on an agency's own address. */
export function useAgencyText() {
  const text = useAdminText(AGENCY_TEXT);
  const { brand } = useTenant();
  const productName = brand?.name ?? BRAND_NAME;
  const t = useMemo(() => withProductName(text.t, productName), [text.t, productName]);
  return { ...text, t, isWhiteLabel: Boolean(brand) };
}

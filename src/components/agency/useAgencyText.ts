import { useBrandedText } from '../../lib/useBrandedText';
import { AGENCY_TEXT } from './agencyText';

/** Agency portal texts in the admin language, never naming Zenno on an agency's own address. */
export const useAgencyText = () => useBrandedText(AGENCY_TEXT);

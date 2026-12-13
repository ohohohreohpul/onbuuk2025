import { useBrandedText } from '../../../lib/useBrandedText';
import { BACKOFFICE_TEXT } from './backofficeText';

/** Back-office texts in the admin language, with the agency's product name filled in. */
export const useBackofficeText = () => useBrandedText(BACKOFFICE_TEXT);

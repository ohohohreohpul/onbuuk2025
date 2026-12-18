import { useBrandedText } from '../../../lib/useBrandedText';
import { SELLING_TEXT } from './sellingText';

/** Selling texts in the admin language, never naming the platform on an agency's own address. */
export const useSellingText = () => useBrandedText(SELLING_TEXT);

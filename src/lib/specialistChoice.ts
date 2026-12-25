import { parseFlag } from './shopFlags';
/**
 * Per-shop switch: may customers pick their therapist on the booking page?
 * Off = the shop assigns staff itself; every online booking is "anyone" and the
 * booking guard picks a free, on-shift therapist.
 * Stored in site_settings (business_id, key) like the other booking settings.
 */
export const SPECIALIST_CHOICE_KEY = 'allowSpecialistChoice';

export function isSpecialistChoiceAllowed(value: string | null | undefined): boolean {
  if (!value) return true;
  return parseFlag(value) ?? true;
}

export function serializeSpecialistChoice(isAllowed: boolean): string {
  return isAllowed ? 'true' : 'false';
}

/**
 * The step decision from a lookup result. A failed lookup hides the step: "anyone" always
 * works, while showing the choice to a shop that switched it off breaks the shop's rule.
 */
export function resolveSpecialistChoice(lookup: { value: string | null; failed: boolean }): boolean {
  if (lookup.failed) return false;
  return isSpecialistChoiceAllowed(lookup.value);
}

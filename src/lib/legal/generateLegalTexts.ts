import { relevantLegalKinds, validateLegalProfile, type LegalKind, type LegalProfile, type LegalProfileError } from './legalProfile';
import { agbTemplate } from './templates/agb';
import { datenschutzTemplate } from './templates/datenschutz';
import { impressumTemplate } from './templates/impressum';
import { widerrufTemplate } from './templates/widerruf';

const TEMPLATES: Readonly<Record<LegalKind, (profile: LegalProfile) => string>> = {
  impressum: impressumTemplate,
  datenschutz: datenschutzTemplate,
  agb: agbTemplate,
  widerruf: widerrufTemplate,
};

/** German title of each text (used on the public page and in footer links). */
export const LEGAL_TITLES: Readonly<Record<LegalKind, string>> = {
  impressum: 'Impressum',
  datenschutz: 'Datenschutzerklärung',
  agb: 'AGB',
  widerruf: 'Widerrufsbelehrung',
};

export type GenerateResult =
  | { ok: true; text: string }
  | { ok: false; errors: LegalProfileError[] };

/** One text from the template; refuses while required answers are missing or invalid. */
export function generateLegalText(kind: LegalKind, profile: LegalProfile): GenerateResult {
  const errors = validateLegalProfile(profile);
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, text: TEMPLATES[kind](profile) };
}

/** Every text this shop needs, keyed by kind (empty when the answers are incomplete). */
export function generateAllLegalTexts(profile: LegalProfile): Partial<Record<LegalKind, string>> {
  if (validateLegalProfile(profile).length > 0) return {};
  return Object.fromEntries(relevantLegalKinds(profile).map((kind) => [kind, TEMPLATES[kind](profile)]));
}

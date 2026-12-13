import { isLegalKind, type LegalKind } from './legalProfile';

/** Public address of a text, relative to the shop's booking page. */
export const legalPath = (kind: LegalKind): string => `/rechtliches/${kind}`;

/** Matches /rechtliches/<kind> at the end of a path (also /<permalink>/rechtliches/<kind>). */
const LEGAL_PATH_PATTERN = /\/rechtliches\/([a-z]+)\/?$/;

export function legalKindFromPath(pathname: string): LegalKind | null {
  const match = LEGAL_PATH_PATTERN.exec(pathname);
  return match && isLegalKind(match[1]) ? match[1] : null;
}

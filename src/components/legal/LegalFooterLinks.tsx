import { useEffect, useState } from 'react';
import { useTenant } from '../../lib/tenantContext';
import { loadPublishedKinds } from '../../lib/legal/legalApi';
import { LEGAL_KINDS, type LegalKind } from '../../lib/legal/legalProfile';
import { legalPath } from '../../lib/legal/legalPaths';
import { LEGAL_TITLES } from '../../lib/legal/generateLegalTexts';

/** Short German link labels for the booking page footer. */
const FOOTER_LABELS: Readonly<Record<LegalKind, string>> = { ...LEGAL_TITLES, datenschutz: 'Datenschutz' };

/**
 * Links to the shop's published legal texts, at the end of the booking page.
 * Relative to the current page, so they work on custom domains, agency addresses and /<permalink> links.
 */
export default function LegalFooterLinks() {
  const { businessId } = useTenant();
  const [kinds, setKinds] = useState<LegalKind[]>([]);

  useEffect(() => {
    if (!businessId) return;
    let isCurrent = true;
    loadPublishedKinds(businessId)
      .then((published) => { if (isCurrent) setKinds(published); })
      .catch(() => { if (isCurrent) setKinds([]); });
    return () => { isCurrent = false; };
  }, [businessId]);

  if (kinds.length === 0) return null;

  const base = window.location.pathname.replace(/\/rechtliches\/.*$/, '').replace(/\/+$/, '');
  const ordered = LEGAL_KINDS.filter((kind) => kinds.includes(kind));

  return (
    <nav aria-label="Rechtliches" className="mt-10 pb-16 sm:pb-4">
      <ul className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-stone-500">
        {ordered.map((kind) => (
          <li key={kind}>
            <a href={`${base}${legalPath(kind)}`} className="underline-offset-2 transition-colors hover:text-stone-800 hover:underline">
              {FOOTER_LABELS[kind]}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

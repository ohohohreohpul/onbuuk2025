import { ArrowLeft } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { fillText } from '../../lib/bookingLanguage';
import { getAgencySession } from '../../lib/agencySession';
import { AGENCY_TEXT } from './agencyText';

/** Floating pill while an agency member works inside a client shop: which shop, and the way back. */
export default function AgencyAssistBar() {
  const { t } = useAdminText(AGENCY_TEXT);
  const session = getAgencySession();
  if (!session) return null;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[60] flex justify-center px-3 lg:bottom-auto lg:top-2">
      <div className="pointer-events-auto flex max-w-full items-center gap-2 rounded-full bg-[#1A1714] py-1.5 pl-1.5 pr-4 text-sm text-white shadow-lg shadow-stone-900/20">
        <a href="/agency" className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold transition hover:bg-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white">
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          {t.backToClients}
        </a>
        <span className="truncate text-xs text-white/80">
          {fillText(t.assistBanner, { shop: session.businessName, agency: session.agencyName })}
        </span>
      </div>
    </div>
  );
}

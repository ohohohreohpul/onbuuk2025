import { ArrowLeft } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { getAgencySession } from '../../lib/agencySession';
import { APP_LAUNCHER_TEXT } from './appLauncherText';

const PORTAL_PATH = '/agency';

/**
 * Shown while an agency works inside a client shop: where you are (which client)
 * and the one way back up to the list of all clients.
 */
export default function PortalBackLink() {
  const { t } = useAdminText(APP_LAUNCHER_TEXT);
  const session = getAgencySession();
  if (!session) return null;

  return (
    <a
      href={PORTAL_PATH}
      className="group mb-2 flex items-center gap-2.5 rounded-xl px-2.5 py-2 text-white/70 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/40"
    >
      <ArrowLeft className="h-4 w-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" aria-hidden="true" strokeWidth={1.8} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[12px] font-medium">{t.backToPortal}</span>
        <span className="block truncate text-[11px] text-white/45">{t.clientLabel}: {session.businessName}</span>
      </span>
    </a>
  );
}

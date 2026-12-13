import { ArrowUpRight, Check, Copy } from 'lucide-react';
import { appUrl, shopUrl } from '../../../lib/tenantHost';
import { useTenant } from '../../../lib/tenantContext';
import { primaryButton, secondaryButton } from '../AgencyModal';
import { useAgencyText } from '../useAgencyText';
import type { AgencyClient } from '../agencyApi';
import { useCopyToClipboard } from './useCopyToClipboard';

interface ShopQuickActionsProps {
  client: AgencyClient;
  canOpen: boolean;
  onOpenShop: () => void;
}

/** Open the shop's admin and copy its booking link, on top of every tab. */
export default function ShopQuickActions({ client, canOpen, onOpenShop }: ShopQuickActionsProps) {
  const { t } = useAgencyText();
  const { hostKind } = useTenant();
  const { copy, isCopied } = useCopyToClipboard();
  // On the agency's own address the booking page lives there too (white label).
  const bookingLink = hostKind === 'agency' ? appUrl(`/${client.permalink}`) : shopUrl(client.permalink);

  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-stone-50 p-3 sm:flex-row sm:items-center">
      <a href={bookingLink} target="_blank" rel="noreferrer" title={t.bookingLink}
        className="min-w-0 flex-1 truncate px-1 text-sm text-stone-600 underline-offset-2 hover:underline">
        {bookingLink.replace(/^https?:\/\//, '')}
      </a>
      <div className="flex gap-2">
        <button type="button" onClick={() => copy(bookingLink)} className={`${secondaryButton} flex-1 px-4 sm:flex-none`} aria-live="polite">
          {isCopied ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {isCopied ? t.copied : t.copy}
        </button>
        <button type="button" onClick={onOpenShop} disabled={!canOpen} title={t.openShopHint} className={`${primaryButton} flex-1 px-4 sm:flex-none`}>
          {t.openShop}
          <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

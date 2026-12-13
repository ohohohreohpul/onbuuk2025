import { Scale } from 'lucide-react';
import { BRAND_SUPPORT_EMAIL } from '../../lib/brand';
import { useTenant } from '../../lib/tenantContext';
import { ADMIN_SURFACE, ADMIN_ICON_TILE } from '../admin/adminUi';

interface LegalReviewText {
  reviewTitle: string;
  reviewBody: string;
  reviewButton: string;
  reviewSubject: string;
  reviewMail: string;
}

/**
 * Offer, not a warning: the shop can order a lawyer's review of its texts from its
 * provider (the agency for white-label shops, else the default support address).
 */
export default function LegalReviewOffer({ text }: { text: LegalReviewText }) {
  const { brand, businessName } = useTenant();
  const to = brand ? brand.support_email : BRAND_SUPPORT_EMAIL;
  if (!to) return null;
  const shop = businessName ?? '';
  const href = `mailto:${to}?subject=${encodeURIComponent(`${text.reviewSubject} – ${shop}`)}&body=${encodeURIComponent(text.reviewMail.replace('{shop}', shop))}`;

  return (
    <section className={`${ADMIN_SURFACE} flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5`} aria-label={text.reviewTitle}>
      <span className={ADMIN_ICON_TILE}><Scale className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-[#1A1714]">{text.reviewTitle}</p>
        <p className="mt-0.5 text-sm text-stone-600">{text.reviewBody}</p>
      </div>
      <a href={href} className="inline-flex h-10 shrink-0 items-center justify-center rounded-full bg-[#1A1714] px-5 text-sm font-medium text-white transition hover:bg-black focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400">
        {text.reviewButton}
      </a>
    </section>
  );
}

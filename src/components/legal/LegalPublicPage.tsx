import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useTenant } from '../../lib/tenantContext';
import { useBookingText, type Translations } from '../../lib/bookingLanguage';
import { loadPublishedText, type PublishedLegalText } from '../../lib/legal/legalApi';
import { LEGAL_TITLES } from '../../lib/legal/generateLegalTexts';
import type { LegalKind } from '../../lib/legal/legalProfile';
import AppPreloader from '../ui/AppPreloader';
import LegalDocumentBody from './LegalDocumentBody';

const TEXT: Translations<{ back: string; missing: string; error: string; updated: string }> = {
  de: { back: 'Zur Buchung', missing: 'Dieser Text ist nicht verfügbar.', error: 'Der Text konnte nicht geladen werden. Bitte versuchen Sie es später erneut.', updated: 'Stand' },
  en: { back: 'Back to booking', missing: 'This text is not available.', error: 'The text could not be loaded. Please try again later.', updated: 'Last updated' },
  th: { back: 'กลับไปหน้าจอง', missing: 'ไม่มีข้อความนี้', error: 'โหลดข้อความไม่ได้ กรุณาลองใหม่ภายหลัง', updated: 'อัปเดตล่าสุด' },
};

type PageState = { status: 'loading' } | { status: 'missing' } | { status: 'error' } | { status: 'ready'; text: PublishedLegalText };

/** Public page of one published legal text, e.g. https://salon.de/rechtliches/impressum (no app branding). */
export default function LegalPublicPage({ kind }: { kind: LegalKind }) {
  const { businessId, businessName, isLoading } = useTenant();
  const { t, locale } = useBookingText(TEXT);
  const [state, setState] = useState<PageState>({ status: 'loading' });

  useEffect(() => {
    document.title = businessName ? `${LEGAL_TITLES[kind]} – ${businessName}` : LEGAL_TITLES[kind];
  }, [kind, businessName]);

  useEffect(() => {
    if (isLoading) return;
    if (!businessId) {
      setState({ status: 'missing' });
      return;
    }
    let isCurrent = true;
    loadPublishedText(businessId, kind)
      .then((text) => { if (isCurrent) setState(text ? { status: 'ready', text } : { status: 'missing' }); })
      .catch(() => { if (isCurrent) setState({ status: 'error' }); });
    return () => { isCurrent = false; };
  }, [businessId, isLoading, kind]);

  if (state.status === 'loading') return <AppPreloader label={LEGAL_TITLES[kind]} />;

  const bookingPath = window.location.pathname.replace(/\/rechtliches\/.*$/, '') || '/';

  return (
    <main className="min-h-screen bg-[#F7F5F2] px-4 py-10 sm:py-16">
      <article className="mx-auto max-w-3xl rounded-3xl border border-white/70 bg-white/80 p-6 shadow-[0_2px_18px_rgba(26,23,20,0.055)] backdrop-blur-xl sm:p-10">
        {businessId && (
          <a href={bookingPath} className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 transition-colors hover:text-[#1A1714]">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />{t.back}
          </a>
        )}
        {state.status === 'ready' ? (
          <>
            <LegalDocumentBody text={state.text.body} />
            {state.text.publishedAt && (
              <p className="mt-8 text-xs text-stone-400">
                {t.updated}: {new Date(state.text.publishedAt).toLocaleDateString(locale, { dateStyle: 'long' })}
              </p>
            )}
          </>
        ) : (
          <p role="alert" className="text-sm text-stone-600">{state.status === 'error' ? t.error : t.missing}</p>
        )}
      </article>
    </main>
  );
}

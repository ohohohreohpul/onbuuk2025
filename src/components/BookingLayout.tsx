import { ReactNode, useEffect, useState } from 'react';
import { useTenant } from '../lib/tenantContext';
import { supabase } from '../lib/supabase';
import { loadBookingCustomization } from '../hooks/useBookingCustomization';
import DefaultLayout from './layouts/DefaultLayout';
import VerticalLayout from './layouts/VerticalLayout';
import MinimalLayout from './layouts/MinimalLayout';
import SplitPanelLayout from './layouts/SplitPanelLayout';
import GlassLayout from './layouts/GlassLayout';
import { useBookingText, type Translations } from '../lib/bookingLanguage';
import LegalFooterLinks from './legal/LegalFooterLinks';

const TEXT: Translations<{ loading: string }> = {
  en: { loading: 'Loading...' },
  de: { loading: 'Wird geladen …' },
  th: { loading: 'กำลังโหลด…' },
};

const PREVIEW_LAYOUTS = new Set(['default', 'vertical', 'minimal', 'split-panel', 'glass']);

interface BookingLayoutProps {
  children: ReactNode;
  imageUrl?: string;
  imageMobile?: string;
  imageTablet?: string;
  imageDesktop?: string;
  imageAlt?: string;
  bookingSummary?: {
    service?: string;
    serviceType?: string;
    duration?: string;
    specialist?: string;
    date?: string;
    time?: string;
    total?: string;
  };
}

export default function BookingLayout({ children, imageUrl, imageMobile, imageTablet, imageDesktop, imageAlt, bookingSummary }: BookingLayoutProps) {
  const { businessId } = useTenant();
  const { t } = useBookingText(TEXT);
  const [layoutType, setLayoutType] = useState<string>('default');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchLayout() {
      if (!businessId) {
        setLoading(false);
        return;
      }

      try {
        const data = await loadBookingCustomization(businessId);
        if (data?.styling?.layout) setLayoutType(data.styling.layout);
      } catch (error) {
        console.error('Could not load the booking layout:', error);
      }
      setLoading(false);
    }

    fetchLayout();

    const subscription = supabase
      .channel(`booking_layout_${businessId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'booking_form_customization',
          filter: `business_id=eq.${businessId}`,
        },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            const newData = payload.new as { styling?: { layout?: string } };
            if (newData.styling?.layout) {
              setLayoutType(newData.styling.layout);
            }
          }
        }
      )
      .subscribe();

    return () => {
      subscription.unsubscribe();
    };
  }, [businessId]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 via-white to-slate-100 relative">
        <div className="absolute inset-0 gradient-mesh opacity-30 pointer-events-none" />
        <div className="text-center relative z-10">
          <div className="w-10 h-10 border-3 border-[#1A1714]/20 border-t-[#1A1714] rounded-full animate-auto mb-4"></div>
          <p className="text-muted-foreground">{t.loading}</p>
        </div>
      </div>
    );
  }

  // Every layout ends its content with the shop's published legal texts (Impressum, Datenschutz, AGB).
  const layoutProps = {
    children: (
      <>
        {children}
        <LegalFooterLinks />
      </>
    ),
    imageUrl,
    imageMobile,
    imageTablet,
    imageDesktop,
    imageAlt,
  };

  // `?preview_layout=glass` lets an owner (or us) preview another layout without
  // saving it. It only affects the current visitor.
  const previewLayout = new URLSearchParams(window.location.search).get('preview_layout');
  const effectiveLayout = previewLayout && PREVIEW_LAYOUTS.has(previewLayout) ? previewLayout : layoutType;

  switch (effectiveLayout) {
    case 'glass':
      return <GlassLayout {...layoutProps} />;
    case 'vertical':
      return <VerticalLayout {...layoutProps} />;
    case 'minimal':
      return <MinimalLayout {...layoutProps} />;
    case 'split-panel':
      return <SplitPanelLayout {...layoutProps} bookingSummary={bookingSummary} />;
    case 'default':
    default:
      return <DefaultLayout {...layoutProps} />;
  }
}

import { useState, useEffect } from 'react';
import { User, Calendar, Gift, AlertCircle, X, ArrowRight, Sparkles } from 'lucide-react';
import { welcomeIcon } from '../lib/welcomeIcons';
import { welcomeNotices } from '../lib/welcomeNotices';
import { useCustomerAuth } from '../hooks/useCustomerAuth';
import { useBookingCustomization } from '../hooks/useBookingCustomization';
import { CustomerAuth } from './customer/CustomerAuth';
import { useTenant } from '../lib/tenantContext';
import { loadShopPageProfile, loadWelcomeCards } from '../lib/shopPageData';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Card, CardContent } from '@/components/ui/card';
import DOMPurify from 'isomorphic-dompurify';
import { useTheme } from '../lib/themeContext';
import { useBookingText, type Translations, customOr } from '../lib/bookingLanguage';

const TEXT: Translations<{
  loading: string;
  title: string;
  subtitle: string;
  buttonText: string;
  myAccount: string;
  signIn: string;
  paymentCancelledTitle: string;
  paymentCancelledBody: string;
  unavailableTitle: string;
  unavailableBody: string;
  loadFailedTitle: string;
  reload: string;
  bookAppointment: string;
  purchaseGiftCard: string;
}> = {
  en: {
    loading: 'Loading...',
    title: "Welcome! Let's get you booked",
    subtitle: 'Choose your preferred service and time',
    buttonText: 'Get Started',
    myAccount: 'My Account',
    signIn: 'Sign In',
    paymentCancelledTitle: 'Payment Cancelled',
    paymentCancelledBody: "Your payment was cancelled. No charges were made. You can try booking again whenever you're ready.",
    unavailableTitle: 'Online booking is temporarily unavailable',
    unavailableBody: 'Please contact us directly to make a booking or purchase a gift card.',
    loadFailedTitle: 'This page could not be loaded completely.',
    reload: 'Reload page',
    bookAppointment: 'Book an Appointment',
    purchaseGiftCard: 'Purchase a Gift Card',
  },
  de: {
    loading: 'Wird geladen …',
    title: 'Willkommen! Jetzt Termin buchen',
    subtitle: 'Behandlung und Wunschtermin auswählen',
    buttonText: 'Los geht’s',
    myAccount: 'Mein Konto',
    signIn: 'Anmelden',
    paymentCancelledTitle: 'Zahlung abgebrochen',
    paymentCancelledBody: 'Die Zahlung wurde abgebrochen, es wurde nichts abgebucht. Eine neue Buchung ist jederzeit möglich.',
    unavailableTitle: 'Online-Buchung derzeit nicht verfügbar',
    unavailableBody: 'Bitte kontaktieren Sie uns direkt, um einen Termin zu buchen oder einen Gutschein zu kaufen.',
    loadFailedTitle: 'Die Seite konnte nicht vollständig geladen werden.',
    reload: 'Seite neu laden',
    bookAppointment: 'Termin buchen',
    purchaseGiftCard: 'Gutschein kaufen',
  },
  th: {
    loading: 'กำลังโหลด…',
    title: 'ยินดีต้อนรับ! จองคิวได้เลย',
    subtitle: 'เลือกบริการและเวลาที่ต้องการ',
    buttonText: 'เริ่มจอง',
    myAccount: 'บัญชีของฉัน',
    signIn: 'เข้าสู่ระบบ',
    paymentCancelledTitle: 'ยกเลิกการชำระเงินแล้ว',
    paymentCancelledBody: 'การชำระเงินถูกยกเลิกและไม่มีการเรียกเก็บเงิน คุณสามารถจองใหม่ได้ทุกเมื่อ',
    unavailableTitle: 'ระบบจองออนไลน์ปิดให้บริการชั่วคราว',
    unavailableBody: 'กรุณาติดต่อเราโดยตรงเพื่อจองคิวหรือซื้อบัตรของขวัญ',
    loadFailedTitle: 'โหลดหน้านี้ได้ไม่ครบ',
    reload: 'โหลดหน้าใหม่',
    bookAppointment: 'จองคิว',
    purchaseGiftCard: 'ซื้อบัตรของขวัญ',
  },
};

interface WelcomeStepProps {
  onBookAppointment: () => void;
  onPurchaseGiftCard: () => void;
}

interface WelcomeCard {
  id: string;
  card_order: number;
  icon_type: 'lucide' | 'custom';
  icon_name: string | null;
  icon_url: string | null;
  title: string;
  description: string;
  is_enabled: boolean;
}

export default function WelcomeStep({ onBookAppointment, onPurchaseGiftCard }: WelcomeStepProps) {
  const { customer } = useCustomerAuth();
  const { businessId } = useTenant();
  const { customization, loading: customizationLoading } = useBookingCustomization();
  const { colors } = useTheme();
  const { t } = useBookingText(TEXT);
  const [showAuth, setShowAuth] = useState(false);
  // Off until the shop's settings are read: never show a button the shop switched off.
  const [enableBookings, setEnableBookings] = useState(false);
  const [enableGiftCards, setEnableGiftCards] = useState(false);
  const [profileFailed, setProfileFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [showCancelledMessage, setShowCancelledMessage] = useState(false);
  const [showFeatures, setShowFeatures] = useState(true);
  const [useCustomHTML, setUseCustomHTML] = useState(false);
  const [customHTML, setCustomHTML] = useState('');
  const [featureCards, setFeatureCards] = useState<WelcomeCard[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Use theme colors with fallbacks
  const primaryColor = colors.primary || '#1A1714';
  const primaryHoverColor = colors.primaryHover || '#2E2926';
  const secondaryColor = colors.secondary || '#A09990';

  useEffect(() => {
    const fetchFeatureFlags = async () => {
      if (!businessId) {
        setLoading(false);
        return;
      }

      const [profile, cards] = await Promise.all([
        loadShopPageProfile(businessId).catch((error) => {
          console.error('Could not load the welcome settings:', error);
          return null;
        }),
        loadWelcomeCards<WelcomeCard>(businessId).catch((error) => {
          console.error('Could not load the welcome cards:', error);
          return null;
        }),
      ]);
      const businessData = { data: profile };
      const cardsData = { data: cards };

      setProfileFailed(!businessData.data);
      if (businessData.data) {
        setEnableBookings(businessData.data.enable_bookings ?? true);
        setEnableGiftCards(businessData.data.enable_gift_cards ?? true);
        setShowFeatures(businessData.data.show_welcome_features ?? true);
        setUseCustomHTML(businessData.data.use_custom_welcome_html ?? false);
        setCustomHTML(businessData.data.welcome_custom_html ?? '');
      }

      if (cardsData.data) {
        setFeatureCards(cardsData.data);
      }

      setLoading(false);
      setTimeout(() => setIsLoaded(true), 100);
    };

    fetchFeatureFlags();

    const params = new URLSearchParams(window.location.search);
    if (params.get('payment') === 'cancelled') {
      setShowCancelledMessage(true);
      window.history.replaceState({}, document.title, window.location.pathname);
      setTimeout(() => setShowCancelledMessage(false), 8000);
    }
  }, [businessId]);

  const handleAccountClick = () => {
    if (customer) {
      window.location.href = '/account';
    } else {
      setShowAuth(true);
    }
  };

  const renderIcon = (card: WelcomeCard) => {
    if (card.icon_type === 'custom' && card.icon_url) {
      return <img src={card.icon_url} alt="icon" className="w-5 h-5" />;
    }
    const IconComponent = welcomeIcon(card.icon_type === 'lucide' ? card.icon_name : null);
    return <IconComponent className="w-5 h-5" style={{ color: primaryColor }} />;
  };

  if (loading || customizationLoading) {
    return (
      <div className="flex items-center justify-center py-16">
        <div className="text-center">
          <div 
            className="w-10 h-10 border-3 rounded-full animate-spin mx-auto mb-4"
            style={{ 
              borderColor: `${primaryColor}20`,
              borderTopColor: primaryColor 
            }}
          />
          <p className="text-muted-foreground">{t.loading}</p>
        </div>
      </div>
    );
  }

  const welcomeContent = {
    title: customOr(customization?.welcome_step?.title, t.title, TEXT.en.title),
    subtitle: customOr(customization?.welcome_step?.subtitle, t.subtitle, TEXT.en.subtitle),
    buttonText: customOr(customization?.welcome_step?.buttonText, t.buttonText, TEXT.en.buttonText),
  };

  // Shop notices under the welcome text: dated extras (e.g. holiday hours) first, then the
  // standing one (e.g. how certain vouchers are redeemed).
  const notices = welcomeNotices(customization?.welcome_step);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className={`flex flex-col sm:flex-row items-start justify-between gap-4 transform transition-all duration-500 ${isLoaded ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
        <div className="space-y-3 flex-1">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ color: colors.textPrimary }}>
              {welcomeContent.title}
            </h1>
          </div>
          <p className="text-lg leading-relaxed max-w-lg" style={{ color: colors.textSecondary }}>
            {welcomeContent.subtitle}
          </p>
          {notices.map((notice, index) => (
            <aside
              key={`${notice.title}-${index}`}
              role="note"
              className="max-w-lg rounded-2xl border px-4 py-3.5"
              style={{ borderColor: `${colors.primary || '#1A1714'}33`, backgroundColor: `${colors.primary || '#1A1714'}0D` }}
            >
              <div className="flex gap-3">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" style={{ color: colors.primary }} aria-hidden="true" />
                <div className="space-y-1.5">
                  {notice.title && (
                    <p className="text-sm font-semibold" style={{ color: colors.textPrimary }}>{notice.title}</p>
                  )}
                  <p className="whitespace-pre-line text-sm leading-relaxed" style={{ color: colors.textSecondary }}>{notice.text}</p>
                </div>
              </div>
            </aside>
          ))}
        </div>
        {customization?.welcome_step?.showAccountButton !== false && (
        <Button
          variant="outline"
          onClick={handleAccountClick}
          className="self-start sm:self-auto transition-all duration-200"
          style={{
            '--hover-bg': `${primaryColor}10`,
            '--hover-border': primaryColor,
            '--hover-text': primaryColor,
          } as React.CSSProperties}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = `${primaryColor}10`;
            e.currentTarget.style.borderColor = primaryColor;
            e.currentTarget.style.color = primaryColor;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '';
            e.currentTarget.style.borderColor = '';
            e.currentTarget.style.color = '';
          }}
        >
          <User className="w-4 h-4 mr-2" />
          {customer ? t.myAccount : t.signIn}
        </Button>
        )}
      </div>

      {showAuth && <CustomerAuth onClose={() => setShowAuth(false)} />}

      {showCancelledMessage && (
        <Alert className="relative bg-yellow-50/80 backdrop-blur-sm border-yellow-200 animate-fade-in">
          <AlertCircle className="h-4 w-4 text-yellow-600" />
          <AlertTitle className="text-yellow-800">{t.paymentCancelledTitle}</AlertTitle>
          <AlertDescription className="text-yellow-700">
            {t.paymentCancelledBody}
          </AlertDescription>
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-2 top-2 h-6 w-6 hover:bg-yellow-100"
            onClick={() => setShowCancelledMessage(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </Alert>
      )}

      {showFeatures && (
        <>
          {useCustomHTML && customHTML ? (
            <div
              className="welcome-custom-html"
              dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(customHTML) }}
            />
          ) : (
            <div className={`grid gap-4 transform transition-all duration-500 delay-100 ${isLoaded ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
              {featureCards.map((card, index) => (
                <Card 
                  key={card.id} 
                  glass
                  className="group hover-lift border-transparent"
                  style={{ 
                    animationDelay: `${index * 100}ms`,
                    '--hover-border': `${primaryColor}20`,
                  } as React.CSSProperties}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = `${primaryColor}30`;
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'transparent';
                  }}
                >
                  <CardContent className="p-5">
                    <div className="flex items-start gap-4">
                      <div 
                        className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 group-hover:scale-110 transition-transform duration-300"
                        style={{ 
                          background: `linear-gradient(135deg, ${primaryColor}15, ${secondaryColor}15)` 
                        }}
                      >
                        {renderIcon(card)}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-semibold mb-1" style={{ color: colors.textPrimary }}>{card.title}</h3>
                        <p className="text-sm leading-relaxed" style={{ color: colors.textSecondary }}>
                          {card.description}
                        </p>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </>
      )}

      {/* Action Buttons */}
      <div className={`pt-4 space-y-4 transform transition-all duration-500 delay-200 ${isLoaded ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
        {profileFailed && (
          <Alert className="bg-amber-50/80 backdrop-blur-sm border-amber-200">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <AlertTitle className="text-amber-800">{t.loadFailedTitle}</AlertTitle>
            <AlertDescription className="text-amber-700">
              <button type="button" onClick={() => window.location.reload()} className="underline underline-offset-4">{t.reload}</button>
            </AlertDescription>
          </Alert>
        )}

        {!profileFailed && !enableBookings && !enableGiftCards && (
          <Alert className="bg-amber-50/80 backdrop-blur-sm border-amber-200">
            <AlertCircle className="h-4 w-4 text-amber-600" />
            <AlertTitle className="text-amber-800">{t.unavailableTitle}</AlertTitle>
            <AlertDescription className="text-amber-700">
              {t.unavailableBody}
            </AlertDescription>
          </Alert>
        )}

        {enableBookings && customization?.welcome_step?.showBookingButton !== false && (
          <Button
            onClick={onBookAppointment}
            className="w-full h-14 text-base transition-all duration-300 group text-white"
            size="lg"
            style={{
              backgroundColor: primaryColor,
              boxShadow: `0 10px 25px -5px ${primaryColor}40`,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = primaryHoverColor;
              e.currentTarget.style.boxShadow = `0 20px 35px -5px ${primaryColor}50`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = primaryColor;
              e.currentTarget.style.boxShadow = `0 10px 25px -5px ${primaryColor}40`;
            }}
          >
            <Calendar className="w-5 h-5 mr-2" />
            {customOr(customization?.welcome_step?.bookingButtonText, t.bookAppointment, TEXT.en.bookAppointment)}
            <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
          </Button>
        )}

        {enableGiftCards && customization?.welcome_step?.showGiftCardButton !== false && (
          <Button
            onClick={onPurchaseGiftCard}
            variant="outline"
            className="w-full h-14 text-base border-2 transition-all duration-300 group"
            size="lg"
            style={{
              borderColor: primaryColor,
              color: primaryColor,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = primaryColor;
              e.currentTarget.style.color = 'white';
              e.currentTarget.style.boxShadow = `0 10px 25px -5px ${primaryColor}40`;
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = 'transparent';
              e.currentTarget.style.color = primaryColor;
              e.currentTarget.style.boxShadow = 'none';
            }}
          >
            <Gift className="w-5 h-5 mr-2" />
            {customOr(customization?.welcome_step?.giftCardButtonText, t.purchaseGiftCard, TEXT.en.purchaseGiftCard)}
            <Sparkles className="w-4 h-4 ml-2 group-hover:rotate-12 transition-transform" />
          </Button>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { SETTINGS_TAB_EVENT } from '../../lib/settingsNavigation';
import { Building, CreditCard, Crown, Globe, Store, Layout, Sparkles, Mail, Palette, Gift, User, Code, FileUp, Receipt, LayoutGrid } from 'lucide-react';
import AppsSettings from '../suite/AppsSettings';
import { isAppOn } from '../../lib/suite/apps';
import { useAppSwitches } from '../../lib/suite/useSuiteApps';
import StoreProfile from './settings/StoreProfile';
import GeneralSettings from './settings/GeneralSettings';
import BookingFormAppearance from './settings/BookingFormAppearance';
import WelcomeFeaturesSettings from './settings/WelcomeFeaturesSettings';
import ColorCustomization from './settings/ColorCustomization';
import PaymentSettings from './settings/PaymentSettings';
import SubscriptionManagement from './settings/SubscriptionManagement';
import AgencyManagedPlan from './settings/AgencyManagedPlan';
import { useTenant } from '../../lib/tenantContext';
import CustomDomainSettings from './settings/CustomDomainSettings';
import CustomerEmails from './settings/CustomerEmails';
import { GiftCardCustomization } from './settings/GiftCardCustomization';
import AccountSettings from './settings/AccountSettings';
import WidgetEmbed from './settings/WidgetEmbed';
import DataImport from './settings/dataImport/DataImport';
import InvoiceSettings from './settings/InvoiceSettings';
import { adminAuth } from '../../lib/adminAuth';
import { useAdminText } from '../../lib/adminLanguage';
import type { Translations } from '../../lib/bookingLanguage';
import { canSellPlans } from '../../lib/native/platform';
import {
  ADMIN_SEGMENT_ACTIVE,
  ADMIN_SEGMENT_INACTIVE,
  ADMIN_SEGMENTED_CONTROL,
  ADMIN_SURFACE,
} from './adminUi';

const TEXT: Translations<{
  title: string; subtitle: string; account: string; profile: string; general: string; appearance: string;
  colors: string; welcomeFeatures: string; giftCards: string; widget: string; subscription: string; domain: string;
  payment: string; emails: string; invoices: string; import: string; apps: string;
}> = {
  en: {
    title: 'Settings', subtitle: 'Manage your business settings and preferences',
    account: 'Account', profile: 'Store Profile', general: 'General', appearance: 'Booking Form', colors: 'Colors',
    welcomeFeatures: 'Welcome Features', giftCards: 'Gift Cards', widget: 'Widget & Embed', subscription: 'Plan', domain: 'Domain',
    payment: 'Payment', emails: 'Emails', invoices: 'Invoices', import: 'Import', apps: 'Apps',
  },
  de: {
    title: 'Einstellungen', subtitle: 'Einstellungen und Präferenzen Ihres Unternehmens verwalten',
    account: 'Konto', profile: 'Shop-Profil', general: 'Allgemein', appearance: 'Buchungsformular', colors: 'Farben',
    welcomeFeatures: 'Willkommensfunktionen', giftCards: 'Gutscheine', widget: 'Widget & Einbettung', subscription: 'Tarif', domain: 'Domain',
    payment: 'Zahlung', emails: 'E-Mails', invoices: 'Rechnungen', import: 'Import', apps: 'Apps',
  },
  th: {
    title: 'การตั้งค่า', subtitle: 'จัดการการตั้งค่าและค่ากำหนดของธุรกิจ',
    account: 'บัญชี', profile: 'ข้อมูลร้าน', general: 'ทั่วไป', appearance: 'แบบฟอร์มการจอง', colors: 'สี',
    welcomeFeatures: 'ฟีเจอร์ต้อนรับ', giftCards: 'บัตรของขวัญ', widget: 'วิดเจ็ตและการฝัง', subscription: 'แพ็กเกจ', domain: 'โดเมน',
    payment: 'การชำระเงิน', emails: 'อีเมล', invoices: 'ใบแจ้งหนี้', import: 'นำเข้าข้อมูล', apps: 'แอป',
  },
};

type SettingsTab = 'profile' | 'general' | 'appearance' | 'welcome-features' | 'colors' | 'payment' | 'subscription' | 'emails' | 'gift-cards' | 'account' | 'widget' | 'import' | 'invoices' | 'domain' | 'apps';

const VALID_TABS: SettingsTab[] = [
  'account', 'profile', 'general', 'appearance', 'welcome-features', 'colors',
  'payment', 'subscription', 'emails', 'gift-cards', 'widget', 'import', 'invoices', 'domain', 'apps',
];

function resolveTab(requested: string | null, isOwner: boolean): SettingsTab {
  const tab = requested as SettingsTab | null;
  if (!tab || !VALID_TABS.includes(tab)) return 'account';
  if (tab === 'payment' && !isOwner) return 'account';
  return tab === 'subscription' && !canSellPlans() ? 'account' : tab;
}

export default function SettingsView() {
  const { t } = useAdminText(TEXT);
  const { brand } = useTenant();
  const currentUser = adminAuth.getCurrentUser();
  const isOwner = currentUser?.role === 'owner';
  const [activeTab, setActiveTab] = useState<SettingsTab>(() =>
    resolveTab(new URLSearchParams(window.location.search).get('tab'), isOwner));

  useEffect(() => {
    const onRequest = (event: Event) => setActiveTab(resolveTab((event as CustomEvent<string>).detail, isOwner));
    window.addEventListener(SETTINGS_TAB_EVENT, onRequest);
    return () => window.removeEventListener(SETTINGS_TAB_EVENT, onRequest);
  }, [isOwner]);

  const { switches } = useAppSwitches();
  const isInvoicesOn = isAppOn('invoices', switches);

  const tabs = [
    { id: 'account' as SettingsTab, name: t.account, icon: User },
    { id: 'profile' as SettingsTab, name: t.profile, icon: Store },
    { id: 'general' as SettingsTab, name: t.general, icon: Building },
    { id: 'appearance' as SettingsTab, name: t.appearance, icon: Layout },
    { id: 'colors' as SettingsTab, name: t.colors, icon: Palette },
    { id: 'welcome-features' as SettingsTab, name: t.welcomeFeatures, icon: Sparkles },
    { id: 'gift-cards' as SettingsTab, name: t.giftCards, icon: Gift },
    { id: 'widget' as SettingsTab, name: t.widget, icon: Code },
    ...(canSellPlans() ? [{ id: 'subscription' as SettingsTab, name: t.subscription, icon: Crown }] : []),
    { id: 'domain' as SettingsTab, name: t.domain, icon: Globe },
    ...(isOwner ? [{ id: 'payment' as SettingsTab, name: t.payment, icon: CreditCard }] : []),
    { id: 'emails' as SettingsTab, name: t.emails, icon: Mail },
    ...(isInvoicesOn ? [{ id: 'invoices' as SettingsTab, name: t.invoices, icon: Receipt }] : []),
    { id: 'import' as SettingsTab, name: t.import, icon: FileUp },
    { id: 'apps' as SettingsTab, name: t.apps, icon: LayoutGrid },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-[#1A1714] mb-2">{t.title}</h1>
        <p className="text-stone-600">{t.subtitle}</p>
      </div>

      <div className="overflow-x-auto pb-1">
        <div className={`${ADMIN_SEGMENTED_CONTROL} min-w-max`}>
          {tabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center space-x-2 rounded-lg px-3.5 py-2.5 text-sm transition-colors whitespace-nowrap ${
                  activeTab === tab.id
                    ? ADMIN_SEGMENT_ACTIVE
                    : ADMIN_SEGMENT_INACTIVE
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="font-medium text-sm">{tab.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className={`${ADMIN_SURFACE} p-6 sm:p-7`}>
        {activeTab === 'account' && <AccountSettings />}
        {activeTab === 'profile' && <StoreProfile />}
        {activeTab === 'general' && <GeneralSettings />}
        {activeTab === 'appearance' && <BookingFormAppearance />}
        {activeTab === 'colors' && <ColorCustomization />}
        {activeTab === 'welcome-features' && <WelcomeFeaturesSettings />}
        {activeTab === 'gift-cards' && <GiftCardCustomization />}
        {activeTab === 'widget' && <WidgetEmbed />}
        {activeTab === 'subscription' && (brand ? <AgencyManagedPlan brand={brand} /> : <SubscriptionManagement />)}
        {activeTab === 'domain' && <CustomDomainSettings />}
        {activeTab === 'payment' && <PaymentSettings />}
        {activeTab === 'emails' && <CustomerEmails />}
        {activeTab === 'invoices' && isInvoicesOn && <InvoiceSettings />}
        {activeTab === 'apps' && <AppsSettings />}
        {activeTab === 'import' && <DataImport />}
      </div>
    </div>
  );
}

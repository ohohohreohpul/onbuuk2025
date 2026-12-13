import type { Translations } from '../../lib/bookingLanguage';
import type { AppKey } from '../../lib/suite/apps';

type LauncherText = Record<'open' | 'title' | `app_${AppKey}` | `hint_${AppKey}`, string>;

/** Neutral app names: white-label agencies show them under their own brand. */
export const APP_LAUNCHER_TEXT: Translations<LauncherText> = {
  de: {
    open: 'Apps öffnen',
    title: 'Apps',
    app_booking: 'Buchungen & Gutscheine',
    hint_booking: 'Kalender, Kunden, Verkauf',
    app_invoices: 'E-Rechnung',
    hint_invoices: 'Rechnungen nach ZUGFeRD',
    app_legal: 'Rechtstexte',
    hint_legal: 'Impressum, Datenschutz, AGB',
    'app_client-portal': 'Kundenportal',
    'hint_client-portal': 'Ihre Kunden-Shops',
  },
  en: {
    open: 'Open apps',
    title: 'Apps',
    app_booking: 'Bookings & vouchers',
    hint_booking: 'Calendar, customers, sales',
    app_invoices: 'E-invoicing',
    hint_invoices: 'ZUGFeRD invoices',
    app_legal: 'Legal texts',
    hint_legal: 'Imprint, privacy, terms',
    'app_client-portal': 'Client portal',
    'hint_client-portal': 'Your client shops',
  },
  th: {
    open: 'เปิดแอป',
    title: 'แอป',
    app_booking: 'การจองและบัตรกำนัล',
    hint_booking: 'ปฏิทิน ลูกค้า การขาย',
    app_invoices: 'ใบแจ้งหนี้อิเล็กทรอนิกส์',
    hint_invoices: 'ใบแจ้งหนี้ ZUGFeRD',
    app_legal: 'ข้อความทางกฎหมาย',
    hint_legal: 'Impressum นโยบายความเป็นส่วนตัว ข้อกำหนด',
    'app_client-portal': 'พอร์ทัลลูกค้า',
    'hint_client-portal': 'ร้านค้าของลูกค้าคุณ',
  },
};

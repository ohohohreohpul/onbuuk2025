import type { Translations } from '../../lib/bookingLanguage';
import type { AppKey } from '../../lib/suite/apps';

type LauncherText = Record<'open' | 'title' | 'portal' | 'backToPortal' | 'clientLabel' | `app_${AppKey}` | `hint_${AppKey}`, string>;

/** Neutral app names: white-label agencies show them under their own brand. */
export const APP_LAUNCHER_TEXT: Translations<LauncherText> = {
  de: {
    open: 'Apps öffnen',
    title: 'Apps',
    portal: 'Partner-Portal',
    backToPortal: 'Zurück zum Partner-Portal',
    clientLabel: 'Kunde',
    app_booking: 'Buchungen & Gutscheine',
    hint_booking: 'Kalender, Kunden, Verkauf',
    app_invoices: 'E-Rechnung',
    hint_invoices: 'Rechnungen nach ZUGFeRD',
    app_legal: 'Rechtstexte',
    hint_legal: 'Impressum, Datenschutz, AGB',
    app_personnel: 'Personal',
    hint_personnel: 'Arbeitszeiten, Unterlagen',
    'app_client-portal': 'Kundenportal',
    'hint_client-portal': 'Ihre Kunden-Shops',
  },
  en: {
    open: 'Open apps',
    title: 'Apps',
    portal: 'Partner portal',
    backToPortal: 'Back to partner portal',
    clientLabel: 'Client',
    app_booking: 'Bookings & vouchers',
    hint_booking: 'Calendar, customers, sales',
    app_invoices: 'E-invoicing',
    hint_invoices: 'ZUGFeRD invoices',
    app_legal: 'Legal texts',
    hint_legal: 'Imprint, privacy, terms',
    app_personnel: 'Staff',
    hint_personnel: 'Working hours, records',
    'app_client-portal': 'Client portal',
    'hint_client-portal': 'Your client shops',
  },
  th: {
    open: 'เปิดแอป',
    title: 'แอป',
    portal: 'พอร์ทัลพาร์ทเนอร์',
    backToPortal: 'กลับไปพอร์ทัลพาร์ทเนอร์',
    clientLabel: 'ลูกค้า',
    app_booking: 'การจองและบัตรกำนัล',
    hint_booking: 'ปฏิทิน ลูกค้า การขาย',
    app_invoices: 'ใบแจ้งหนี้อิเล็กทรอนิกส์',
    hint_invoices: 'ใบแจ้งหนี้ ZUGFeRD',
    app_legal: 'ข้อความทางกฎหมาย',
    hint_legal: 'Impressum นโยบายความเป็นส่วนตัว ข้อกำหนด',
    app_personnel: 'พนักงาน',
    hint_personnel: 'เวลาทำงาน เอกสาร',
    'app_client-portal': 'พอร์ทัลลูกค้า',
    'hint_client-portal': 'ร้านค้าของลูกค้าคุณ',
  },
};

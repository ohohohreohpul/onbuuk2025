/**
 * Printed words of a quote (PDF and the online page), in the quote's language.
 * The PDF font has no Thai letters, so a Thai quote prints in English; the
 * online page and the emails are in Thai.
 */
import type { QuoteLanguage } from './sellingTypes';

const de = {
  title: 'Angebot',
  number: 'Angebotsnummer',
  date: 'Datum',
  validUntil: 'Gültig bis',
  item: 'Leistung',
  quantity: 'Menge',
  unit: 'Einzelpreis',
  total: 'Gesamt',
  oneTime: 'Einmalig',
  monthly: 'Monatlich',
  perMonth: '/ Monat',
  net: 'Netto',
  vat: 'MwSt. {rate} %',
  gross: 'Gesamt',
  smallBusiness: 'Gemäß § 19 UStG wird keine Umsatzsteuer berechnet.',
  closing: 'Wir freuen uns auf Ihre Zusage. Sie können das Angebot online annehmen oder einfach auf diese E-Mail antworten.',
  taxNumber: 'Steuernummer',
  vatId: 'USt-IdNr.',
  accept: 'Angebot annehmen',
  decline: 'Ablehnen',
  acceptName: 'Ihr Name',
  acceptHint: 'Mit Klick auf „Angebot annehmen“ nehmen Sie dieses Angebot verbindlich an.',
  accepted: 'Vielen Dank! Sie haben das Angebot angenommen.',
  declined: 'Sie haben das Angebot abgelehnt. Danke für Ihre Rückmeldung.',
  expired: 'Dieses Angebot ist abgelaufen. Bitte melden Sie sich bei uns für ein neues Angebot.',
  pay: 'Rechnung ansehen und bezahlen',
  download: 'PDF herunterladen',
  notFound: 'Dieses Angebot gibt es nicht (mehr).',
  failed: 'Das hat nicht geklappt. Bitte versuchen Sie es erneut.',
  locale: 'de-DE',
};

type DocText = typeof de;

const en: DocText = {
  title: 'Quote',
  number: 'Quote number',
  date: 'Date',
  validUntil: 'Valid until',
  item: 'Item',
  quantity: 'Qty',
  unit: 'Unit price',
  total: 'Total',
  oneTime: 'One-time',
  monthly: 'Monthly',
  perMonth: '/ month',
  net: 'Net',
  vat: 'VAT {rate} %',
  gross: 'Total',
  smallBusiness: 'No VAT is charged (small business, § 19 UStG).',
  closing: 'We look forward to hearing from you. You can accept the quote online or simply reply to this email.',
  taxNumber: 'Tax number',
  vatId: 'VAT ID',
  accept: 'Accept quote',
  decline: 'Decline',
  acceptName: 'Your name',
  acceptHint: 'By clicking “Accept quote” you accept this quote bindingly.',
  accepted: 'Thank you! You have accepted the quote.',
  declined: 'You declined the quote. Thank you for letting us know.',
  expired: 'This quote has expired. Please contact us for a new one.',
  pay: 'View and pay the invoice',
  download: 'Download PDF',
  notFound: 'This quote does not exist (any more).',
  failed: 'That did not work. Please try again.',
  locale: 'en-GB',
};

const th: DocText = {
  ...en,
  title: 'ใบเสนอราคา',
  number: 'เลขที่ใบเสนอราคา',
  date: 'วันที่',
  validUntil: 'มีผลถึง',
  item: 'รายการ',
  quantity: 'จำนวน',
  unit: 'ราคาต่อหน่วย',
  total: 'รวม',
  oneTime: 'ครั้งเดียว',
  monthly: 'รายเดือน',
  perMonth: '/ เดือน',
  net: 'ก่อนภาษี',
  vat: 'ภาษีมูลค่าเพิ่ม {rate} %',
  gross: 'รวม',
  smallBusiness: 'ไม่มีภาษีมูลค่าเพิ่ม (§ 19 UStG)',
  closing: 'เรายินดีรอคำตอบจากคุณ คุณสามารถยอมรับใบเสนอราคาออนไลน์ หรือตอบกลับอีเมลนี้',
  accept: 'ยอมรับใบเสนอราคา',
  decline: 'ปฏิเสธ',
  acceptName: 'ชื่อของคุณ',
  acceptHint: 'เมื่อคลิก “ยอมรับใบเสนอราคา” ถือว่าคุณยอมรับใบเสนอราคานี้',
  accepted: 'ขอบคุณ! คุณได้ยอมรับใบเสนอราคาแล้ว',
  declined: 'คุณได้ปฏิเสธใบเสนอราคา ขอบคุณสำหรับคำตอบ',
  expired: 'ใบเสนอราคานี้หมดอายุแล้ว กรุณาติดต่อเราเพื่อขอใบใหม่',
  pay: 'ดูและชำระใบแจ้งหนี้',
  download: 'ดาวน์โหลด PDF',
  notFound: 'ไม่พบใบเสนอราคานี้',
  failed: 'ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง',
  locale: 'th-TH',
};

const TEXT: Record<QuoteLanguage, DocText> = { de, en, th };

export const quoteDocText = (language: QuoteLanguage): DocText => TEXT[language] ?? de;
/** The PDF can't print Thai letters: Thai quotes print in English. */
export const pdfDocText = (language: QuoteLanguage): DocText => (language === 'th' ? en : quoteDocText(language));

export const formatMoney = (cents: number, locale: string): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'EUR' }).format(cents / 100);

export const formatDay = (iso: string, locale: string): string =>
  /^\d{4}-\d{2}-\d{2}/.test(iso)
    ? new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date(`${iso.slice(0, 10)}T00:00:00Z`))
    : iso;

export const fill = (template: string, values: Record<string, string | number>): string =>
  Object.entries(values).reduce((text, [key, value]) => text.split(`{${key}}`).join(String(value)), template);

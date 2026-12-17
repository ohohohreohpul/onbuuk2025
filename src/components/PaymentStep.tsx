import { useState, useEffect, useRef } from 'react';
import { marketingBookingFields, type CustomerDetails } from '../lib/customerDetails';
import { cardOffered, fetchCardPaymentsReady } from '../lib/cardPayments';
import { ChevronRight, CreditCard, Check, Gift, X, AlertCircle, ChevronDown, ChevronUp, ArrowRight, Wallet } from 'lucide-react';
import { bookingAttribution } from '../lib/attribution';
import { supabase, Service, ServiceDuration } from '../lib/supabase';
import { useTenant } from '../lib/tenantContext';
import AccountCreationPrompt from './AccountCreationPrompt';
import { useBookingCustomization } from '../hooks/useBookingCustomization';
import { useTheme } from '../lib/themeContext';
import { useCurrency } from '../lib/currencyContext';
import { Button } from './ui/button';
import { useBookingText, fillText, type Translations, customOr } from '../lib/bookingLanguage';
import { toLocalDateString } from '../lib/localDateTime';

const CARD_GUARANTEE_POLICY_VERSION = '2026-09';

const TEXT: Translations<{
  back: string;
  title: string;
  subtitle: string;
  confirmBooking: string;
  enterGiftCardCode: string;
  alreadyFullyCovered: string;
  invalidGiftCard: string;
  giftCardAlreadyApplied: string;
  bothUnitsCovered: string;
  passAlreadyApplied: string;
  giftCardValidationFailed: string;
  redeemFailed: string;
  totalNotVerified: string;
  businessNotFound: string;
  createBookingFailed: string;
  slotTaken: string;
  bookingBlocked: string;
  checkoutFailed: string;
  unknownError: string;
  bookingFailedAlert: string;
  successConfirmedTitle: string;
  successRequestedTitle: string;
  successConfirmedText: string;
  successRequestedText: string;
  successEmailNote: string;
  bookingDetails: string;
  bookingIdLabel: string;
  serviceLabel: string;
  durationLabel: string;
  durationMinutes: string;
  dateLabel: string;
  timeLabel: string;
  typeLabel: string;
  couplesSession: string;
  arrivalNote: string;
  bookingSummary: string;
  nameLabel: string;
  emailLabel: string;
  addOnsLabel: string;
  subtotalLabel: string;
  servicePass: string;
  valueCard: string;
  amountToPayLabel: string;
  totalLabel: string;
  giftCardQuestion: string;
  giftCardHint: string;
  giftCardCodeLabel: string;
  validating: string;
  apply: string;
  appliedCards: string;
  visitApplied: string;
  visitsLeft: string;
  appliedAmount: string;
  remainingAmount: string;
  removeGiftCard: string;
  giftCardInfo: string;
  paymentMethod: string;
  policyTitle: string;
  policyText: string;
  payWithCard: string;
  payWithCardHint: string;
  payWithPayPal: string;
  payWithPayPalHint: string;
  prepaymentRequired: string;
  prepaymentText: string;
  payInPersonSecured: string;
  payInPersonSecuredHint: string;
  payInPerson: string;
  payInPersonHint: string;
  fullyCovered: string;
  payInShopNote: string;
  consentPrefix: string;
  consentSuffix: string;
  paypalLoadError: string;
  tryAgain: string;
  loadingPayPal: string;
  completeWithPayPal: string;
  paymentFailed: string;
  cancelPayPal: string;
  processing: string;
  completeGiftCard: string;
  confirmPayInPerson: string;
  confirmAndPay: string;
  cancellationAgreement: string;
  paypalCreateOrderFailed: string;
  paypalCaptureFailed: string;
  paymentCaptureFailed: string;
  completePaymentFailed: string;
  paypalGenericError: string;
}> = {
  en: {
    back: 'Back',
    title: 'Review & Pay',
    subtitle: 'Please review your booking details',
    confirmBooking: 'Confirm Booking',
    enterGiftCardCode: 'Please enter a gift card code',
    alreadyFullyCovered: 'Your booking is already fully covered by cards or passes',
    invalidGiftCard: 'Invalid gift card or pass code',
    giftCardAlreadyApplied: 'This gift card or pass has already been applied',
    bothUnitsCovered: 'Both service units are already covered by passes',
    passAlreadyApplied: 'This booking already has a service pass applied',
    giftCardValidationFailed: 'Failed to validate gift card. Please try again.',
    redeemFailed: 'Could not redeem {code}: {message}',
    totalNotVerified: 'The booking total could not be verified after redemption',
    businessNotFound: 'Business not found',
    createBookingFailed: 'Failed to create booking: {message}',
    slotTaken: 'Sorry, this time was just booked by someone else. Please go back and choose another time.',
    bookingBlocked: 'Online booking is not possible. Please contact the shop directly.',
    checkoutFailed: 'Failed to create checkout session',
    unknownError: 'Unknown error occurred',
    bookingFailedAlert: 'Failed to create booking: {message}\n\nPlease check the console for more details.',
    successConfirmedTitle: 'Booking confirmed',
    successRequestedTitle: 'Booking request received',
    successConfirmedText: 'Your appointment is booked. We look forward to seeing you.',
    successRequestedText: 'The shop will confirm your appointment shortly.',
    successEmailNote: 'An email with the details goes to {email}.',
    bookingDetails: 'Booking Details',
    bookingIdLabel: 'Booking ID:',
    serviceLabel: 'Service:',
    durationLabel: 'Duration:',
    durationMinutes: '{minutes} minutes',
    dateLabel: 'Date:',
    timeLabel: 'Time:',
    typeLabel: 'Type:',
    couplesSession: 'Couples Session',
    arrivalNote: 'Please arrive 10 minutes before your appointment. If you need to reschedule or cancel, please contact us at least 24 hours in advance.',
    bookingSummary: 'Booking Summary',
    nameLabel: 'Name:',
    emailLabel: 'Email:',
    addOnsLabel: 'Add-Ons:',
    subtotalLabel: 'Subtotal:',
    servicePass: 'Service pass',
    valueCard: 'Value card',
    amountToPayLabel: 'Amount to Pay:',
    totalLabel: 'Total:',
    giftCardQuestion: 'Have a gift card or service pass?',
    giftCardHint: 'Apply value or redeem one eligible visit',
    giftCardCodeLabel: 'Gift card or pass code',
    validating: 'Validating...',
    apply: 'Apply',
    appliedCards: 'Applied cards and passes',
    visitApplied: '1 visit applied',
    visitsLeft: '{count} left',
    appliedAmount: 'Applied: {amount}',
    remainingAmount: 'Remaining: {amount}',
    removeGiftCard: 'Remove gift card',
    giftCardInfo: 'Value cards reduce the total. A service pass uses one visit and covers one matching service unit; add-ons and a second guest remain payable.',
    paymentMethod: 'Payment Method',
    policyTitle: 'No-show & late-cancel policy.',
    policyText: 'Leaving your card details secures your booking — you won\'t be charged during booking. Your card may be charged {fee} if you cancel less than {hours} hours before your appointment or don\'t show up.',
    payWithCard: 'Pay with Card',
    payWithCardHint: 'Secure payment via Stripe',
    payWithPayPal: 'Pay with PayPal',
    payWithPayPalHint: 'PayPal, Credit/Debit Card, Pay Later',
    prepaymentRequired: 'Prepayment required',
    prepaymentText: 'You\'ve missed or cancelled several appointments, so we ask that you prepay this one.',
    payInPersonSecured: 'Pay in Person — Secure with Card',
    payInPersonSecuredHint: 'Leave your card details; no charge now. Charged {fee} only if you no-show or cancel within {hours}h',
    payInPerson: 'Pay in Person',
    payInPersonHint: 'Pay when you arrive',
    fullyCovered: 'Your booking is fully covered by cards or passes. No payment is required.',
    payInShopNote: 'Nothing is paid online. You pay in the shop on the day of your appointment.',
    consentPrefix: 'I authorize this business to save my card and charge up to ',
    consentSuffix: ' if I do not attend or cancel less than {hours} hours before the appointment. No appointment payment is taken now.',
    paypalLoadError: 'Couldn\'t load PayPal. Please check your connection and try again.',
    tryAgain: 'Try again',
    loadingPayPal: 'Loading PayPal...',
    completeWithPayPal: 'Complete your payment with PayPal:',
    paymentFailed: 'Payment failed: {error}',
    cancelPayPal: 'Cancel and choose a different payment method',
    processing: 'Processing...',
    completeGiftCard: 'Complete Booking - Paid with Gift Card',
    confirmPayInPerson: 'Confirm Booking - Pay in Person',
    confirmAndPay: 'Confirm & Pay {amount}',
    cancellationAgreement: 'By confirming this booking, you agree to our cancellation policy. Cancellations must be made at least 24 hours in advance.',
    paypalCreateOrderFailed: 'Failed to create PayPal order',
    paypalCaptureFailed: 'Failed to capture PayPal order',
    paymentCaptureFailed: 'Payment capture failed',
    completePaymentFailed: 'Failed to complete payment',
    paypalGenericError: 'PayPal encountered an error. Please try again.',
  },
  de: {
    back: 'Zurück',
    title: 'Prüfen & bezahlen',
    subtitle: 'Bitte die Buchungsdetails prüfen',
    confirmBooking: 'Buchung bestätigen',
    enterGiftCardCode: 'Bitte einen Gutscheincode eingeben',
    alreadyFullyCovered: 'Die Buchung ist bereits vollständig durch Gutscheine oder Pässe abgedeckt',
    invalidGiftCard: 'Ungültiger Gutschein- oder Passcode',
    giftCardAlreadyApplied: 'Dieser Gutschein oder Pass wurde bereits hinzugefügt',
    bothUnitsCovered: 'Beide Leistungen sind bereits durch Pässe abgedeckt',
    passAlreadyApplied: 'Für diese Buchung wurde bereits ein Behandlungsgutschein eingelöst',
    giftCardValidationFailed: 'Gutschein konnte nicht geprüft werden. Bitte erneut versuchen.',
    redeemFailed: 'Einlösung von {code} fehlgeschlagen: {message}',
    totalNotVerified: 'Der Buchungsbetrag konnte nach der Einlösung nicht überprüft werden',
    businessNotFound: 'Unternehmen nicht gefunden',
    createBookingFailed: 'Buchung konnte nicht erstellt werden: {message}',
    slotTaken: 'Dieser Termin wurde soeben vergeben. Bitte gehen Sie zurück und wählen Sie eine andere Uhrzeit.',
    bookingBlocked: 'Eine Online-Buchung ist nicht möglich. Bitte wenden Sie sich direkt an das Geschäft.',
    checkoutFailed: 'Bezahlvorgang konnte nicht gestartet werden',
    unknownError: 'Unbekannter Fehler',
    bookingFailedAlert: 'Buchung konnte nicht erstellt werden: {message}\n\nWeitere Details sind in der Browser-Konsole zu finden.',
    successConfirmedTitle: 'Termin bestätigt',
    successRequestedTitle: 'Terminanfrage erhalten',
    successConfirmedText: 'Ihr Termin ist gebucht. Wir freuen uns auf Sie.',
    successRequestedText: 'Das Studio bestätigt Ihren Termin in Kürze.',
    successEmailNote: 'Eine E-Mail mit allen Details geht an {email}.',
    bookingDetails: 'Buchungsdetails',
    bookingIdLabel: 'Buchungsnummer:',
    serviceLabel: 'Leistung:',
    durationLabel: 'Dauer:',
    durationMinutes: '{minutes} Minuten',
    dateLabel: 'Datum:',
    timeLabel: 'Uhrzeit:',
    typeLabel: 'Art:',
    couplesSession: 'Paarbehandlung',
    arrivalNote: 'Bitte 10 Minuten vor Terminbeginn eintreffen. Terminverschiebungen oder Absagen bitte mindestens 24 Stunden im Voraus mitteilen.',
    bookingSummary: 'Buchungsübersicht',
    nameLabel: 'Name:',
    emailLabel: 'E-Mail:',
    addOnsLabel: 'Zusatzleistungen:',
    subtotalLabel: 'Zwischensumme:',
    servicePass: 'Behandlungsgutschein',
    valueCard: 'Wertgutschein',
    amountToPayLabel: 'Zu zahlen:',
    totalLabel: 'Gesamt:',
    giftCardQuestion: 'Gutschein oder Behandlungsgutschein vorhanden?',
    giftCardHint: 'Guthaben einlösen oder einen passenden Besuch abbuchen',
    giftCardCodeLabel: 'Gutschein- oder Passcode',
    validating: 'Wird geprüft …',
    apply: 'Einlösen',
    appliedCards: 'Eingelöste Gutscheine und Pässe',
    visitApplied: '1 Besuch eingelöst',
    visitsLeft: 'noch {count} übrig',
    appliedAmount: 'Eingelöst: {amount}',
    remainingAmount: 'Restguthaben: {amount}',
    removeGiftCard: 'Gutschein entfernen',
    giftCardInfo: 'Wertgutscheine reduzieren den Gesamtbetrag. Ein Behandlungsgutschein verbraucht einen Besuch und deckt eine passende Leistung ab; Zusatzleistungen und eine zweite Person bleiben zahlungspflichtig.',
    paymentMethod: 'Zahlungsmethode',
    policyTitle: 'Regelung bei Nichterscheinen und kurzfristiger Absage.',
    policyText: 'Die hinterlegten Kartendaten sichern die Buchung – bei der Buchung erfolgt keine Belastung. Bei einer Absage weniger als {hours} Stunden vor dem Termin oder bei Nichterscheinen kann die Karte mit {fee} belastet werden.',
    payWithCard: 'Mit Karte bezahlen',
    payWithCardHint: 'Sichere Zahlung über Stripe',
    payWithPayPal: 'Mit PayPal bezahlen',
    payWithPayPalHint: 'PayPal, Kredit-/Debitkarte, später bezahlen',
    prepaymentRequired: 'Vorauszahlung erforderlich',
    prepaymentText: 'Da mehrere Termine nicht wahrgenommen oder abgesagt wurden, bitten wir für diesen Termin um Vorauszahlung.',
    payInPersonSecured: 'Vor Ort bezahlen – mit Karte sichern',
    payInPersonSecuredHint: 'Kartendaten hinterlegen, jetzt keine Belastung. {fee} werden nur bei Nichterscheinen oder Absage innerhalb von {hours} Std. vor dem Termin belastet',
    payInPerson: 'Vor Ort bezahlen',
    payInPersonHint: 'Zahlung bei Ankunft',
    fullyCovered: 'Die Buchung ist vollständig durch Gutscheine oder Pässe abgedeckt. Es ist keine Zahlung erforderlich.',
    payInShopNote: 'Online wird nichts bezahlt. Sie bezahlen am Termin vor Ort.',
    consentPrefix: 'Ich ermächtige dieses Unternehmen, meine Karte zu speichern und mit bis zu ',
    consentSuffix: ' zu belasten, falls ich den Termin nicht wahrnehme oder weniger als {hours} Stunden vor dem Termin absage. Eine Zahlung für den Termin wird jetzt nicht eingezogen.',
    paypalLoadError: 'PayPal konnte nicht geladen werden. Bitte die Internetverbindung prüfen und erneut versuchen.',
    tryAgain: 'Erneut versuchen',
    loadingPayPal: 'PayPal wird geladen …',
    completeWithPayPal: 'Zahlung mit PayPal abschließen:',
    paymentFailed: 'Zahlung fehlgeschlagen: {error}',
    cancelPayPal: 'Abbrechen und andere Zahlungsmethode wählen',
    processing: 'Wird verarbeitet …',
    completeGiftCard: 'Buchung abschließen – mit Gutschein bezahlt',
    confirmPayInPerson: 'Buchung bestätigen – vor Ort bezahlen',
    confirmAndPay: 'Bestätigen & {amount} bezahlen',
    cancellationAgreement: 'Mit der Bestätigung dieser Buchung werden unsere Stornierungsbedingungen akzeptiert. Stornierungen müssen mindestens 24 Stunden im Voraus erfolgen.',
    paypalCreateOrderFailed: 'PayPal-Bestellung konnte nicht erstellt werden',
    paypalCaptureFailed: 'PayPal-Zahlung konnte nicht abgeschlossen werden',
    paymentCaptureFailed: 'Zahlung konnte nicht abgeschlossen werden',
    completePaymentFailed: 'Zahlung konnte nicht abgeschlossen werden',
    paypalGenericError: 'Bei PayPal ist ein Fehler aufgetreten. Bitte erneut versuchen.',
  },
  th: {
    back: 'ย้อนกลับ',
    title: 'ตรวจสอบและชำระเงิน',
    subtitle: 'กรุณาตรวจสอบรายละเอียดการจอง',
    confirmBooking: 'ยืนยันการจอง',
    enterGiftCardCode: 'กรุณากรอกรหัสบัตรของขวัญ',
    alreadyFullyCovered: 'การจองของคุณชำระครบแล้วด้วยบัตรหรือบัตรบริการ',
    invalidGiftCard: 'รหัสบัตรของขวัญหรือบัตรบริการไม่ถูกต้อง',
    giftCardAlreadyApplied: 'ใช้บัตรของขวัญหรือบัตรบริการนี้ไปแล้ว',
    bothUnitsCovered: 'บริการทั้งสองรายการชำระด้วยบัตรบริการครบแล้ว',
    passAlreadyApplied: 'การจองนี้ใช้บัตรบริการไปแล้ว',
    giftCardValidationFailed: 'ตรวจสอบบัตรของขวัญไม่สำเร็จ กรุณาลองใหม่อีกครั้ง',
    redeemFailed: 'ไม่สามารถใช้ {code} ได้: {message}',
    totalNotVerified: 'ไม่สามารถตรวจสอบยอดรวมการจองหลังใช้บัตรได้',
    businessNotFound: 'ไม่พบร้าน',
    createBookingFailed: 'สร้างการจองไม่สำเร็จ: {message}',
    slotTaken: 'ขออภัย เวลานี้เพิ่งมีผู้อื่นจองไปแล้ว กรุณาย้อนกลับและเลือกเวลาอื่น',
    bookingBlocked: 'ไม่สามารถจองออนไลน์ได้ กรุณาติดต่อร้านโดยตรง',
    checkoutFailed: 'สร้างรายการชำระเงินไม่สำเร็จ',
    unknownError: 'เกิดข้อผิดพลาดที่ไม่ทราบสาเหตุ',
    bookingFailedAlert: 'สร้างการจองไม่สำเร็จ: {message}\n\nกรุณาตรวจสอบรายละเอียดเพิ่มเติมในคอนโซล',
    successConfirmedTitle: 'ยืนยันการจองแล้ว',
    successRequestedTitle: 'ได้รับคำขอจองแล้ว',
    successConfirmedText: 'การจองของคุณเรียบร้อยแล้ว แล้วพบกันนะคะ',
    successRequestedText: 'ร้านจะยืนยันนัดหมายของคุณในไม่ช้า',
    successEmailNote: 'รายละเอียดจะส่งไปทางอีเมลที่ {email}',
    bookingDetails: 'รายละเอียดการจอง',
    bookingIdLabel: 'หมายเลขการจอง:',
    serviceLabel: 'บริการ:',
    durationLabel: 'ระยะเวลา:',
    durationMinutes: '{minutes} นาที',
    dateLabel: 'วันที่:',
    timeLabel: 'เวลา:',
    typeLabel: 'ประเภท:',
    couplesSession: 'แบบคู่',
    arrivalNote: 'กรุณามาถึงก่อนเวลานัด 10 นาที หากต้องการเลื่อนหรือยกเลิก กรุณาติดต่อเราล่วงหน้าอย่างน้อย 24 ชั่วโมง',
    bookingSummary: 'สรุปการจอง',
    nameLabel: 'ชื่อ:',
    emailLabel: 'อีเมล:',
    addOnsLabel: 'บริการเสริม:',
    subtotalLabel: 'ยอดรวมย่อย:',
    servicePass: 'บัตรบริการ',
    valueCard: 'บัตรเงินสด',
    amountToPayLabel: 'ยอดที่ต้องชำระ:',
    totalLabel: 'ยอดรวม:',
    giftCardQuestion: 'มีบัตรของขวัญหรือบัตรบริการไหม?',
    giftCardHint: 'ใช้มูลค่าบัตรหรือแลกใช้บริการ 1 ครั้งที่เข้าเงื่อนไข',
    giftCardCodeLabel: 'รหัสบัตรของขวัญหรือบัตรบริการ',
    validating: 'กำลังตรวจสอบ...',
    apply: 'ใช้',
    appliedCards: 'บัตรที่ใช้แล้ว',
    visitApplied: 'ใช้ไป 1 ครั้ง',
    visitsLeft: 'เหลือ {count} ครั้ง',
    appliedAmount: 'ใช้ไป: {amount}',
    remainingAmount: 'คงเหลือ: {amount}',
    removeGiftCard: 'นำบัตรของขวัญออก',
    giftCardInfo: 'บัตรเงินสดจะหักจากยอดรวม บัตรบริการใช้ได้ 1 ครั้งสำหรับบริการที่ตรงกัน 1 รายการ ส่วนบริการเสริมและผู้รับบริการคนที่สองยังต้องชำระเพิ่ม',
    paymentMethod: 'วิธีชำระเงิน',
    policyTitle: 'นโยบายการไม่มาตามนัดและการยกเลิกล่าช้า',
    policyText: 'การให้ข้อมูลบัตรเป็นการยืนยันการจอง โดยจะไม่มีการเรียกเก็บเงินขณะจอง อาจมีการเรียกเก็บ {fee} จากบัตรของคุณ หากยกเลิกน้อยกว่า {hours} ชั่วโมงก่อนเวลานัดหรือไม่มาตามนัด',
    payWithCard: 'ชำระด้วยบัตร',
    payWithCardHint: 'ชำระเงินอย่างปลอดภัยผ่าน Stripe',
    payWithPayPal: 'ชำระด้วย PayPal',
    payWithPayPalHint: 'PayPal, บัตรเครดิต/เดบิต, ชำระภายหลัง',
    prepaymentRequired: 'ต้องชำระเงินล่วงหน้า',
    prepaymentText: 'เนื่องจากคุณไม่มาตามนัดหรือยกเลิกหลายครั้ง เราจึงขอให้ชำระเงินล่วงหน้าสำหรับการจองนี้',
    payInPersonSecured: 'ชำระที่ร้าน — ยืนยันด้วยบัตร',
    payInPersonSecuredHint: 'ให้ข้อมูลบัตรไว้ โดยยังไม่เรียกเก็บเงินตอนนี้ จะเรียกเก็บ {fee} เฉพาะเมื่อไม่มาตามนัดหรือยกเลิกภายใน {hours} ชม.',
    payInPerson: 'ชำระที่ร้าน',
    payInPersonHint: 'ชำระเมื่อมาถึงร้าน',
    fullyCovered: 'การจองของคุณชำระครบแล้วด้วยบัตรหรือบัตรบริการ ไม่ต้องชำระเงินเพิ่ม',
    payInShopNote: 'ไม่ต้องชำระเงินออนไลน์ ชำระที่ร้านในวันนัดหมาย',
    consentPrefix: 'ฉันอนุญาตให้ร้านบันทึกบัตรของฉันและเรียกเก็บเงินได้สูงสุด ',
    consentSuffix: ' หากฉันไม่มาตามนัดหรือยกเลิกน้อยกว่า {hours} ชั่วโมงก่อนเวลานัด ตอนนี้ยังไม่มีการเรียกเก็บค่าบริการ',
    paypalLoadError: 'โหลด PayPal ไม่สำเร็จ กรุณาตรวจสอบการเชื่อมต่อแล้วลองใหม่อีกครั้ง',
    tryAgain: 'ลองอีกครั้ง',
    loadingPayPal: 'กำลังโหลด PayPal...',
    completeWithPayPal: 'ชำระเงินให้เสร็จสิ้นด้วย PayPal:',
    paymentFailed: 'ชำระเงินไม่สำเร็จ: {error}',
    cancelPayPal: 'ยกเลิกและเลือกวิธีชำระเงินอื่น',
    processing: 'กำลังดำเนินการ...',
    completeGiftCard: 'ยืนยันการจอง - ชำระด้วยบัตรของขวัญ',
    confirmPayInPerson: 'ยืนยันการจอง - ชำระที่ร้าน',
    confirmAndPay: 'ยืนยันและชำระ {amount}',
    cancellationAgreement: 'การยืนยันการจองถือว่าคุณยอมรับนโยบายการยกเลิกของเรา กรุณายกเลิกล่วงหน้าอย่างน้อย 24 ชั่วโมง',
    paypalCreateOrderFailed: 'สร้างคำสั่งซื้อ PayPal ไม่สำเร็จ',
    paypalCaptureFailed: 'ยืนยันการชำระเงิน PayPal ไม่สำเร็จ',
    paymentCaptureFailed: 'เรียกเก็บเงินไม่สำเร็จ',
    completePaymentFailed: 'ชำระเงินไม่สำเร็จ',
    paypalGenericError: 'PayPal เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง',
  },
};

interface SelectedProduct {
  product: {
    id: string;
    name: string;
    price_cents: number;
  };
  quantity: number;
}

interface AppliedGiftCard {
  id: string;
  code: string;
  cardType: 'value' | 'service_pass';
  amountUsedCents: number;
  remainingBalanceCents: number;
  servicePassName?: string;
  remainingVisits?: number;
  durationMinutes?: number;
}

interface PaymentStepProps {
  bookingData: {
    service: Service;
    duration: ServiceDuration;
    selectedProducts: SelectedProduct[];
    specialistId: string | null;
    date: string;
    time: string;
    isPairBooking: boolean;
    customerDetails: CustomerDetails;
  };
  onBack: () => void;
}

export default function PaymentStep({ bookingData, onBack }: PaymentStepProps) {
  const tenant = useTenant();
  const { customization } = useBookingCustomization();
  const { colors } = useTheme();
  const { currency, formatPrice } = useCurrency();
  const { t, locale } = useBookingText(TEXT);

  // The database rejects double bookings with SLOT_UNAVAILABLE (another customer was faster)
  // and customers the shop blocked with BOOKING_BLOCKED (neutral wording, no reason shown).
  const describeBookingError = (message: string) => {
    if (message.includes('SLOT_UNAVAILABLE')) return t.slotTaken;
    if (message.includes('BOOKING_BLOCKED')) return t.bookingBlocked;
    return fillText(t.createBookingFailed, { message });
  };
  const [isProcessing, setIsProcessing] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [bookingId, setBookingId] = useState<string | null>(null);
  const [stripeEnabled, setStripeEnabled] = useState<boolean>(false);
  const [paypalEnabled, setPaypalEnabled] = useState<boolean>(false);
  const [sendsEmails, setSendsEmails] = useState(false);
  const [needsShopConfirmation, setNeedsShopConfirmation] = useState(false);
  const [isAwaitingShop, setIsAwaitingShop] = useState(false);
  const [paypalClientId, setPaypalClientId] = useState<string>('');
  const [allowPayInPerson, setAllowPayInPerson] = useState<boolean>(false);
  const [noShowFeeCents, setNoShowFeeCents] = useState<number>(0);
  const [lateCancelHours, setLateCancelHours] = useState<number>(24);
  const [repeatOffender, setRepeatOffender] = useState(false);
  const [prepaymentOff, setPrepaymentOff] = useState(false);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'stripe' | 'paypal' | 'in_person'>('stripe');
  const [loading, setLoading] = useState(true);
  const [specialistName, setSpecialistName] = useState<string>('');
  const [isLoaded, setIsLoaded] = useState(false);
  const [paypalLoaded, setPaypalLoaded] = useState(false);
  const [paypalLoadError, setPaypalLoadError] = useState(false);
  const [createdBookingId, setCreatedBookingId] = useState<string | null>(null);
  const [paypalErrorMessage, setPaypalErrorMessage] = useState<string | null>(null);
  // One id per booking attempt: if a save reaches the database but the answer is
  // lost, pressing the button again reuses the id instead of booking twice.
  const attemptBookingIdRef = useRef<string | null>(null);
  const attemptBookingId = () => {
    attemptBookingIdRef.current ??= crypto.randomUUID();
    return attemptBookingIdRef.current;
  };
  const [cardGuaranteeConsent, setCardGuaranteeConsent] = useState(false);

  const primaryColor = colors.primary || '#1A1714';

  const content = {
    title: customOr(customization?.payment_step?.title, t.title, TEXT.en.title),
    subtitle: customOr(customization?.payment_step?.subtitle, t.subtitle, TEXT.en.subtitle),
    buttonText: customOr(customization?.payment_step?.buttonText, t.confirmBooking, TEXT.en.confirmBooking)
  };

  const [appliedGiftCards, setAppliedGiftCards] = useState<AppliedGiftCard[]>([]);
  const [giftCardCode, setGiftCardCode] = useState('');
  const [isValidatingGiftCard, setIsValidatingGiftCard] = useState(false);
  const [giftCardError, setGiftCardError] = useState<string | null>(null);
  const [showGiftCardSection, setShowGiftCardSection] = useState(false);

  const normalizeAppliedCards = (cards: AppliedGiftCard[]) => {
    let remainingTotal = calculateTotalPrice();
    const maximumServicePasses = bookingData.isPairBooking ? 2 : 1;
    const servicePasses = cards.filter((card) => card.cardType === 'service_pass').slice(0, maximumServicePasses);
    const valueCards = cards.filter((card) => card.cardType === 'value');

    const normalizedPasses = servicePasses.map((card) => {
      const amountUsedCents = Math.min(bookingData.duration.price_cents, remainingTotal);
      remainingTotal = Math.max(0, remainingTotal - amountUsedCents);
      return { ...card, amountUsedCents };
    });

    const normalizedValues = valueCards.map((card) => {
      const availableBalance = card.amountUsedCents + card.remainingBalanceCents;
      const amountUsedCents = Math.min(availableBalance, remainingTotal);
      remainingTotal = Math.max(0, remainingTotal - amountUsedCents);
      return {
        ...card,
        amountUsedCents,
        remainingBalanceCents: availableBalance - amountUsedCents,
      };
    });

    // Passes are always applied before monetary value. That guarantees a pass
    // covers its service unit instead of accidentally being spent on add-ons.
    return [...normalizedPasses, ...normalizedValues];
  };

  useEffect(() => {
    checkPaymentStatus();
    if (bookingData.specialistId) {
      fetchSpecialistName();
    }
    setTimeout(() => setIsLoaded(true), 100);
  }, []);

  const checkPaymentStatus = async () => {
    if (!tenant.businessId) return;

    const [{ data }, stripeReady] = await Promise.all([
      supabase
        .from('site_settings')
        .select('key, value')
        .eq('business_id', tenant.businessId)
        .in('key', ['stripe_enabled', 'allow_pay_in_person', 'paypal_enabled', 'paypal_client_id', 'booking_online_payment']),
      fetchCardPaymentsReady(tenant.businessId),
    ]);

    // What the success page may promise: an email (only with a sender) and a confirmed slot (only in auto mode).
    supabase.rpc('shop_sends_booking_emails', { p_business_id: tenant.businessId })
      .then(({ data: sends, error }) => {
        if (error) console.error('Could not check the shop email sender:', error);
        setSendsEmails(sends === true);
      });
    supabase.from('businesses').select('booking_confirmation_mode').eq('id', tenant.businessId).maybeSingle()
      .then(({ data: shop, error }) => {
        if (error) console.error('Could not load the confirmation mode:', error);
        setNeedsShopConfirmation(shop?.booking_confirmation_mode === 'manual');
      });

    // Card-guarantee config from the service + serial-offender gate (Treatwell rule set)
    if (tenant.businessId) {
      supabase.from('services')
        .select('no_show_fee, late_cancel_hours, no_show_fee_enabled')
        .eq('id', bookingData.service?.id).maybeSingle()
        .then(({ data: svc }) => {
          if (svc?.no_show_fee_enabled && (svc.no_show_fee ?? 0) > 0) {
            setNoShowFeeCents(svc.no_show_fee);
            if (svc.late_cancel_hours) setLateCancelHours(svc.late_cancel_hours);
          }
        });

      supabase.from('bookings')
        .select('id, no_show, status, booking_date')
        .eq('business_id', tenant.businessId)
        .eq('customer_email', bookingData.customerDetails.email)
        .gte('booking_date', toLocalDateString(new Date(Date.now() - 90 * 24 * 60 * 60 * 1000)))
        .then(({ data: history }) => {
          const offences = (history || []).filter((b: any) => b.no_show === true);
          if (offences.length >= 2) setRepeatOffender(true);
        });
    }

    if (data) {
      let stripeIsEnabled = false;
      let paypalIsEnabled = false;
      let paypalClientIdValue = '';
      let allowPayInPersonValue = false;
      let bookingOnlinePaymentValue = true;

      data.forEach((setting) => {
        try {
          const enabled = JSON.parse(setting.value);
          if (setting.key === 'stripe_enabled') {
            stripeIsEnabled = enabled === 'true' || enabled === true;
          } else if (setting.key === 'allow_pay_in_person') {
            allowPayInPersonValue = enabled === 'true' || enabled === true;
          } else if (setting.key === 'booking_online_payment') {
            bookingOnlinePaymentValue = !(enabled === 'false' || enabled === false);
          } else if (setting.key === 'paypal_enabled') {
            paypalIsEnabled = enabled === 'true' || enabled === true;
          } else if (setting.key === 'paypal_client_id') {
            paypalClientIdValue = setting.value;
          }
        } catch {
          if (setting.key === 'paypal_client_id') {
            paypalClientIdValue = setting.value;
          }
        }
      });

      // Card only when the shop's Stripe account can really charge.
      stripeIsEnabled = cardOffered(stripeIsEnabled, stripeReady);
      // Shop books without prepayment: appointments are paid in the shop (vouchers keep online payment).
      if (!bookingOnlinePaymentValue) {
        stripeIsEnabled = false;
        paypalIsEnabled = false;
        allowPayInPersonValue = true;
        setPrepaymentOff(true);
      }
      setStripeEnabled(stripeIsEnabled);
      setPaypalEnabled(paypalIsEnabled);
      setPaypalClientId(paypalClientIdValue);
      setAllowPayInPerson(allowPayInPersonValue);

      // Set default payment method based on what's enabled
      if (stripeIsEnabled) {
        setSelectedPaymentMethod('stripe');
      } else if (paypalIsEnabled) {
        setSelectedPaymentMethod('paypal');
      } else if (allowPayInPersonValue) {
        setSelectedPaymentMethod('in_person');
      }
    }
    setLoading(false);
  };

  // Load PayPal SDK when PayPal is selected and enabled
  useEffect(() => {
    if (paypalEnabled && paypalClientId && selectedPaymentMethod === 'paypal' && !paypalLoaded && !paypalLoadError) {
      loadPayPalScript();
    }
  }, [paypalEnabled, paypalClientId, selectedPaymentMethod]);

  const loadPayPalScript = () => {
    if (window.paypal) {
      setPaypalLoaded(true);
      return;
    }

    const script = document.createElement('script');
    script.src = `https://www.paypal.com/sdk/js?client-id=${paypalClientId}&currency=${currency}&intent=capture`;
    script.async = true;
    script.onload = () => {
      setPaypalLoaded(true);
    };
    script.onerror = () => {
      console.error('Failed to load PayPal SDK');
      setPaypalLoadError(true);
    };
    document.body.appendChild(script);
  };

  const resetPayPalAttempt = async () => {
    if (createdBookingId) {
      // Guests cannot update bookings directly; this frees only an unpaid online hold.
      const { error } = await supabase.rpc('release_payment_attempt', { p_booking_id: createdBookingId });
      if (error) console.error('Could not release the unpaid booking:', error);
    }
    attemptBookingIdRef.current = null;
    setPaypalErrorMessage(null);
    setCreatedBookingId(null);
  };

  const fetchSpecialistName = async () => {
    if (!bookingData.specialistId || !tenant.businessId) return;

    const { data } = await supabase
      .from('specialists')
      .select('name')
      .eq('id', bookingData.specialistId)
      .eq('business_id', tenant.businessId)
      .maybeSingle();

    if (data) {
      setSpecialistName(data.name);
    }
  };

  const handleApplyGiftCard = async () => {
    if (!giftCardCode.trim()) {
      setGiftCardError(t.enterGiftCardCode);
      return;
    }

    setIsValidatingGiftCard(true);
    setGiftCardError(null);

    try {
      const cleanCode = giftCardCode.trim().toUpperCase();

      const currentTotal = calculateTotalPrice();
      const currentDiscount = getTotalGiftCardAmount();
      const remainingToPay = Math.max(0, currentTotal - currentDiscount);

      if (remainingToPay <= 0) {
        setGiftCardError(t.alreadyFullyCovered);
        setIsValidatingGiftCard(false);
        return;
      }

      const { data: preview, error: previewError } = await supabase.rpc('preview_gift_card_for_booking', {
        p_business_id: tenant.businessId,
        p_code: cleanCode,
        p_service_id: bookingData.service.id,
        p_duration_id: bookingData.duration.id,
        p_remaining_total_cents: remainingToPay,
      });

      if (previewError || !preview) {
        setGiftCardError(previewError?.message || t.invalidGiftCard);
        return;
      }

      if (appliedGiftCards.some((card) => card.id === preview.id)) {
        setGiftCardError(t.giftCardAlreadyApplied);
        return;
      }

      if (
        preview.cardType === 'service_pass' &&
        appliedGiftCards.filter((card) => card.cardType === 'service_pass').length >= (bookingData.isPairBooking ? 2 : 1)
      ) {
        setGiftCardError(bookingData.isPairBooking
          ? t.bothUnitsCovered
          : t.passAlreadyApplied);
        return;
      }

      const newCard: AppliedGiftCard = {
        id: preview.id,
        code: preview.code,
        cardType: preview.cardType,
        amountUsedCents: preview.amountUsedCents,
        remainingBalanceCents: preview.remainingBalanceCents || 0,
        servicePassName: preview.servicePassName,
        remainingVisits: preview.remainingVisits,
        durationMinutes: preview.durationMinutes,
      };

      setAppliedGiftCards(normalizeAppliedCards([...appliedGiftCards, newCard]));
      setGiftCardCode('');
      setGiftCardError(null);
    } catch (err) {
      console.error('Error validating gift card:', err);
      setGiftCardError(t.giftCardValidationFailed);
    } finally {
      setIsValidatingGiftCard(false);
    }
  };

  const handleRemoveGiftCard = (cardId: string) => {
    setAppliedGiftCards(normalizeAppliedCards(appliedGiftCards.filter((card) => card.id !== cardId)));
  };

  const handleGiftCardKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleApplyGiftCard();
    }
  };


  const formatDate = (dateString: string, dateLocale = 'en-US') => {
    const date = new Date(dateString);
    return date.toLocaleDateString(dateLocale, {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const redeemGiftCardsForBooking = async (targetBookingId: string) => {
    const orderedCards = [...appliedGiftCards].sort((left, right) => (
      left.cardType === right.cardType ? 0 : left.cardType === 'service_pass' ? -1 : 1
    ));

    for (const giftCard of orderedCards) {
      const { error } = await supabase.rpc('redeem_gift_card_for_booking', {
        p_booking_id: targetBookingId,
        p_code: giftCard.code,
        p_requested_amount_cents: giftCard.cardType === 'value' ? giftCard.amountUsedCents : null,
      });

      if (error) {
        throw new Error(fillText(t.redeemFailed, { code: giftCard.code, message: error.message }));
      }
    }

    const { data: updatedBooking, error: bookingError } = await supabase
      .from('bookings')
      .select('gift_card_amount_cents, final_amount_cents')
      .eq('id', targetBookingId)
      .single();

    if (bookingError || !updatedBooking) {
      throw new Error(t.totalNotVerified);
    }

    return {
      giftCardAmountCents: Number(updatedBooking.gift_card_amount_cents || 0),
      finalAmountCents: Number(updatedBooking.final_amount_cents || 0),
    };
  };

  // A shop without online payment never asks for prepayment, not even after no-shows.
  const mustPrepay = repeatOffender && !prepaymentOff;

  const isOnlinePayment = (selectedPaymentMethod === 'stripe' && stripeEnabled)
    || (selectedPaymentMethod === 'paypal' && paypalEnabled);

  const handlePayment = async () => {
    setIsProcessing(true);

    try {
      if (!tenant.businessId) {
        console.error('Business ID is missing:', tenant);
        throw new Error(t.businessNotFound);
      }

      console.log('Creating booking with data:', {
        businessId: tenant.businessId,
        serviceId: bookingData.service.id,
        durationId: bookingData.duration.id,
        specialistId: bookingData.specialistId,
        date: bookingData.date,
        time: bookingData.time
      });

      const shouldUseStripe = selectedPaymentMethod === 'stripe' && stripeEnabled && finalPrice > 0;
      const shouldUsePayPal = selectedPaymentMethod === 'paypal' && paypalEnabled && finalPrice > 0;

      // For PayPal, we need to create the booking first and then the PayPal buttons handle the rest
      if (shouldUsePayPal) {
        console.log('Creating booking for PayPal payment...');
        // Public visitors may create but not read bookings (RLS), so the id is
        // generated here instead of reading the inserted row back.
        const createdBooking = { id: attemptBookingId() };
        const { error: bookingError } = await supabase
          .from('bookings')
          .insert({
            id: createdBooking.id,
            business_id: tenant.businessId,
            ...bookingAttribution(),
            service_id: bookingData.service.id,
            duration_id: bookingData.duration.id,
            specialist_id: bookingData.specialistId,
            booking_date: bookingData.date,
            start_time: bookingData.time,
            customer_name: bookingData.customerDetails.name,
            customer_email: bookingData.customerDetails.email,
            customer_phone: bookingData.customerDetails.phone,
            is_pair_booking: bookingData.isPairBooking,
            notes: bookingData.customerDetails.notes || null,
            ...marketingBookingFields(bookingData.customerDetails),
            payment_status: 'pending',
            status: 'pending',
            payment_method: 'paypal',
            gift_card_amount_cents: 0,
            final_amount_cents: totalPrice,
          });

        if (bookingError && !isAlreadySaved(bookingError)) {
          console.error('Booking creation error:', bookingError);
          throw new Error(describeBookingError(bookingError.message));
        }

        if (appliedGiftCards.length > 0) {
          await redeemGiftCardsForBooking(createdBooking.id);
        }

        // Add products
        if (bookingData.selectedProducts.length > 0) {
          const productInserts = bookingData.selectedProducts.map((sp) => ({
            booking_id: createdBooking.id,
            product_id: sp.product.id,
            quantity: sp.quantity,
            price_cents: sp.product.price_cents,
          }));
          await supabase.from('booking_products').insert(productInserts);
        }

        // Store booking ID for PayPal buttons
        setCreatedBookingId(createdBooking.id);
        setIsProcessing(false);
        return; // PayPal buttons will handle the rest
      }

      if (shouldUseStripe) {
        console.log('Creating booking for Stripe payment...');
        // Public visitors may create but not read bookings (RLS), so the id is
        // generated here instead of reading the inserted row back.
        const createdBooking = { id: attemptBookingId() };
        const { error: bookingError } = await supabase
          .from('bookings')
          .insert({
            id: createdBooking.id,
            business_id: tenant.businessId,
            ...bookingAttribution(),
            service_id: bookingData.service.id,
            duration_id: bookingData.duration.id,
            specialist_id: bookingData.specialistId,
            booking_date: bookingData.date,
            start_time: bookingData.time,
            customer_name: bookingData.customerDetails.name,
            customer_email: bookingData.customerDetails.email,
            customer_phone: bookingData.customerDetails.phone,
            is_pair_booking: bookingData.isPairBooking,
            notes: bookingData.customerDetails.notes || null,
            ...marketingBookingFields(bookingData.customerDetails),
            payment_status: 'pending',
            status: 'pending',
            payment_method: 'stripe',
            gift_card_amount_cents: 0,
            final_amount_cents: totalPrice,
          });

        if (bookingError && !isAlreadySaved(bookingError)) {
          console.error('Booking creation error:', bookingError);
          throw new Error(describeBookingError(bookingError.message));
        }

        console.log('Booking created successfully:', createdBooking);

        if (appliedGiftCards.length > 0) {
          console.log('Applying gift cards to booking...');
          await redeemGiftCardsForBooking(createdBooking.id);
        }

        if (bookingData.selectedProducts.length > 0) {
          console.log('Adding products to booking...');
          const productInserts = bookingData.selectedProducts.map((sp) => ({
            booking_id: createdBooking.id,
            product_id: sp.product.id,
            quantity: sp.quantity,
            price_cents: sp.product.price_cents,
          }));

          const { error: productsError } = await supabase.from('booking_products').insert(productInserts);
          if (productsError) {
            console.error('Error adding products:', productsError);
          }
        }

        const dateTime = `${formatDate(bookingData.date)} at ${bookingData.time}`;

        console.log('Creating Stripe checkout session...');
        const checkoutResponse = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-checkout-session`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              bookingId: createdBooking.id,
              customerEmail: bookingData.customerDetails.email,
              customerName: bookingData.customerDetails.name,
              amount: finalPrice / 100,
              serviceName: bookingData.service.name,
              specialistName: specialistName || 'Any Available Specialist',
              dateTime: dateTime,
            }),
          }
        );

        if (!checkoutResponse.ok) {
          const errorText = await checkoutResponse.text();
          console.error('Checkout session error:', errorText);
          let errorData;
          try {
            errorData = JSON.parse(errorText);
          } catch {
            errorData = { error: errorText };
          }
          throw new Error(errorData.error || t.checkoutFailed);
        }

        const { url } = await checkoutResponse.json();
        console.log('Redirecting to Stripe checkout:', url);
        window.location.href = url;
      } else {
        // Without an available online method the customer pays in the shop.
        const isPayingInPerson = !isOnlinePayment;

        console.log('Creating booking without Stripe (pay in person, gift card, or no payment required)...');
        // Public visitors may create but not read bookings (RLS), so the id is
        // generated here instead of reading the inserted row back.
        const data = { id: attemptBookingId() };
        const { error: error } = await supabase
          .from('bookings')
          .insert({
            id: data.id,
            business_id: tenant.businessId,
            ...bookingAttribution(),
            service_id: bookingData.service.id,
            duration_id: bookingData.duration.id,
            specialist_id: bookingData.specialistId,
            booking_date: bookingData.date,
            start_time: bookingData.time,
            customer_name: bookingData.customerDetails.name,
            customer_email: bookingData.customerDetails.email,
            customer_phone: bookingData.customerDetails.phone,
            is_pair_booking: bookingData.isPairBooking,
            notes: bookingData.customerDetails.notes || null,
            ...marketingBookingFields(bookingData.customerDetails),
            payment_status: 'pending',
            status: 'pending',
            payment_method: isPayingInPerson ? 'in_person' : 'none',
            gift_card_amount_cents: 0,
            final_amount_cents: totalPrice,
          });

        if (error && !isAlreadySaved(error)) {
          console.error('Booking creation error (pay in person):', error);
          throw new Error(describeBookingError(error.message));
        }

        console.log('Booking created successfully:', data);

        const redeemedTotals = appliedGiftCards.length > 0
          ? await redeemGiftCardsForBooking(data.id)
          : { giftCardAmountCents: 0, finalAmountCents: totalPrice };
        const actualFinalPrice = redeemedTotals.finalAmountCents;
        const actualFullyCovered = actualFinalPrice === 0;

        await supabase
          .from('bookings')
          .update({
            payment_status: actualFullyCovered ? 'completed' : (isPayingInPerson ? 'pending' : 'completed'),
            // Pay-in-shop bookings keep the status the shop's confirmation mode gave them.
            ...(isPayingInPerson && !actualFullyCovered ? {} : { status: 'confirmed' }),
          })
          .eq('id', data.id);

        // Persist add-ons before any card-guarantee redirect. The service pass
        // covers only the matching service unit, so add-ons must remain on the
        // booking and in the amount still due at the venue.
        if (bookingData.selectedProducts.length > 0) {
          console.log('Adding products to booking...');
          const productInserts = bookingData.selectedProducts.map((sp) => ({
            booking_id: data.id,
            product_id: sp.product.id,
            quantity: sp.quantity,
            price_cents: sp.product.price_cents,
          }));

          const { error: productsError } = await supabase.from('booking_products').insert(productInserts);
          if (productsError) {
            console.error('Error adding products:', productsError);
          }
        }

        // Card guarantee (Treatwell model): collect card without charging, used when the service
        // has a no-show fee configured and Stripe is connected.
        if (isPayingInPerson && noShowFeeCents > 0 && stripeEnabled && actualFinalPrice > 0) {
          const guaranteeRes = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-checkout-session`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
              },
              body: JSON.stringify({
                bookingId: data.id,
                cardOnly: true,
                cardGuaranteeConsent,
                cardGuaranteePolicyVersion: CARD_GUARANTEE_POLICY_VERSION,
                customerEmail: bookingData.customerDetails.email,
                customerName: bookingData.customerDetails.name,
                amount: 0,
                serviceName: bookingData.service.name,
                specialistName: specialistName || 'Any Available Specialist',
                dateTime: `${formatDate(bookingData.date)} at ${bookingData.time}`,
                businessId: tenant.businessId!,
              }),
            }
          );

          if (guaranteeRes.ok) {
            const { url } = await guaranteeRes.json();
            if (url) {
              window.location.href = url;
              return;
            }
          }
          console.warn('Card guarantee checkout unavailable; continuing with unpaid booking.');
        }

        // Confirmation / request-received emails are queued by the database (notification outbox).
        setBookingId(data.id);
        setIsAwaitingShop(needsShopConfirmation && isPayingInPerson && !actualFullyCovered);
        setIsComplete(true);
      }
    } catch (error: any) {
      console.error('Error creating booking:', error);
      const errorMessage = error?.message || t.unknownError;
      // A slot taken in the meantime is a normal situation, not a technical error.
      alert(errorMessage === t.slotTaken ? t.slotTaken : fillText(t.bookingFailedAlert, { message: errorMessage }));
    } finally {
      setIsProcessing(false);
    }
  };

  if (isComplete) {
    return (
      <div className="space-y-8">
        <div className="text-center py-8">
          <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-green-100 flex items-center justify-center">
            <Check className="w-10 h-10 text-green-600" />
          </div>
          <h2 className="text-3xl font-semibold tracking-tight text-custom-primary mb-3">
            {isAwaitingShop ? t.successRequestedTitle : t.successConfirmedTitle}
          </h2>
          <p className="text-custom-secondary leading-relaxed">
            {isAwaitingShop ? t.successRequestedText : t.successConfirmedText}
          </p>
          {sendsEmails && bookingData.customerDetails.email && (
            <p className="mt-2 text-custom-secondary leading-relaxed">
              {fillText(t.successEmailNote, { email: bookingData.customerDetails.email })}
            </p>
          )}
        </div>

        <div className="border border-stone-200 p-6 space-y-4 bg-stone-50">
          <h3 className="text-sm font-medium text-stone-700 uppercase tracking-wider mb-4">
            {t.bookingDetails}
          </h3>

          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-stone-600">{t.bookingIdLabel}</span>
              <span className="text-stone-800 font-medium">{bookingId?.slice(0, 8)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">{t.serviceLabel}</span>
              <span className="text-stone-800 font-medium">{bookingData.service.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">{t.durationLabel}</span>
              <span className="text-stone-800 font-medium">{fillText(t.durationMinutes, { minutes: bookingData.duration.duration_minutes })}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">{t.dateLabel}</span>
              <span className="text-stone-800 font-medium">{formatDate(bookingData.date, locale)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-stone-600">{t.timeLabel}</span>
              <span className="text-stone-800 font-medium">{bookingData.time}</span>
            </div>
            {bookingData.isPairBooking && (
              <div className="flex justify-between">
                <span className="text-stone-600">{t.typeLabel}</span>
                <span className="text-stone-800 font-medium">{t.couplesSession}</span>
              </div>
            )}
          </div>
        </div>

        <AccountCreationPrompt
          customerEmail={bookingData.customerDetails.email}
          customerName={bookingData.customerDetails.name}
          businessId={tenant.businessId!}
        />

        <div className="text-center text-sm text-stone-600 leading-relaxed">
          {t.arrivalNote}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="w-8 h-8 border-2 border-stone-300 border-t-stone-800 rounded-full animate-spin"></div>
      </div>
    );
  }

  const calculateTotalPrice = () => {
    let total = bookingData.duration.price_cents;

    if (bookingData.isPairBooking) {
      total *= 2;
    }

    bookingData.selectedProducts.forEach((sp) => {
      total += sp.product.price_cents * sp.quantity;
    });

    return total;
  };

  const getTotalGiftCardAmount = () => {
    return appliedGiftCards.reduce((sum, card) => sum + card.amountUsedCents, 0);
  };

  const calculateFinalPrice = () => {
    return Math.max(0, calculateTotalPrice() - getTotalGiftCardAmount());
  };

  const totalPrice = calculateTotalPrice();
  const finalPrice = calculateFinalPrice();
  const requiresCardGuaranteeConsent =
    selectedPaymentMethod === 'in_person' &&
    allowPayInPerson &&
    stripeEnabled &&
    noShowFeeCents > 0 &&
    finalPrice > 0;

  return (
    <div className="h-full flex flex-col">
      {/* Header */}
      <div className={`flex-shrink-0 mb-6 transform transition-all duration-500 ${isLoaded ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}>
        <button
          onClick={onBack}
          className="text-sm mb-4 inline-flex items-center transition-colors group"
          style={{ color: colors.textSecondary }}
          onMouseEnter={(e) => e.currentTarget.style.color = colors.textPrimary || '#171717'}
          onMouseLeave={(e) => e.currentTarget.style.color = colors.textSecondary || '#737373'}
          disabled={isProcessing}
        >
          <ChevronRight className="w-4 h-4 rotate-180 mr-1 group-hover:-translate-x-1 transition-transform" />
          {t.back}
        </button>
        <h2 className="text-3xl font-semibold mb-2 tracking-tight" style={{ color: colors.textPrimary }}>{content.title}</h2>
        <p className="text-lg" style={{ color: colors.textSecondary }}>{content.subtitle}</p>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 space-y-6 pb-6">
        <div className="space-y-4 rounded-[24px] border border-white/80 bg-white/[0.72] p-6 shadow-[0_18px_45px_-34px_rgba(28,25,23,0.45)] backdrop-blur-xl">
        <h3 className="text-sm font-medium text-stone-700 uppercase tracking-wider mb-4">
          {t.bookingSummary}
        </h3>

        <div className="space-y-3 text-sm">
          <div className="flex justify-between">
            <span className="text-stone-600">{t.serviceLabel}</span>
            <span className="text-stone-800 font-medium">{bookingData.service.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-600">{t.durationLabel}</span>
            <span className="text-stone-800 font-medium">{fillText(t.durationMinutes, { minutes: bookingData.duration.duration_minutes })}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-600">{t.dateLabel}</span>
            <span className="text-stone-800 font-medium">{formatDate(bookingData.date, locale)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-600">{t.timeLabel}</span>
            <span className="text-stone-800 font-medium">{bookingData.time}</span>
          </div>
          {bookingData.isPairBooking && (
            <div className="flex justify-between">
              <span className="text-stone-600">{t.typeLabel}</span>
              <span className="text-stone-800 font-medium">{t.couplesSession}</span>
            </div>
          )}
          <div className="flex justify-between">
            <span className="text-stone-600">{t.nameLabel}</span>
            <span className="text-stone-800 font-medium">{bookingData.customerDetails.name}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-600">{t.emailLabel}</span>
            <span className="text-stone-800 font-medium">{bookingData.customerDetails.email}</span>
          </div>

          {/* Add-Ons Section */}
          {bookingData.selectedProducts && bookingData.selectedProducts.length > 0 && (
            <div className="pt-3 mt-3 border-t border-stone-200">
              <p className="text-stone-600 mb-2 font-medium">{t.addOnsLabel}</p>
              <div className="space-y-2 pl-2">
                {bookingData.selectedProducts.map((item, index) => (
                  <div key={index} className="flex justify-between text-sm">
                    <span className="text-stone-600">
                      {item.product.name} {item.quantity > 1 && `×${item.quantity}`}
                    </span>
                    <span className="text-stone-800 font-medium">
                      {formatPrice(item.product.price_cents * item.quantity)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-3 mt-3 border-t border-stone-200">
            {appliedGiftCards.length > 0 ? (
              <div className="space-y-2">
                <div className="flex justify-between">
                  <span className="text-stone-600">{t.subtotalLabel}</span>
                  <span className="text-stone-800">{formatPrice(totalPrice)}</span>
                </div>
                {appliedGiftCards.map((card) => (
                  <div key={card.id} className="flex justify-between text-green-600 text-sm">
                    <span>{card.cardType === 'service_pass' ? card.servicePassName || t.servicePass : t.valueCard} ({card.code}):</span>
                    <span>-{formatPrice(card.amountUsedCents)}</span>
                  </div>
                ))}
                <div className="flex justify-between items-center pt-2 border-t border-stone-200">
                  <span className="text-stone-800 font-medium">{t.amountToPayLabel}</span>
                  <span className="text-xl font-medium text-stone-800">{formatPrice(finalPrice)}</span>
                </div>
              </div>
            ) : (
              <div className="flex justify-between items-center">
                <span className="text-stone-800 font-medium">{t.totalLabel}</span>
                <span className="text-xl font-medium text-stone-800">{formatPrice(totalPrice)}</span>
              </div>
            )}
          </div>
        </div>
      </div>

        <div className="overflow-hidden rounded-[24px] border border-white/80 bg-white/[0.68] shadow-[0_18px_45px_-34px_rgba(28,25,23,0.4)] backdrop-blur-xl">
          <button
            type="button"
            onClick={() => setShowGiftCardSection(!showGiftCardSection)}
            className="w-full p-6 flex items-center justify-between hover:bg-stone-100 transition-colors"
          >
            <div className="flex items-center space-x-3">
              <Gift className="w-5 h-5 text-stone-600" />
              <div className="text-left">
                <h3 className="text-sm font-medium text-stone-700">{t.giftCardQuestion}</h3>
                <p className="text-xs text-stone-500">{t.giftCardHint}</p>
              </div>
            </div>
            {showGiftCardSection ? (
              <ChevronUp className="w-5 h-5 text-stone-500" />
            ) : (
              <ChevronDown className="w-5 h-5 text-stone-500" />
            )}
          </button>

          {showGiftCardSection && (
            <div className="px-6 pb-6 space-y-4 border-t border-stone-200">
              <div className="space-y-3 pt-4">
                <div>
                  <label htmlFor="giftCardCode" className="block text-sm text-stone-600 mb-2">
                    {t.giftCardCodeLabel}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      id="giftCardCode"
                      value={giftCardCode}
                      onChange={(e) => setGiftCardCode(e.target.value.toUpperCase())}
                      onKeyPress={handleGiftCardKeyPress}
                      placeholder="GC-XXXX-XXXX-XXXX"
                      className="flex-1 px-4 py-2 border border-stone-300 focus:outline-none focus:ring-2 focus:ring-stone-400 text-stone-800"
                      disabled={isValidatingGiftCard}
                    />
                    <button
                      onClick={handleApplyGiftCard}
                      disabled={isValidatingGiftCard || !giftCardCode.trim()}
                      className="px-6 py-2 bg-stone-800 text-white hover:bg-stone-700 transition-colors disabled:bg-stone-400 disabled:cursor-not-allowed"
                    >
                      {isValidatingGiftCard ? t.validating : t.apply}
                    </button>
                  </div>
                </div>

                {giftCardError && (
                  <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded">
                    <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                    <p className="text-sm text-red-800">{giftCardError}</p>
                  </div>
                )}

                {appliedGiftCards.length > 0 && (
                  <div className="space-y-3 pt-2">
                    <h4 className="text-xs font-medium text-stone-700 uppercase tracking-wider">
                      {t.appliedCards}
                    </h4>
                    {appliedGiftCards.map((card) => (
                      <div
                        key={card.id}
                        className="flex items-center justify-between p-3 bg-green-50 border border-green-200 rounded"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-green-100 flex items-center justify-center">
                            <Check className="w-4 h-4 text-green-600" />
                          </div>
                          <div>
                            <p className="text-sm font-medium text-stone-800">{card.code}</p>
                            <p className="text-xs text-stone-600">
                              {card.cardType === 'service_pass' ? (
                                <>{card.servicePassName || t.servicePass} · {t.visitApplied}{card.remainingVisits !== undefined ? ` · ${fillText(t.visitsLeft, { count: card.remainingVisits })}` : ''}</>
                              ) : (
                                <>{fillText(t.appliedAmount, { amount: formatPrice(card.amountUsedCents) })}{card.remainingBalanceCents > 0 ? ` · ${fillText(t.remainingAmount, { amount: formatPrice(card.remainingBalanceCents) })}` : ''}</>
                              )}
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleRemoveGiftCard(card.id)}
                          className="p-2 text-stone-500 hover:text-red-600 transition-colors"
                          title={t.removeGiftCard}
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="rounded-xl border border-stone-200/80 bg-stone-100/70 p-3">
                  <p className="text-xs text-stone-600 leading-relaxed">
                    {t.giftCardInfo}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-[24px] border border-white/80 bg-white/[0.72] p-6 shadow-[0_18px_45px_-34px_rgba(28,25,23,0.45)] backdrop-blur-xl">
          <div className="flex items-center space-x-3 mb-4">
            <CreditCard className="w-5 h-5 text-stone-600" />
            <h3 className="text-sm font-medium text-stone-700">{t.paymentMethod}</h3>
          </div>

          {noShowFeeCents > 0 && (
            <div className="mb-4 rounded-2xl border border-stone-200/80 bg-stone-100/70 p-4 text-xs leading-relaxed text-stone-600">
              <span className="font-semibold text-stone-800">{t.policyTitle}</span> {fillText(t.policyText, { fee: formatPrice(noShowFeeCents), hours: lateCancelHours })}
            </div>
          )}

          {(stripeEnabled || paypalEnabled || allowPayInPerson) && finalPrice > 0 ? (
            <div className="space-y-3">
              {stripeEnabled && (
                <button
                  onClick={() => setSelectedPaymentMethod('stripe')}
                  disabled={createdBookingId !== null}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    selectedPaymentMethod === 'stripe'
                      ? 'border-stone-900 bg-stone-900/[0.04] shadow-sm'
                      : 'border-stone-200/90 bg-white/60 hover:border-stone-400'
                  } ${createdBookingId !== null ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CreditCard className="w-5 h-5 text-stone-600" />
                      <div>
                        <p className="font-medium text-stone-800">{t.payWithCard}</p>
                        <p className="text-xs text-stone-600">{t.payWithCardHint}</p>
                      </div>
                    </div>
                    {selectedPaymentMethod === 'stripe' && (
                      <Check className="h-5 w-5 text-stone-900" />
                    )}
                  </div>
                </button>
              )}

              {paypalEnabled && (
                <button
                  onClick={() => setSelectedPaymentMethod('paypal')}
                  disabled={createdBookingId !== null}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    selectedPaymentMethod === 'paypal'
                      ? 'border-stone-900 bg-stone-900/[0.04] shadow-sm'
                      : 'border-stone-200/90 bg-white/60 hover:border-stone-400'
                  } ${createdBookingId !== null ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Wallet className="h-5 w-5 text-stone-700" />
                      <div>
                        <p className="font-medium text-stone-800">{t.payWithPayPal}</p>
                        <p className="text-xs text-stone-600">{t.payWithPayPalHint}</p>
                      </div>
                    </div>
                    {selectedPaymentMethod === 'paypal' && (
                      <Check className="h-5 w-5 text-stone-900" />
                    )}
                  </div>
                </button>
              )}

              {mustPrepay && (
                <div className="w-full p-4 mb-3 border border-amber-200 bg-amber-50 rounded-lg text-left">
                  <p className="text-sm font-semibold text-amber-900">{t.prepaymentRequired}</p>
                  <p className="text-xs text-amber-800 mt-1 leading-relaxed">
                    {t.prepaymentText}
                  </p>
                </div>
              )}

              {allowPayInPerson && !mustPrepay && noShowFeeCents > 0 && stripeEnabled && (
                <button
                  onClick={() => setSelectedPaymentMethod('in_person')}
                  disabled={createdBookingId !== null}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    selectedPaymentMethod === 'in_person'
                      ? 'border-stone-900 bg-stone-900/[0.04] shadow-sm'
                      : 'border-stone-200/90 bg-white/60 hover:border-stone-400'
                  } ${createdBookingId !== null ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 text-stone-600">💳</div>
                      <div>
                        <p className="font-medium text-stone-800">{t.payInPersonSecured}</p>
                        <p className="text-xs text-stone-600">{fillText(t.payInPersonSecuredHint, { fee: formatPrice(noShowFeeCents), hours: lateCancelHours })}</p>
                      </div>
                    </div>
                    {selectedPaymentMethod === 'in_person' && (
                      <Check className="h-5 w-5 text-stone-900" />
                    )}
                  </div>
                </button>
              )}

              {allowPayInPerson && !mustPrepay && (noShowFeeCents === 0 || !stripeEnabled) && (
                <button
                  onClick={() => setSelectedPaymentMethod('in_person')}
                  disabled={createdBookingId !== null}
                  className={`w-full rounded-2xl border p-4 text-left transition-all ${
                    selectedPaymentMethod === 'in_person'
                      ? 'border-stone-900 bg-stone-900/[0.04] shadow-sm'
                      : 'border-stone-200/90 bg-white/60 hover:border-stone-400'
                  } ${createdBookingId !== null ? 'opacity-50 cursor-not-allowed' : ''}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-5 h-5 text-stone-600">💵</div>
                      <div>
                        <p className="font-medium text-stone-800">{t.payInPerson}</p>
                        <p className="text-xs text-stone-600">{t.payInPersonHint}</p>
                      </div>
                    </div>
                    {selectedPaymentMethod === 'in_person' && (
                      <Check className="h-5 w-5 text-stone-900" />
                    )}
                  </div>
                </button>
              )}
            </div>
          ) : (
            <p className="text-sm text-stone-600 leading-relaxed">
              {finalPrice === 0
                ? t.fullyCovered
                : t.payInShopNote}
            </p>
          )}

          {requiresCardGuaranteeConsent && (
            <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl border border-stone-300/80 bg-white/70 p-4 text-sm leading-6 text-stone-600">
              <input
                type="checkbox"
                checked={cardGuaranteeConsent}
                onChange={(event) => setCardGuaranteeConsent(event.target.checked)}
                className="mt-1 h-4 w-4 rounded border-stone-300 accent-stone-900"
              />
              <span>
                {t.consentPrefix}<strong className="font-semibold text-stone-900">{formatPrice(noShowFeeCents)}</strong>{fillText(t.consentSuffix, { hours: lateCancelHours })}
              </span>
            </label>
          )}

          {/* PayPal Buttons - Show when PayPal is selected and booking is created */}
          {selectedPaymentMethod === 'paypal' && paypalEnabled && createdBookingId && finalPrice > 0 && (
            <div className="mt-4 pt-4 border-t border-stone-200">
              {paypalLoadError ? (
                <div className="flex items-start gap-2 p-3 bg-red-50 border border-red-200 rounded">
                  <AlertCircle className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="text-sm text-red-800">
                    <p>{t.paypalLoadError}</p>
                    <button
                      onClick={async () => {
                        await resetPayPalAttempt();
                        setPaypalLoadError(false);
                      }}
                      className="mt-2 font-medium underline"
                    >
                      {t.tryAgain}
                    </button>
                  </div>
                </div>
              ) : !paypalLoaded ? (
                <div className="flex items-center gap-3 text-sm text-stone-600">
                  <div className="w-4 h-4 border-2 border-stone-300 border-t-stone-600 rounded-full animate-spin"></div>
                  {t.loadingPayPal}
                </div>
              ) : (
                <>
                  <p className="text-sm text-stone-600 mb-3">{t.completeWithPayPal}</p>
                  <PayPalButtonContainer
                    bookingId={createdBookingId}
                    businessId={tenant.businessId!}
                    amount={finalPrice / 100}
                    customerEmail={bookingData.customerDetails.email}
                    customerName={bookingData.customerDetails.name}
                    serviceName={bookingData.service.name}
                    specialistName={specialistName || 'Any Available Specialist'}
                    dateTime={`${formatDate(bookingData.date)} at ${bookingData.time}`}
                    onSuccess={(orderId) => {
                      console.log('PayPal payment successful:', orderId);
                      setPaypalErrorMessage(null);
                      setBookingId(createdBookingId);
                      setIsComplete(true);
                    }}
                    onError={(error) => {
                      // The booking stays; the guest can pay again on the same booking.
                      console.error('PayPal payment error:', error);
                      setPaypalErrorMessage(fillText(t.paymentFailed, { error }));
                    }}
                    onCancel={() => setPaypalErrorMessage(null)}
                  />
                  {paypalErrorMessage && (
                    <p role="alert" className="mt-3 text-sm text-red-700">{paypalErrorMessage}</p>
                  )}
                  <button
                    onClick={resetPayPalAttempt}
                    className="mt-3 text-xs text-stone-500 hover:text-stone-700 underline"
                  >
                    {t.cancelPayPal}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Footer - Sticky at bottom */}
      <div 
        className={`flex-shrink-0 space-y-4 pt-4 mt-auto transform transition-all duration-500 ${isLoaded ? 'translate-y-0 opacity-100' : 'translate-y-4 opacity-0'}`}
        style={{ 
          borderTopWidth: 1,
          borderTopColor: colors.border || '#e5e5e5',
        }}
      >
        {/* Hide the button when PayPal is selected and booking is created (PayPal buttons take over) */}
        {!(selectedPaymentMethod === 'paypal' && createdBookingId) && (
        <Button
          onClick={handlePayment}
          disabled={isProcessing || (requiresCardGuaranteeConsent && !cardGuaranteeConsent)}
          className="w-full h-14 text-base transition-all duration-300 group text-white disabled:opacity-50"
          size="lg"
          style={{
            background: !isProcessing && (!requiresCardGuaranteeConsent || cardGuaranteeConsent)
              ? primaryColor
              : '#9ca3af',
            boxShadow: !isProcessing && (!requiresCardGuaranteeConsent || cardGuaranteeConsent) ? `0 4px 14px -3px ${primaryColor}50` : 'none',
          }}
        >
          {isProcessing ? (
            <span className="flex items-center justify-center">
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-3"></div>
              {t.processing}
            </span>
          ) : finalPrice === 0 ? (
            <>
              {t.completeGiftCard}
              <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
            </>
          ) : !isOnlinePayment ? (
            <>
              {t.confirmPayInPerson}
              <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
            </>
          ) : (
            <>
              {fillText(t.confirmAndPay, { amount: formatPrice(finalPrice) })}
              <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
            </>
          )}
        </Button>
        )}

        <p className="text-xs text-center leading-relaxed" style={{ color: colors.textSecondary }}>
          {t.cancellationAgreement}
        </p>
      </div>
    </div>
  );
}

// PayPal Button Container Component
interface PayPalButtonContainerProps {
  bookingId: string;
  businessId: string;
  amount: number;
  customerEmail: string;
  customerName: string;
  serviceName: string;
  specialistName: string;
  dateTime: string;
  onSuccess: (orderId: string) => void;
  onError: (error: string) => void;
  onCancel: () => void;
}

/** A retried save hit the row the first try already wrote (same id). */
function isAlreadySaved(error: { code?: string; message?: string }): boolean {
  return error.code === '23505' && (error.message ?? '').includes('bookings_pkey');
}

function PayPalButtonContainer({
  bookingId,
  businessId,
  amount,
  customerEmail,
  customerName,
  serviceName,
  specialistName,
  dateTime,
  onSuccess,
  onError,
  onCancel,
}: PayPalButtonContainerProps) {
  const { t } = useBookingText(TEXT);
  // Latest props without re-rendering the buttons: rebuilding them while the PayPal
  // window is open kills the payment and shows the guest an error.
  const latest = useRef({ amount, customerEmail, customerName, serviceName, specialistName, dateTime, onSuccess, onError, onCancel, t });
  latest.current = { amount, customerEmail, customerName, serviceName, specialistName, dateTime, onSuccess, onError, onCancel, t };
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = containerRef.current;
    if (node && window.paypal) {
      // Clear any existing buttons
      node.innerHTML = '';
      
      window.paypal.Buttons({
        style: {
          layout: 'vertical',
          color: 'blue',
          shape: 'rect',
          label: 'paypal',
        },
        createOrder: async () => {
          try {
            const response = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-paypal-order`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  bookingId,
                  businessId,
                  amount: latest.current.amount,
                  customerEmail: latest.current.customerEmail,
                  customerName: latest.current.customerName,
                  serviceName: latest.current.serviceName,
                  specialistName: latest.current.specialistName,
                  dateTime: latest.current.dateTime,
                }),
              }
            );

            if (!response.ok) {
              const errorData = await response.json();
              throw new Error(errorData.error || latest.current.t.paypalCreateOrderFailed);
            }

            const { orderId } = await response.json();
            return orderId;
          } catch (error: any) {
            console.error('Error creating PayPal order:', error);
            latest.current.onError(error.message || latest.current.t.paypalCreateOrderFailed);
            throw error;
          }
        },
        onApprove: async (data: any) => {
          try {
            const response = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/capture-paypal-order`,
              {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  orderId: data.orderID,
                  businessId,
                }),
              }
            );

            if (!response.ok) {
              const errorData = await response.json();
              throw new Error(errorData.error || latest.current.t.paypalCaptureFailed);
            }

            const result = await response.json();
            if (result.success) {
              latest.current.onSuccess(data.orderID);
            } else {
              throw new Error(latest.current.t.paymentCaptureFailed);
            }
          } catch (error: any) {
            console.error('Error capturing PayPal order:', error);
            latest.current.onError(error.message || latest.current.t.completePaymentFailed);
          }
        },
        onError: (err: any) => {
          console.error('PayPal error:', err);
          latest.current.onError(latest.current.t.paypalGenericError);
        },
        onCancel: () => {
          console.log('PayPal payment cancelled');
          latest.current.onCancel();
        },
      }).render(node);
    }
    return () => {
      if (node) node.innerHTML = '';
    };
  }, [bookingId, businessId]);

  return <div ref={containerRef} />;
}

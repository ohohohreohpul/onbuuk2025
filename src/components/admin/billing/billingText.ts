import type { Translations } from '../../../lib/bookingLanguage';

type Keys =
  | 'freePlan' | 'zennoPlan' | 'customPlan' | 'upgrade' | 'onFree' | 'onZenno' | 'onCustom'
  | 'title' | 'subtitle' | 'current' | 'perMonth' | 'vatIncluded' | 'choose' | 'starting' | 'contact' | 'manage'
  | 'freeLine' | 'zennoLine' | 'customLine' | 'coupon' | 'couponPlaceholder'
  | 'fFreeTherapist' | 'fFreeServices' | 'fFreeBooking' | 'fFreeBadge'
  | 'fAllTherapists' | 'fAi' | 'fAiReplies' | 'fVouchers' | 'fDomain' | 'fNoBadge' | 'fSupport'
  | 'fCustomAll' | 'fCustomLocations' | 'fCustomReplies' | 'fCustomSetup'
  | 'upgradeSuccess' | 'upgradeCancelled' | 'paymentIssue' | 'failed'
  | 'aiTitle' | 'aiHint' | 'aiUsed' | 'aiExtra' | 'aiLeft' | 'aiEmpty' | 'aiFree' | 'buy' | 'buying' | 'replies'
  | 'packHint' | 'creditsSuccess' | 'creditsCancelled'
  | 'socialPlan' | 'onSocial' | 'socialLine' | 'chooseSocial' | 'switchedSocial' | 'switchedZenno'
  | 'fSocialAll' | 'fSocialDm' | 'fSocialComments' | 'fSocialAccounts'
  | 'trialTitle' | 'trialLead' | 'trialPoint1' | 'trialPoint2' | 'trialPoint3' | 'trialCta' | 'trialFinePrint'
  | 'subscribeTitle' | 'subscribeLead' | 'subscribeCta' | 'trialActivating' | 'trialStarted' | 'trialUntil' | 'chooseTrial' | 'logOut'
  | 'notInPlan' | 'planLimit' | 'noPlanTitle' | 'noPlanLead';

export const BILLING_TEXT: Translations<Record<Keys, string>> = {
  en: {
    notInPlan: 'Not included in your current plan.', planLimit: 'Your current plan has reached its limit here.',
    noPlanTitle: 'No active plan', noPlanLead: 'This account has no active plan yet, so the admin cannot open in the app.',
    trialTitle: 'Try Zenno free for 7 days', trialLead: 'Everything in the Zenno plan, from today. Your booking software books itself while you work.',
    trialPoint1: 'Unlimited therapists and treatments', trialPoint2: 'AI receptionist on WhatsApp, email and your website', trialPoint3: 'Cancel any time in the first 7 days and pay nothing',
    trialCta: 'Start 7-day free trial', trialFinePrint: '0 € today. Then {price} / month incl. VAT, unless you cancel before the trial ends.',
    subscribeTitle: 'Choose Zenno to continue', subscribeLead: 'Your free trial has ended. Pick up right where you left off.', subscribeCta: 'Continue with Zenno',
    trialActivating: 'Starting your trial…', trialStarted: 'Your 7-day free trial has started. Enjoy Zenno!', trialUntil: 'Free trial until {date}',
    chooseTrial: 'Start 7-day free trial', logOut: 'Log out',
    socialPlan: 'Zenno Social', onSocial: 'Zenno Social', socialLine: 'Your Instagram and Facebook book for you too.', chooseSocial: 'Upgrade to Zenno Social',
    switchedSocial: 'Done! Your shop is on Zenno Social. Connect Instagram and Facebook under Social.', switchedZenno: 'Done! Your shop is on the Zenno plan.',
    fSocialAll: 'Everything in Zenno', fSocialDm: 'Instagram and Facebook messages answered by your AI receptionist', fSocialComments: 'Comment-to-DM: a keyword in the comments sends the booking link', fSocialAccounts: '2 social accounts included',
    freePlan: 'Free', zennoPlan: 'Zenno', customPlan: 'Custom', upgrade: 'Upgrade',
    onFree: 'Free plan', onZenno: 'Zenno plan', onCustom: 'Custom plan',
    title: 'Your plan', subtitle: 'One plan with everything. For several locations or special needs we make you an offer.',
    current: 'Your plan', perMonth: '/ month', vatIncluded: 'incl. VAT', choose: 'Upgrade to Zenno', starting: 'Opening checkout…',
    contact: 'Write to us', manage: 'Invoices & payment method',
    freeLine: 'To get started.', zennoLine: 'Booking software that books itself.', customLine: 'Tailored to your business.',
    coupon: 'Coupon code (optional)', couponPlaceholder: 'Enter a code',
    fFreeTherapist: '1 therapist', fFreeServices: '5 treatments', fFreeBooking: 'Booking page, POS calendar, vouchers and payments', fFreeBadge: '"Powered by Zenno" on your booking page',
    fAllTherapists: 'Unlimited therapists and treatments', fAi: 'AI receptionist on WhatsApp, email and your website',
    fAiReplies: '1,000 AI replies every month', fVouchers: 'Vouchers, payments, no-show fees, cash book',
    fDomain: 'Your own domain', fNoBadge: 'No "Powered by Zenno"', fSupport: 'Help from a person',
    fCustomAll: 'Everything in Zenno', fCustomLocations: 'Several locations or teams', fCustomReplies: 'AI replies to fit your volume', fCustomSetup: 'Set-up and import done for you',
    upgradeSuccess: 'Thank you! Your shop is on the Zenno plan.', upgradeCancelled: 'Checkout was cancelled. Nothing was charged.',
    paymentIssue: 'Your last payment did not go through. Please update your payment method.', failed: 'Something went wrong. Please try again.',
    aiTitle: 'AI replies', aiHint: 'Each answer from your AI receptionist uses one reply. Your plan includes a monthly amount; extra replies never expire.',
    aiUsed: '{used} of {allowance} used this month', aiExtra: '+ {count} extra replies', aiLeft: '{count} replies left',
    aiEmpty: 'No replies left. The AI pauses and new messages wait for your team in the inbox.',
    aiFree: 'The AI receptionist is part of the Zenno plan.', buy: 'Buy', buying: 'Opening…', replies: '{count} replies',
    packHint: 'One-time payment. Used after your monthly replies.',
    creditsSuccess: 'Thank you! Your replies are added in a moment.', creditsCancelled: 'Purchase cancelled. Nothing was charged.',
  },
  de: {
    notInPlan: 'Nicht in Ihrem aktuellen Plan enthalten.', planLimit: 'Ihr aktueller Plan hat hier sein Limit erreicht.',
    noPlanTitle: 'Kein aktiver Plan', noPlanLead: 'Für dieses Konto ist noch kein Plan aktiv. Deshalb kann die Verwaltung in der App nicht geöffnet werden.',
    trialTitle: 'Zenno 7 Tage kostenlos testen', trialLead: 'Alles aus dem Zenno-Tarif, ab heute. Ihre Buchungssoftware bucht für Sie, während Sie arbeiten.',
    trialPoint1: 'Unbegrenzt Therapeut:innen und Behandlungen', trialPoint2: 'KI-Rezeption auf WhatsApp, per E-Mail und auf Ihrer Website', trialPoint3: 'In den ersten 7 Tagen jederzeit kündbar, ohne Kosten',
    trialCta: '7 Tage kostenlos testen', trialFinePrint: 'Heute 0 €. Danach {price} / Monat inkl. MwSt., wenn Sie nicht vor Ende des Tests kündigen.',
    subscribeTitle: 'Mit Zenno weitermachen', subscribeLead: 'Ihr kostenloser Test ist vorbei. Machen Sie genau dort weiter, wo Sie aufgehört haben.', subscribeCta: 'Mit Zenno weitermachen',
    trialActivating: 'Ihr Test wird gestartet…', trialStarted: 'Ihr 7-tägiger kostenloser Test läuft. Viel Freude mit Zenno!', trialUntil: 'Kostenloser Test bis {date}',
    chooseTrial: '7 Tage kostenlos testen', logOut: 'Abmelden',
    socialPlan: 'Zenno Social', onSocial: 'Zenno Social', socialLine: 'Auch Instagram und Facebook buchen für Sie.', chooseSocial: 'Zu Zenno Social wechseln',
    switchedSocial: 'Fertig! Ihr Shop ist jetzt auf Zenno Social. Verbinden Sie Instagram und Facebook unter Social.', switchedZenno: 'Fertig! Ihr Shop ist jetzt im Zenno-Tarif.',
    fSocialAll: 'Alles aus Zenno', fSocialDm: 'Instagram- und Facebook-Nachrichten beantwortet Ihre KI-Rezeption', fSocialComments: 'Kommentar-zu-DM: Ein Stichwort im Kommentar schickt den Buchungslink', fSocialAccounts: '2 Social-Konten inklusive',
    freePlan: 'Free', zennoPlan: 'Zenno', customPlan: 'Individuell', upgrade: 'Upgrade',
    onFree: 'Free-Tarif', onZenno: 'Zenno-Tarif', onCustom: 'Individueller Tarif',
    title: 'Ihr Tarif', subtitle: 'Ein Tarif mit allem. Für mehrere Standorte oder besondere Wünsche machen wir Ihnen ein Angebot.',
    current: 'Ihr Tarif', perMonth: '/ Monat', vatIncluded: 'inkl. MwSt.', choose: 'Auf Zenno upgraden', starting: 'Kasse wird geöffnet…',
    contact: 'Schreiben Sie uns', manage: 'Rechnungen & Zahlungsart',
    freeLine: 'Zum Start.', zennoLine: 'Buchungssoftware, die für Sie bucht.', customLine: 'Passend für Ihr Geschäft.',
    coupon: 'Gutscheincode (optional)', couponPlaceholder: 'Code eingeben',
    fFreeTherapist: '1 Therapeut:in', fFreeServices: '5 Behandlungen', fFreeBooking: 'Buchungsseite, POS-Kalender, Gutscheine und Zahlungen', fFreeBadge: '„Powered by Zenno“ auf Ihrer Buchungsseite',
    fAllTherapists: 'Unbegrenzt Therapeut:innen und Behandlungen', fAi: 'KI-Rezeption auf WhatsApp, per E-Mail und auf Ihrer Website',
    fAiReplies: '1.000 KI-Antworten jeden Monat', fVouchers: 'Gutscheine, Zahlungen, No-Show-Gebühren, Kassenbuch',
    fDomain: 'Eigene Domain', fNoBadge: 'Ohne „Powered by Zenno“', fSupport: 'Hilfe von einem Menschen',
    fCustomAll: 'Alles aus Zenno', fCustomLocations: 'Mehrere Standorte oder Teams', fCustomReplies: 'KI-Antworten passend zu Ihrem Bedarf', fCustomSetup: 'Einrichtung und Import übernehmen wir',
    upgradeSuccess: 'Danke! Ihr Laden ist jetzt im Zenno-Tarif.', upgradeCancelled: 'Bezahlung abgebrochen. Es wurde nichts berechnet.',
    paymentIssue: 'Ihre letzte Zahlung ist nicht durchgegangen. Bitte aktualisieren Sie Ihre Zahlungsart.', failed: 'Etwas ist schiefgelaufen. Bitte erneut versuchen.',
    aiTitle: 'KI-Antworten', aiHint: 'Jede Antwort Ihrer KI-Rezeption verbraucht eine Antwort. Ihr Tarif enthält ein Monatskontingent; zusätzliche Antworten verfallen nicht.',
    aiUsed: '{used} von {allowance} diesen Monat genutzt', aiExtra: '+ {count} zusätzliche Antworten', aiLeft: 'Noch {count} Antworten',
    aiEmpty: 'Keine Antworten mehr. Die KI pausiert, neue Nachrichten warten im Posteingang auf Ihr Team.',
    aiFree: 'Die KI-Rezeption ist Teil des Zenno-Tarifs.', buy: 'Kaufen', buying: 'Wird geöffnet…', replies: '{count} Antworten',
    packHint: 'Einmalzahlung. Wird nach Ihren Monatsantworten genutzt.',
    creditsSuccess: 'Danke! Ihre Antworten werden gleich gutgeschrieben.', creditsCancelled: 'Kauf abgebrochen. Es wurde nichts berechnet.',
  },
  th: {
    notInPlan: 'ไม่รวมอยู่ในแพ็กเกจปัจจุบันของคุณ', planLimit: 'แพ็กเกจปัจจุบันของคุณถึงขีดจำกัดแล้ว',
    noPlanTitle: 'ยังไม่มีแพ็กเกจที่ใช้งาน', noPlanLead: 'บัญชีนี้ยังไม่มีแพ็กเกจที่ใช้งานอยู่ จึงเปิดหน้าจัดการในแอปไม่ได้',
    trialTitle: 'ทดลองใช้ Zenno ฟรี 7 วัน', trialLead: 'ใช้ทุกอย่างในแพ็กเกจ Zenno ได้ตั้งแต่วันนี้ ระบบจองคิวที่จองให้คุณเองระหว่างที่คุณทำงาน',
    trialPoint1: 'พนักงานและบริการไม่จำกัด', trialPoint2: 'พนักงานต้อนรับ AI บน WhatsApp อีเมล และเว็บไซต์', trialPoint3: 'ยกเลิกได้ทุกเมื่อภายใน 7 วันแรกโดยไม่เสียค่าใช้จ่าย',
    trialCta: 'เริ่มทดลองใช้ฟรี 7 วัน', trialFinePrint: 'วันนี้ 0 € จากนั้น {price} / เดือน รวม VAT หากไม่ยกเลิกก่อนหมดช่วงทดลอง',
    subscribeTitle: 'เลือก Zenno เพื่อใช้งานต่อ', subscribeLead: 'ช่วงทดลองใช้ฟรีสิ้นสุดแล้ว ใช้งานต่อจากที่ค้างไว้ได้ทันที', subscribeCta: 'ใช้งาน Zenno ต่อ',
    trialActivating: 'กำลังเริ่มช่วงทดลอง…', trialStarted: 'เริ่มทดลองใช้ฟรี 7 วันแล้ว ขอให้สนุกกับ Zenno!', trialUntil: 'ทดลองใช้ฟรีถึง {date}',
    chooseTrial: 'เริ่มทดลองใช้ฟรี 7 วัน', logOut: 'ออกจากระบบ',
    socialPlan: 'Zenno Social', onSocial: 'Zenno Social', socialLine: 'ให้ Instagram และ Facebook จองคิวให้คุณด้วย', chooseSocial: 'อัปเกรดเป็น Zenno Social',
    switchedSocial: 'เรียบร้อย! ร้านของคุณใช้ Zenno Social แล้ว เชื่อมต่อ Instagram และ Facebook ได้ที่เมนู Social', switchedZenno: 'เรียบร้อย! ร้านของคุณใช้แพ็กเกจ Zenno แล้ว',
    fSocialAll: 'ทุกอย่างใน Zenno', fSocialDm: 'พนักงานต้อนรับ AI ตอบข้อความ Instagram และ Facebook', fSocialComments: 'คอมเมนต์เป็น DM: พิมพ์คำสำคัญในคอมเมนต์แล้วได้ลิงก์จองทันที', fSocialAccounts: 'รวมบัญชีโซเชียล 2 บัญชี',
    freePlan: 'ฟรี', zennoPlan: 'Zenno', customPlan: 'แบบกำหนดเอง', upgrade: 'อัปเกรด',
    onFree: 'แพ็กเกจฟรี', onZenno: 'แพ็กเกจ Zenno', onCustom: 'แพ็กเกจกำหนดเอง',
    title: 'แพ็กเกจของคุณ', subtitle: 'แพ็กเกจเดียวครบทุกอย่าง ถ้ามีหลายสาขาหรือต้องการเพิ่มเติม เราจะเสนอราคาให้',
    current: 'แพ็กเกจของคุณ', perMonth: '/ เดือน', vatIncluded: 'รวม VAT', choose: 'อัปเกรดเป็น Zenno', starting: 'กำลังเปิดหน้าชำระเงิน…',
    contact: 'ติดต่อเรา', manage: 'ใบแจ้งหนี้และวิธีชำระเงิน',
    freeLine: 'สำหรับเริ่มต้น', zennoLine: 'ซอฟต์แวร์จองคิวที่จองให้คุณเอง', customLine: 'ออกแบบให้เหมาะกับธุรกิจของคุณ',
    coupon: 'รหัสคูปอง (ไม่บังคับ)', couponPlaceholder: 'ใส่รหัส',
    fFreeTherapist: 'พนักงานบริการ 1 คน', fFreeServices: 'บริการ 5 รายการ', fFreeBooking: 'หน้าจอง ปฏิทิน POS บัตรของขวัญ และการชำระเงิน', fFreeBadge: 'แสดง "Powered by Zenno" บนหน้าจอง',
    fAllTherapists: 'พนักงานและบริการไม่จำกัด', fAi: 'พนักงานต้อนรับ AI บน WhatsApp อีเมล และเว็บไซต์',
    fAiReplies: 'คำตอบ AI 1,000 ครั้งทุกเดือน', fVouchers: 'บัตรของขวัญ การชำระเงิน ค่าปรับ no-show สมุดเงินสด',
    fDomain: 'โดเมนของร้านเอง', fNoBadge: 'ไม่มี "Powered by Zenno"', fSupport: 'ทีมงานช่วยเหลือโดยตรง',
    fCustomAll: 'ทุกอย่างใน Zenno', fCustomLocations: 'หลายสาขาหรือหลายทีม', fCustomReplies: 'คำตอบ AI ตามปริมาณที่ใช้', fCustomSetup: 'เราตั้งค่าและนำเข้าข้อมูลให้',
    upgradeSuccess: 'ขอบคุณค่ะ ร้านของคุณอยู่ในแพ็กเกจ Zenno แล้ว', upgradeCancelled: 'ยกเลิกการชำระเงินแล้ว ไม่มีการเรียกเก็บเงิน',
    paymentIssue: 'การชำระเงินครั้งล่าสุดไม่สำเร็จ กรุณาอัปเดตวิธีชำระเงิน', failed: 'เกิดข้อผิดพลาด กรุณาลองอีกครั้ง',
    aiTitle: 'คำตอบ AI', aiHint: 'ทุกคำตอบของพนักงานต้อนรับ AI ใช้ 1 คำตอบ แพ็กเกจรวมจำนวนรายเดือนไว้แล้ว คำตอบที่ซื้อเพิ่มไม่มีวันหมดอายุ',
    aiUsed: 'ใช้ไป {used} จาก {allowance} ในเดือนนี้', aiExtra: '+ คำตอบเพิ่มเติม {count}', aiLeft: 'เหลือ {count} คำตอบ',
    aiEmpty: 'คำตอบหมดแล้ว AI จะหยุดตอบ ข้อความใหม่จะรอทีมงานในกล่องข้อความ',
    aiFree: 'พนักงานต้อนรับ AI เป็นส่วนหนึ่งของแพ็กเกจ Zenno', buy: 'ซื้อ', buying: 'กำลังเปิด…', replies: '{count} คำตอบ',
    packHint: 'ชำระครั้งเดียว ใช้หลังจากคำตอบรายเดือนหมด',
    creditsSuccess: 'ขอบคุณค่ะ คำตอบจะถูกเพิ่มในอีกสักครู่', creditsCancelled: 'ยกเลิกการซื้อแล้ว ไม่มีการเรียกเก็บเงิน',
  },
};

export type BillingText = (typeof BILLING_TEXT)['en'];

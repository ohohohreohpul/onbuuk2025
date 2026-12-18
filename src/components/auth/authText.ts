import type { Translations } from '../../lib/bookingLanguage';
import { initialAdminLanguage } from '../../lib/adminLanguage';

/** Texts of the sign-in pages. Language: last admin choice on this device, else the browser's. */
export const AUTH_TEXT: Translations<{
  back: string; backShort: string; email: string; send: string; sending: string; remembered: string; signIn: string;
  forgotTitle: string; forgotHint: string; checkTitle: string; checkReset: string; checkMagic: string; checkNote: string; backToSignIn: string;
  sendFailed: string;
  signingIn: string; verifying: string; invalidTitle: string; invalidHint: string; requestNew: string;
  newTitle: string; newHint: string; newPassword: string; confirmPassword: string; tooShort: string; mismatch: string;
  save: string; saving: string; savedTitle: string; savedHint: string; saveFailed: string;
  loginTitle: string; loginHint: string; password: string; forgotLink: string; signingInBtn: string; useMagic: string; usePassword: string; sendMagic: string;
  noAccountYet: string; signUp: string; google: string; or: string; noAccount: string; badLogin: string; googleFailed: string; showPassword: string; hidePassword: string;
}> = {
  de: {
    back: 'Zurück zur Anmeldung', backShort: 'Zurück', email: 'E-Mail-Adresse', send: 'Link senden', sending: 'Wird gesendet…', remembered: 'Passwort wieder eingefallen?', signIn: 'Anmelden',
    forgotTitle: 'Passwort vergessen?', forgotHint: 'Gib deine E-Mail-Adresse ein. Wir senden dir einen Link, um ein neues Passwort festzulegen.',
    checkTitle: 'Schau in dein Postfach', checkReset: 'Wir haben einen Link an {email} gesendet. Damit legst du ein neues Passwort fest.',
    checkMagic: 'Wir haben einen Anmeldelink an {email} gesendet. Ein Klick darauf meldet dich an.', checkNote: 'Der Link ist 1 Stunde gültig. Nichts angekommen? Schau auch im Spam-Ordner nach.', backToSignIn: 'Zurück zur Anmeldung',
    sendFailed: 'Die E-Mail konnte nicht gesendet werden. Bitte versuche es erneut.',
    signingIn: 'Du wirst angemeldet…', verifying: 'Link wird geprüft…', invalidTitle: 'Dieser Link ist abgelaufen', invalidHint: 'Links gelten 1 Stunde und nur einmal. Fordere einfach einen neuen an.', requestNew: 'Neuen Link anfordern',
    newTitle: 'Neues Passwort', newHint: 'Wähle ein Passwort mit mindestens 8 Zeichen.', newPassword: 'Neues Passwort', confirmPassword: 'Passwort wiederholen', tooShort: 'Das Passwort braucht mindestens 8 Zeichen.', mismatch: 'Die beiden Passwörter stimmen nicht überein.',
    save: 'Passwort speichern', saving: 'Wird gespeichert…', savedTitle: 'Passwort gespeichert', savedHint: 'Du kannst dich jetzt mit dem neuen Passwort anmelden.', saveFailed: 'Das Passwort konnte nicht gespeichert werden. Bitte versuche es erneut.',
    loginTitle: 'Anmelden', loginHint: 'Willkommen zurück.', password: 'Passwort', forgotLink: 'Passwort vergessen?', signingInBtn: 'Anmeldung läuft…', useMagic: 'Lieber mit Link per E-Mail anmelden', usePassword: 'Lieber mit Passwort anmelden', sendMagic: 'Anmeldelink senden',
    noAccountYet: 'Noch kein Konto?', signUp: 'Registrieren', google: 'Mit Google fortfahren', or: 'oder', noAccount: 'Zu dieser E-Mail-Adresse gibt es kein aktives Konto.', badLogin: 'E-Mail oder Passwort stimmt nicht. Bitte erneut versuchen.', googleFailed: 'Anmeldung mit Google hat nicht geklappt. Bitte erneut versuchen.', showPassword: 'Passwort anzeigen', hidePassword: 'Passwort verbergen',
  },
  en: {
    back: 'Back to sign in', backShort: 'Back', email: 'Email address', send: 'Send link', sending: 'Sending…', remembered: 'Remembered your password?', signIn: 'Sign in',
    forgotTitle: 'Forgot your password?', forgotHint: "Enter your email address and we'll send you a link to set a new password.",
    checkTitle: 'Check your inbox', checkReset: 'We sent a link to {email}. Use it to set a new password.',
    checkMagic: 'We sent a sign-in link to {email}. One click signs you in.', checkNote: "The link is valid for 1 hour. Nothing arrived? Check your spam folder too.", backToSignIn: 'Back to sign in',
    sendFailed: 'The email could not be sent. Please try again.',
    signingIn: 'Signing you in…', verifying: 'Checking your link…', invalidTitle: 'This link has expired', invalidHint: 'Links work once and for 1 hour. Just request a new one.', requestNew: 'Request a new link',
    newTitle: 'New password', newHint: 'Choose a password with at least 8 characters.', newPassword: 'New password', confirmPassword: 'Repeat password', tooShort: 'The password needs at least 8 characters.', mismatch: 'The two passwords do not match.',
    save: 'Save password', saving: 'Saving…', savedTitle: 'Password saved', savedHint: 'You can now sign in with your new password.', saveFailed: 'The password could not be saved. Please try again.',
    loginTitle: 'Sign in', loginHint: 'Welcome back.', password: 'Password', forgotLink: 'Forgot password?', signingInBtn: 'Signing in…', useMagic: 'Sign in with an email link instead', usePassword: 'Sign in with password instead', sendMagic: 'Send sign-in link',
    noAccountYet: 'No account yet?', signUp: 'Sign up', google: 'Continue with Google', or: 'or', noAccount: 'There is no active account for this email address.', badLogin: 'Email or password is not right. Please try again.', googleFailed: 'Google sign-in did not work. Please try again.', showPassword: 'Show password', hidePassword: 'Hide password',
  },
  th: {
    back: 'กลับไปหน้าเข้าสู่ระบบ', backShort: 'กลับ', email: 'อีเมล', send: 'ส่งลิงก์', sending: 'กำลังส่ง…', remembered: 'นึกรหัสผ่านออกแล้ว?', signIn: 'เข้าสู่ระบบ',
    forgotTitle: 'ลืมรหัสผ่าน?', forgotHint: 'กรอกอีเมลของคุณ แล้วเราจะส่งลิงก์สำหรับตั้งรหัสผ่านใหม่ให้',
    checkTitle: 'ตรวจสอบกล่องอีเมล', checkReset: 'เราส่งลิงก์ไปที่ {email} แล้ว ใช้ลิงก์นี้ตั้งรหัสผ่านใหม่',
    checkMagic: 'เราส่งลิงก์เข้าสู่ระบบไปที่ {email} แล้ว คลิกครั้งเดียวก็เข้าสู่ระบบได้', checkNote: 'ลิงก์ใช้ได้ 1 ชั่วโมง ถ้ายังไม่ได้รับ ลองดูในโฟลเดอร์สแปมด้วย', backToSignIn: 'กลับไปหน้าเข้าสู่ระบบ',
    sendFailed: 'ส่งอีเมลไม่สำเร็จ กรุณาลองอีกครั้ง',
    signingIn: 'กำลังเข้าสู่ระบบ…', verifying: 'กำลังตรวจสอบลิงก์…', invalidTitle: 'ลิงก์นี้หมดอายุแล้ว', invalidHint: 'ลิงก์ใช้ได้ครั้งเดียวภายใน 1 ชั่วโมง ขอลิงก์ใหม่ได้เลย', requestNew: 'ขอลิงก์ใหม่',
    newTitle: 'รหัสผ่านใหม่', newHint: 'ตั้งรหัสผ่านอย่างน้อย 8 ตัวอักษร', newPassword: 'รหัสผ่านใหม่', confirmPassword: 'ยืนยันรหัสผ่าน', tooShort: 'รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร', mismatch: 'รหัสผ่านทั้งสองช่องไม่ตรงกัน',
    save: 'บันทึกรหัสผ่าน', saving: 'กำลังบันทึก…', savedTitle: 'บันทึกรหัสผ่านแล้ว', savedHint: 'ตอนนี้เข้าสู่ระบบด้วยรหัสผ่านใหม่ได้เลย', saveFailed: 'บันทึกรหัสผ่านไม่สำเร็จ กรุณาลองอีกครั้ง',
    loginTitle: 'เข้าสู่ระบบ', loginHint: 'ยินดีต้อนรับกลับมา', password: 'รหัสผ่าน', forgotLink: 'ลืมรหัสผ่าน?', signingInBtn: 'กำลังเข้าสู่ระบบ…', useMagic: 'เข้าสู่ระบบด้วยลิงก์ทางอีเมลแทน', usePassword: 'เข้าสู่ระบบด้วยรหัสผ่านแทน', sendMagic: 'ส่งลิงก์เข้าสู่ระบบ',
    noAccountYet: 'ยังไม่มีบัญชี?', signUp: 'สมัครใช้งาน', google: 'ดำเนินการต่อด้วย Google', or: 'หรือ', noAccount: 'ไม่พบบัญชีที่ใช้งานอยู่สำหรับอีเมลนี้', badLogin: 'อีเมลหรือรหัสผ่านไม่ถูกต้อง กรุณาลองอีกครั้ง', googleFailed: 'เข้าสู่ระบบด้วย Google ไม่สำเร็จ กรุณาลองอีกครั้ง', showPassword: 'แสดงรหัสผ่าน', hidePassword: 'ซ่อนรหัสผ่าน',
  },
};

export function authText() {
  return AUTH_TEXT[initialAdminLanguage()];
}

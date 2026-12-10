import type { Translations } from '../../lib/bookingLanguage';

const en = {
  email: 'Email',
  title: 'Your email sender',
  body: 'Login and booking emails go out from your own mailbox, under your name.',
  statusOn: 'Emails are sent from {address}.',
  statusOff: 'Not set up yet. Until then, login emails use a neutral standard sender.',
  fromEmail: 'Sending address',
  server: 'SMTP server',
  serverHint: 'Hostinger: smtp.hostinger.com · Strato: smtp.strato.de · Port 465 (SSL)',
  username: 'User name',
  password: 'Mailbox password',
  passwordKept: 'Stored. Leave empty to keep it.',
  invalidEmail: 'Enter a valid email address.',
  invalidServer: 'Enter a server like smtp.example.com.',
  passwordNeeded: 'Enter the mailbox password.',
  saveFailed: 'Could not save. Please try again.',
  cancel: 'Cancel',
  save: 'Save',
  saving: 'Saving…',
  close: 'Close',
};

type EmailSenderText = typeof en;

const de: EmailSenderText = {
  email: 'E-Mail',
  title: 'Dein E-Mail-Absender',
  body: 'Login- und Buchungs-E-Mails gehen von deinem eigenen Postfach raus, unter deinem Namen.',
  statusOn: 'E-Mails werden von {address} gesendet.',
  statusOff: 'Noch nicht eingerichtet. Bis dahin kommen Login-E-Mails von einem neutralen Standard-Absender.',
  fromEmail: 'Absender-Adresse',
  server: 'SMTP-Server',
  serverHint: 'Hostinger: smtp.hostinger.com · Strato: smtp.strato.de · Port 465 (SSL)',
  username: 'Benutzername',
  password: 'Postfach-Passwort',
  passwordKept: 'Gespeichert. Leer lassen, um es zu behalten.',
  invalidEmail: 'Gib eine gültige E-Mail-Adresse ein.',
  invalidServer: 'Gib einen Server wie smtp.example.com ein.',
  passwordNeeded: 'Gib das Postfach-Passwort ein.',
  saveFailed: 'Speichern fehlgeschlagen. Bitte versuch es noch einmal.',
  cancel: 'Abbrechen',
  save: 'Speichern',
  saving: 'Speichert…',
  close: 'Schließen',
};

const th: EmailSenderText = {
  email: 'อีเมล',
  title: 'ผู้ส่งอีเมลของคุณ',
  body: 'อีเมลเข้าสู่ระบบและอีเมลการจองจะส่งจากกล่องจดหมายของคุณเอง ในชื่อของคุณ',
  statusOn: 'อีเมลส่งจาก {address}',
  statusOff: 'ยังไม่ได้ตั้งค่า ระหว่างนี้อีเมลเข้าสู่ระบบจะใช้ผู้ส่งมาตรฐานแบบกลาง',
  fromEmail: 'อีเมลผู้ส่ง',
  server: 'เซิร์ฟเวอร์ SMTP',
  serverHint: 'Hostinger: smtp.hostinger.com · Strato: smtp.strato.de · พอร์ต 465 (SSL)',
  username: 'ชื่อผู้ใช้',
  password: 'รหัสผ่านกล่องจดหมาย',
  passwordKept: 'บันทึกแล้ว เว้นว่างไว้เพื่อใช้รหัสเดิม',
  invalidEmail: 'กรอกอีเมลให้ถูกต้อง',
  invalidServer: 'กรอกเซิร์ฟเวอร์ เช่น smtp.example.com',
  passwordNeeded: 'กรอกรหัสผ่านกล่องจดหมาย',
  saveFailed: 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง',
  cancel: 'ยกเลิก',
  save: 'บันทึก',
  saving: 'กำลังบันทึก…',
  close: 'ปิด',
};

export const EMAIL_SENDER_TEXT: Translations<EmailSenderText> = { en, de, th };

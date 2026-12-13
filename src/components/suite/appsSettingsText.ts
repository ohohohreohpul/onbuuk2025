import type { Translations } from '../../lib/bookingLanguage';

type AppsSettingsText = Record<
  'title' | 'intro' | 'on' | 'off' | 'always' | 'edit' | 'save' | 'saving' | 'cancel' | 'switchLabel'
  | 'offNote' | 'coreNote' | 'readOnly' | 'saveError' | 'loadError',
  string
>;

export const APPS_SETTINGS_TEXT: Translations<AppsSettingsText> = {
  de: {
    title: 'Apps',
    intro: 'Schalten Sie Apps ein oder aus. Ausgeschaltete Apps verschwinden aus dem App-Menü und den Einstellungen – Ihre Daten bleiben erhalten.',
    on: 'An', off: 'Aus', always: 'Immer an', edit: 'Bearbeiten', save: 'Speichern', saving: 'Speichert …', cancel: 'Abbrechen',
    switchLabel: 'App eingeschaltet',
    offNote: 'Ausgeschaltet: Die App ist nicht mehr im Menü. Sie können sie jederzeit wieder einschalten.',
    coreNote: 'Das ist die Haupt-App und bleibt immer an.',
    readOnly: 'Nur Inhaber und Admins können Apps ändern.',
    saveError: 'Speichern hat nicht geklappt. Bitte versuchen Sie es erneut.',
    loadError: 'Die Apps konnten nicht geladen werden. Bitte laden Sie die Seite neu.',
  },
  en: {
    title: 'Apps',
    intro: 'Turn apps on or off. Apps you turn off disappear from the app menu and settings – your data is kept.',
    on: 'On', off: 'Off', always: 'Always on', edit: 'Edit', save: 'Save', saving: 'Saving…', cancel: 'Cancel',
    switchLabel: 'App turned on',
    offNote: 'Turned off: the app is no longer in the menu. You can turn it back on any time.',
    coreNote: 'This is the main app and always stays on.',
    readOnly: 'Only owners and admins can change apps.',
    saveError: 'Saving did not work. Please try again.',
    loadError: 'The apps could not be loaded. Please reload the page.',
  },
  th: {
    title: 'แอป',
    intro: 'เปิดหรือปิดแอป แอปที่ปิดจะหายไปจากเมนูแอปและการตั้งค่า ข้อมูลของคุณยังอยู่ครบ',
    on: 'เปิด', off: 'ปิด', always: 'เปิดตลอด', edit: 'แก้ไข', save: 'บันทึก', saving: 'กำลังบันทึก…', cancel: 'ยกเลิก',
    switchLabel: 'เปิดใช้แอป',
    offNote: 'ปิดอยู่: แอปจะไม่อยู่ในเมนู คุณเปิดกลับได้ทุกเมื่อ',
    coreNote: 'นี่คือแอปหลักและเปิดอยู่เสมอ',
    readOnly: 'เฉพาะเจ้าของและผู้ดูแลเท่านั้นที่เปลี่ยนแอปได้',
    saveError: 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง',
    loadError: 'โหลดแอปไม่ได้ กรุณาโหลดหน้าใหม่',
  },
};

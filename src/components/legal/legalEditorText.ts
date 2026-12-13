import type { Translations } from '../../lib/bookingLanguage';

type LegalEditorText = Record<
  | 'editorHint' | 'fromTemplate' | 'templateConfirm' | 'saveDraft' | 'saveAndPublish' | 'saving' | 'publishVersion'
  | 'unpublish' | 'cancel' | 'close' | 'saveError' | 'publishError' | 'emptyError' | 'publicUrl' | 'copyLink'
  | 'copyText' | 'copyHtml' | 'copied' | 'copyError' | 'history' | 'live' | 'edited' | 'template' | 'preview' | 'editText',
  string
>;

export const LEGAL_EDITOR_TEXT: Translations<LegalEditorText> = {
  de: {
    editorHint: '„## “ am Zeilenanfang macht eine Überschrift, eine Leerzeile beginnt einen neuen Absatz.',
    fromTemplate: 'Aus Vorlage neu erstellen',
    templateConfirm: 'Ihre Änderungen im Textfeld werden durch die Vorlage ersetzt. Fortfahren?',
    saveDraft: 'Als Entwurf speichern', saveAndPublish: 'Speichern & veröffentlichen', saving: 'Speichert …',
    publishVersion: 'Diese Version veröffentlichen', unpublish: 'Offline nehmen',
    cancel: 'Abbrechen', close: 'Schließen',
    saveError: 'Speichern hat nicht geklappt. Bitte versuchen Sie es erneut.',
    publishError: 'Veröffentlichen hat nicht geklappt. Bitte versuchen Sie es erneut.',
    emptyError: 'Der Text ist leer.',
    publicUrl: 'Öffentliche Adresse', copyLink: 'Link kopieren', copyText: 'Text kopieren', copyHtml: 'HTML kopieren',
    copied: 'Kopiert', copyError: 'Kopieren hat nicht geklappt.',
    history: 'Versionen', live: 'live', edited: 'bearbeitet', template: 'Vorlage', preview: 'Vorschau', editText: 'Text bearbeiten',
  },
  en: {
    editorHint: '"## " at the start of a line makes a heading; an empty line starts a new paragraph.',
    fromTemplate: 'Recreate from template',
    templateConfirm: 'Your changes in the text box will be replaced by the template. Continue?',
    saveDraft: 'Save as draft', saveAndPublish: 'Save & publish', saving: 'Saving…',
    publishVersion: 'Publish this version', unpublish: 'Take offline',
    cancel: 'Cancel', close: 'Close',
    saveError: 'Saving did not work. Please try again.',
    publishError: 'Publishing did not work. Please try again.',
    emptyError: 'The text is empty.',
    publicUrl: 'Public address', copyLink: 'Copy link', copyText: 'Copy text', copyHtml: 'Copy HTML',
    copied: 'Copied', copyError: 'Copying did not work.',
    history: 'Versions', live: 'live', edited: 'edited', template: 'template', preview: 'Preview', editText: 'Edit text',
  },
  th: {
    editorHint: '"## " ที่ต้นบรรทัดคือหัวข้อ บรรทัดว่างคือย่อหน้าใหม่',
    fromTemplate: 'สร้างใหม่จากแม่แบบ',
    templateConfirm: 'การแก้ไขในช่องข้อความจะถูกแทนที่ด้วยแม่แบบ ดำเนินการต่อหรือไม่?',
    saveDraft: 'บันทึกเป็นฉบับร่าง', saveAndPublish: 'บันทึกและเผยแพร่', saving: 'กำลังบันทึก…',
    publishVersion: 'เผยแพร่เวอร์ชันนี้', unpublish: 'หยุดเผยแพร่',
    cancel: 'ยกเลิก', close: 'ปิด',
    saveError: 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง',
    publishError: 'เผยแพร่ไม่สำเร็จ กรุณาลองอีกครั้ง',
    emptyError: 'ข้อความว่างเปล่า',
    publicUrl: 'ลิงก์สาธารณะ', copyLink: 'คัดลอกลิงก์', copyText: 'คัดลอกข้อความ', copyHtml: 'คัดลอก HTML',
    copied: 'คัดลอกแล้ว', copyError: 'คัดลอกไม่สำเร็จ',
    history: 'เวอร์ชัน', live: 'เผยแพร่', edited: 'แก้ไขแล้ว', template: 'แม่แบบ', preview: 'ตัวอย่าง', editText: 'แก้ไขข้อความ',
  },
};

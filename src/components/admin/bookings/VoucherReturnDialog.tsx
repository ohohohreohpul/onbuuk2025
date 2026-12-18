import { useState } from 'react';
import { createPortal } from 'react-dom';
import { Gift, X } from 'lucide-react';
import { useAdminText } from '../../../lib/adminLanguage';
import { fillText, type Translations } from '../../../lib/bookingLanguage';
import { ADMIN_INPUT, ADMIN_MODAL, ADMIN_MODAL_BACKDROP, ADMIN_PRIMARY_BUTTON, ADMIN_TERTIARY_BUTTON } from '../adminUi';

const REASONS = ['inTime', 'emergency', 'goodwill', 'other'] as const;
type ReasonKey = typeof REASONS[number];

const TEXT: Translations<{
  title: string; body: string; inTime: string; emergency: string; goodwill: string; other: string;
  notePlaceholder: string; confirm: string; saving: string; cancel: string; close: string;
}> = {
  en: {
    title: 'Give voucher {code} back?', body: 'The value is usable again until the original expiry date. The customer gets a short email.',
    inTime: 'Cancelled in time', emergency: 'Emergency', goodwill: 'Goodwill', other: 'Other',
    notePlaceholder: 'Note (optional)', confirm: 'Give back', saving: 'Saving…', cancel: 'Cancel', close: 'Close',
  },
  de: {
    title: 'Gutschein {code} zurückgeben?', body: 'Der Wert ist danach wieder nutzbar bis zum ursprünglichen Ablaufdatum. Die Kundin bzw. der Kunde bekommt eine kurze E-Mail.',
    inTime: 'Rechtzeitig abgesagt', emergency: 'Notfall', goodwill: 'Kulanz', other: 'Sonstiges',
    notePlaceholder: 'Notiz (optional)', confirm: 'Zurückgeben', saving: 'Wird gespeichert…', cancel: 'Abbrechen', close: 'Schließen',
  },
  th: {
    title: 'คืนบัตรกำนัล {code}?', body: 'มูลค่าจะใช้ได้อีกครั้งจนถึงวันหมดอายุเดิม ลูกค้าจะได้รับอีเมลแจ้งสั้น ๆ',
    inTime: 'ยกเลิกล่วงหน้า', emergency: 'เหตุฉุกเฉิน', goodwill: 'น้ำใจจากร้าน', other: 'อื่น ๆ',
    notePlaceholder: 'หมายเหตุ (ไม่บังคับ)', confirm: 'คืนบัตร', saving: 'กำลังบันทึก…', cancel: 'ยกเลิก', close: 'ปิด',
  },
};

interface VoucherReturnDialogProps {
  code: string;
  busy: boolean;
  onCancel: () => void;
  /** Reason text as stored in the voucher history. */
  onConfirm: (reason: string) => void;
}

/** Asks why a voucher is given back: one tap on a reason, an optional note. */
export default function VoucherReturnDialog({ code, busy, onCancel, onConfirm }: VoucherReturnDialogProps) {
  const { t } = useAdminText(TEXT);
  const [reason, setReason] = useState<ReasonKey>('inTime');
  const [note, setNote] = useState('');

  const submit = () => {
    const text = [t[reason], note.trim()].filter(Boolean).join(' – ');
    onConfirm(text);
  };

  return createPortal(
    <div className={ADMIN_MODAL_BACKDROP} role="dialog" aria-modal="true" aria-labelledby="voucher-return-title">
      <div className={`${ADMIN_MODAL} max-w-md`}>
        <header className="flex items-start justify-between gap-4 px-6 pt-6">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F0EDE8] text-stone-700"><Gift className="h-4 w-4" aria-hidden="true" /></span>
            <div>
              <h2 id="voucher-return-title" className="text-lg font-semibold text-[#1A1714]">{fillText(t.title, { code })}</h2>
              <p className="mt-1 text-sm text-stone-500">{t.body}</p>
            </div>
          </div>
          <button type="button" onClick={onCancel} aria-label={t.close} className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-900/[0.05] hover:text-stone-700"><X className="h-5 w-5" /></button>
        </header>
        <div className="space-y-4 p-6">
          <div className="flex flex-wrap gap-2" role="radiogroup">
            {REASONS.map((key) => (
              <button
                key={key}
                type="button"
                role="radio"
                aria-checked={reason === key}
                onClick={() => setReason(key)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1A1714]/30 ${
                  reason === key ? 'bg-[#1A1714] text-white' : 'bg-stone-900/[0.05] text-stone-700 hover:bg-stone-900/[0.09]'
                }`}
              >
                {t[key]}
              </button>
            ))}
          </div>
          <input
            type="text"
            value={note}
            maxLength={200}
            onChange={(event) => setNote(event.target.value)}
            placeholder={t.notePlaceholder}
            aria-label={t.notePlaceholder}
            className={ADMIN_INPUT}
          />
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onCancel} className={ADMIN_TERTIARY_BUTTON}>{t.cancel}</button>
            <button type="button" onClick={submit} disabled={busy} className={ADMIN_PRIMARY_BUTTON}>{busy ? t.saving : t.confirm}</button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

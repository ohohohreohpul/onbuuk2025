import { useEffect, useState } from 'react';
import { Loader2, Trash2 } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { fillText, type Translations } from '../../lib/bookingLanguage';
import { loadDeletionRequestedAt, requestAccountDeletion } from './accountDeletion';

const TEXT: Translations<{
  title: string; body: string; start: string; confirmTitle: string; confirmBody: string; reasonLabel: string;
  confirm: string; cancel: string; sending: string; requested: string; failed: string;
}> = {
  en: {
    title: 'Delete account',
    body: 'Ask us to delete your login and personal data. We complete it within 30 days.',
    start: 'Delete account…',
    confirmTitle: 'Delete your account?',
    confirmBody: 'Your login and personal data are removed within 30 days. Booking and invoice records your business must keep by law stay stored for that period. This cannot be undone.',
    reasonLabel: 'Reason (optional)',
    confirm: 'Yes, delete my account', cancel: 'Cancel', sending: 'Sending…',
    requested: 'Deletion requested on {date}. We complete it within 30 days and confirm by email.',
    failed: 'The request could not be sent. Please try again.',
  },
  de: {
    title: 'Konto löschen',
    body: 'Lassen Sie Ihr Login und Ihre persönlichen Daten löschen. Wir erledigen das innerhalb von 30 Tagen.',
    start: 'Konto löschen…',
    confirmTitle: 'Konto wirklich löschen?',
    confirmBody: 'Ihr Login und Ihre persönlichen Daten werden innerhalb von 30 Tagen gelöscht. Buchungs- und Rechnungsdaten, die Ihr Betrieb gesetzlich aufbewahren muss, bleiben für diese Frist gespeichert. Das lässt sich nicht rückgängig machen.',
    reasonLabel: 'Grund (freiwillig)',
    confirm: 'Ja, Konto löschen', cancel: 'Abbrechen', sending: 'Wird gesendet…',
    requested: 'Löschung am {date} beantragt. Wir erledigen sie innerhalb von 30 Tagen und bestätigen per E-Mail.',
    failed: 'Die Anfrage konnte nicht gesendet werden. Bitte versuchen Sie es erneut.',
  },
  th: {
    title: 'ลบบัญชี',
    body: 'ขอให้เราลบข้อมูลเข้าสู่ระบบและข้อมูลส่วนตัวของคุณ เราจะดำเนินการภายใน 30 วัน',
    start: 'ลบบัญชี…',
    confirmTitle: 'ต้องการลบบัญชีใช่ไหม',
    confirmBody: 'ข้อมูลเข้าสู่ระบบและข้อมูลส่วนตัวของคุณจะถูกลบภายใน 30 วัน ข้อมูลการจองและใบแจ้งหนี้ที่ร้านต้องเก็บตามกฎหมายจะถูกเก็บไว้ตามระยะเวลานั้น การลบนี้ย้อนกลับไม่ได้',
    reasonLabel: 'เหตุผล (ไม่บังคับ)',
    confirm: 'ใช่ ลบบัญชีของฉัน', cancel: 'ยกเลิก', sending: 'กำลังส่ง…',
    requested: 'ขอลบบัญชีเมื่อ {date} เราจะดำเนินการภายใน 30 วันและยืนยันทางอีเมล',
    failed: 'ส่งคำขอไม่สำเร็จ กรุณาลองอีกครั้ง',
  },
};

const BUTTON = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium transition disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2';

/** "Delete account" for any signed-in user (App Store 5.1.1(v)): a request the team completes. */
export default function DeleteAccountSection() {
  const { t, locale } = useAdminText(TEXT);
  const [requestedAt, setRequestedAt] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [reason, setReason] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let isCancelled = false;
    loadDeletionRequestedAt()
      .then((at) => { if (!isCancelled) setRequestedAt(at); })
      .catch(() => undefined); // The button still works; it answers with the date.
    return () => { isCancelled = true; };
  }, []);

  const submit = async () => {
    setIsBusy(true);
    setError('');
    try {
      setRequestedAt(await requestAccountDeletion(reason));
      setIsConfirming(false);
    } catch {
      setError(t.failed);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <section aria-labelledby="delete-account-title" className="rounded-2xl border border-red-200/70 bg-red-50/40 p-5">
      <h3 id="delete-account-title" className="flex items-center gap-2 text-lg font-medium text-stone-800">
        <Trash2 className="h-5 w-5 text-red-700" aria-hidden="true" />{t.title}
      </h3>
      {requestedAt ? (
        <p role="status" className="mt-2 text-sm text-stone-700">
          {fillText(t.requested, { date: new Date(requestedAt).toLocaleDateString(locale) })}
        </p>
      ) : (
        <>
          <p className="mt-2 text-sm text-stone-600">{t.body}</p>
          {!isConfirming ? (
            <button type="button" onClick={() => setIsConfirming(true)} className={`${BUTTON} mt-4 border border-red-300 bg-white text-red-700 hover:border-red-400 focus-visible:outline-red-700`}>
              {t.start}
            </button>
          ) : (
            <div className="mt-4 space-y-4 rounded-xl bg-white p-4 ring-1 ring-red-200">
              <p className="font-medium text-stone-800">{t.confirmTitle}</p>
              <p className="text-sm text-stone-600">{t.confirmBody}</p>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium text-stone-700">{t.reasonLabel}</span>
                <textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} rows={2}
                  className="w-full rounded-xl border border-stone-200 px-3 py-2 text-base focus:border-stone-800 focus:outline-none" />
              </label>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              <div className="flex flex-wrap gap-3">
                <button type="button" onClick={submit} disabled={isBusy} className={`${BUTTON} bg-red-700 text-white hover:bg-red-800 focus-visible:outline-red-700`}>
                  {isBusy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {isBusy ? t.sending : t.confirm}
                </button>
                <button type="button" onClick={() => setIsConfirming(false)} disabled={isBusy} className={`${BUTTON} border border-stone-200 bg-white text-stone-700 hover:border-stone-300 focus-visible:outline-stone-800`}>
                  {t.cancel}
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

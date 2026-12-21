import { useState } from 'react';
import { Banknote, CreditCard, Gift, Loader2, Ticket } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useCurrency } from '../../../lib/currencyContext';
import { useAdminText } from '../../../lib/adminLanguage';
import { fillText, type Translations } from '../../../lib/bookingLanguage';
import { toast } from '@/hooks/use-toast';
import { ToastAction } from '@/components/ui/toast';

const UNDO_VISIBLE_MS = 10000;

const TEXT: Translations<{
  cash: string; card: string; voucher: string; paper: string; paperNumber: string; paperSave: string; paperUsed: string; notInSystem: string;
  other: string; code: string; redeem: string; cancel: string; fromVoucher: string; amountInvalid: string; restOpen: string;
  open: string; failed: string; voucherFailed: string; paid: string; saved: string; undo: string; undone: string; undoFailed: string;
}> = {
  en: {
    cash: 'Cash', card: 'Card', voucher: 'Gift card', paper: 'Paper voucher (shop)', paperNumber: 'Voucher number, e.g. TS60-100', paperSave: 'Record as paid', paperUsed: 'Voucher {code} was already used on {date}.', notInSystem: 'Not in the system. A paper voucher sold in the shop? Use “Paper voucher (shop)”.', other: 'Other / split…', code: 'Gift card code', redeem: 'Redeem', cancel: 'Back', fromVoucher: 'Amount from gift card', amountInvalid: 'Enter an amount between 0.01 and {max}.', restOpen: '{used} taken from the gift card. {rest} still open: choose cash or card.',
    open: '{amount} still open', failed: 'Could not save. Please try again.', voucherFailed: 'Gift card not accepted: {reason}', paid: 'Paid',
    saved: '{method} · {amount} saved', undo: 'Undo', undone: 'Payment taken back.', undoFailed: 'Could not undo: {reason}',
  },
  de: {
    cash: 'Bar', card: 'Karte', voucher: 'Gutschein', paper: 'Gutschein vor Ort (Papier)', paperNumber: 'Gutscheinnummer, z. B. TS60-100', paperSave: 'Als bezahlt eintragen', paperUsed: 'Gutschein {code} wurde schon am {date} eingelöst.', notInSystem: 'Nicht im System. Papiergutschein aus dem Laden? Dann „Gutschein vor Ort (Papier)“ wählen.', other: 'Anders / geteilt…', code: 'Gutschein-Code', redeem: 'Einlösen', cancel: 'Zurück', fromVoucher: 'Betrag vom Gutschein', amountInvalid: 'Bitte einen Betrag zwischen 0,01 und {max} eingeben.', restOpen: '{used} vom Gutschein abgezogen. Noch offen: {rest} – jetzt Bar oder Karte wählen.',
    open: 'Noch offen: {amount}', failed: 'Speichern fehlgeschlagen. Bitte erneut versuchen.', voucherFailed: 'Gutschein nicht angenommen: {reason}', paid: 'Bezahlt',
    saved: '{method} · {amount} gespeichert', undo: 'Rückgängig', undone: 'Zahlung zurückgenommen.', undoFailed: 'Rückgängig nicht möglich: {reason}',
  },
  th: {
    cash: 'เงินสด', card: 'บัตร', voucher: 'บัตรของขวัญ', paper: 'บัตรกระดาษ (ที่ร้าน)', paperNumber: 'เลขบัตร เช่น TS60-100', paperSave: 'บันทึกว่าชำระแล้ว', paperUsed: 'บัตร {code} ถูกใช้ไปแล้วเมื่อ {date}', notInSystem: 'ไม่มีในระบบ ถ้าเป็นบัตรกระดาษที่ขายหน้าร้าน ให้เลือก “บัตรกระดาษ (ที่ร้าน)”', other: 'วิธีอื่น / แบ่งจ่าย…', code: 'รหัสบัตรของขวัญ', redeem: 'ใช้บัตร', cancel: 'กลับ', fromVoucher: 'ยอดที่ใช้จากบัตร', amountInvalid: 'กรุณาใส่ยอดระหว่าง 0.01 ถึง {max}', restOpen: 'หักจากบัตรของขวัญ {used} แล้ว ยังค้าง {rest} เลือกเงินสดหรือบัตรได้เลย',
    open: 'ค้างชำระ {amount}', failed: 'บันทึกไม่สำเร็จ กรุณาลองอีกครั้ง', voucherFailed: 'ใช้บัตรไม่ได้: {reason}', paid: 'ชำระแล้ว',
    saved: '{method} · {amount} บันทึกแล้ว', undo: 'ย้อนกลับ', undone: 'ยกเลิกการชำระแล้ว', undoFailed: 'ย้อนกลับไม่ได้: {reason}',
  },
};

const BUTTON = 'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-900/30 disabled:opacity-50';
const DARK = `${BUTTON} bg-[#1A1714] text-white hover:bg-[#2E2926]`;
const LIGHT = `${BUTTON} bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50`;

interface QuickPayProps {
  bookingId: string;
  /** Amount still to pay (after vouchers and earlier payments). */
  openCents: number;
  /** Opens the full payment window (split payments, other methods). */
  onOther: () => void;
  /** Called after every recorded payment so the list refreshes. */
  onPaid: () => void;
  /** Inline use (dashboard step row): no "still open" line, no top margin. */
  compact?: boolean;
  /** Greyed out until earlier steps are done. */
  disabled?: boolean;
}

/** One tap at the counter: how did the customer pay the open amount? */
export default function QuickPay({ bookingId, openCents, onOther, onPaid, compact = false, disabled = false }: QuickPayProps) {
  const { t } = useAdminText(TEXT);
  const { formatPrice } = useCurrency();
  const [busy, setBusy] = useState(false);
  const [askCode, setAskCode] = useState<false | 'zenno' | 'paper'>(false);
  const [code, setCode] = useState('');
  const [voucherAmount, setVoucherAmount] = useState('');
  const [error, setError] = useState('');

  const record = async (method: 'cash' | 'card' | 'gift_card' | 'other', cents: number, reference?: string): Promise<string | null> => {
    const { data, error: rpcError } = await supabase.rpc('record_shop_payment', {
      p_booking_id: bookingId, p_method: method, p_amount_cents: cents, p_reference: reference ?? null,
    });
    if (rpcError) throw rpcError;
    return (data?.paymentId as string | null) ?? null;
  };

  /** One tap has no confirmation, so every payment can be taken back for a few minutes. */
  const offerUndo = (paymentId: string, method: 'cash' | 'card') => {
    const shown = toast({
      title: fillText(t.saved, { method: method === 'cash' ? t.cash : t.card, amount: formatPrice(openCents) }),
      duration: UNDO_VISIBLE_MS,
      action: (
        <ToastAction altText={t.undo} onClick={async () => {
          const { error: undoError } = await supabase.rpc('undo_shop_payment', { p_payment_id: paymentId });
          if (undoError) {
            console.error('Undo payment failed:', undoError);
            toast({ title: fillText(t.undoFailed, { reason: undoError.message }), variant: 'destructive' });
            return;
          }
          shown.dismiss();
          toast({ title: t.undone, duration: UNDO_VISIBLE_MS / 2 });
          onPaid();
        }}>{t.undo}</ToastAction>
      ),
    });
  };

  const pay = async (method: 'cash' | 'card') => {
    setBusy(true);
    setError('');
    try {
      const paymentId = await record(method, openCents);
      onPaid();
      if (paymentId) offerUndo(paymentId, method);
    } catch (payError) {
      console.error('Quick payment failed:', payError);
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  };

  const redeem = async () => {
    if (!code.trim()) return;
    // Empty = the whole open amount (capped by the card's balance in the database).
    const typed = voucherAmount.trim() ? Math.round(parseFloat(voucherAmount.replace(',', '.')) * 100) : openCents;
    if (!Number.isFinite(typed) || typed <= 0 || typed > openCents) {
      setError(fillText(t.amountInvalid, { max: formatPrice(openCents) }));
      return;
    }
    setBusy(true);
    setError('');
    const { data, error: redeemError } = await supabase.rpc('redeem_gift_card_for_booking', {
      p_booking_id: bookingId, p_code: code.trim(), p_requested_amount_cents: typed,
    });
    if (redeemError) {
      setError(/invalid gift card/i.test(redeemError.message) ? t.notInSystem : fillText(t.voucherFailed, { reason: redeemError.message }));
      setBusy(false);
      return;
    }
    try {
      // Closes the booking when the gift card covered everything; otherwise the rest stays open.
      const restCents = Number(data?.bookingFinalAmountCents ?? 0);
      if (restCents === 0) await record('other', 0);
      else toast({ title: fillText(t.restOpen, { used: formatPrice(Number(data?.amountUsedCents ?? openCents - restCents)), rest: formatPrice(restCents) }) });
      setAskCode(false);
      setCode('');
      setVoucherAmount('');
      onPaid();
    } catch (closeError) {
      console.error('Could not close booking after gift card:', closeError);
      setError(t.failed);
    } finally {
      setBusy(false);
    }
  };

  /** Paper voucher sold at the counter, not in Zenno: recorded with its number; a number works only once. */
  const payWithPaper = async () => {
    const number = code.trim().toUpperCase();
    if (!number) return;
    setBusy(true);
    setError('');
    try {
      await record('gift_card', openCents, number);
      setAskCode(false);
      setCode('');
      onPaid();
    } catch (paperError) {
      const used = /PAPER_VOUCHER_USED:(\S+)/.exec((paperError as { message?: string })?.message ?? '');
      console.error('Paper voucher payment failed:', paperError);
      setError(used ? fillText(t.paperUsed, { code: number, date: used[1] }) : t.failed);
    } finally {
      setBusy(false);
    }
  };

  if (askCode) {
    const isPaper = askCode === 'paper';
    const submit = isPaper ? payWithPaper : redeem;
    return (
      <div className={`${compact ? '' : 'mt-2 '}flex flex-wrap items-center gap-1.5`}>
        <input value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()}
          placeholder={isPaper ? t.paperNumber : t.code} aria-label={isPaper ? t.paperNumber : t.code} autoFocus
          className="w-60 rounded-lg border border-stone-200 bg-white px-3 py-2 font-mono text-sm uppercase outline-none focus:border-stone-400" />
        {!isPaper && (
          <label className="flex items-center gap-1.5 text-xs text-stone-500">
            {t.fromVoucher}
            <input value={voucherAmount} onChange={(e) => setVoucherAmount(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && submit()}
              inputMode="decimal" placeholder={(openCents / 100).toFixed(2)} aria-label={t.fromVoucher}
              className="w-24 rounded-lg border border-stone-200 bg-white px-3 py-2 text-right text-sm tabular-nums text-stone-900 outline-none focus:border-stone-400" />
          </label>
        )}
        <button type="button" onClick={submit} disabled={busy || !code.trim()} className={DARK}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Gift className="h-4 w-4" />} {isPaper ? t.paperSave : t.redeem}
        </button>
        <button type="button" onClick={() => { setAskCode(false); setError(''); setVoucherAmount(''); }} className="px-2 text-sm text-stone-500 hover:text-stone-800">{t.cancel}</button>
        {error && <p role="alert" className="w-full text-xs text-red-700">{error}</p>}
      </div>
    );
  }

  return (
    <div className={compact ? '' : 'mt-2'}>
      {!compact && <p className="mb-1.5 text-[11px] font-medium text-amber-700">{fillText(t.open, { amount: formatPrice(openCents) })}</p>}
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" onClick={() => pay('cash')} disabled={busy || disabled} className={DARK}><Banknote className="h-4 w-4" /> {t.cash}</button>
        <button type="button" onClick={() => pay('card')} disabled={busy || disabled} className={DARK}><CreditCard className="h-4 w-4" /> {t.card}</button>
        <button type="button" onClick={() => setAskCode('zenno')} disabled={busy || disabled} className={LIGHT}><Gift className="h-4 w-4" /> {t.voucher}</button>
        <button type="button" onClick={() => setAskCode('paper')} disabled={busy || disabled} className={LIGHT}><Ticket className="h-4 w-4" /> {t.paper}</button>
        {!compact && <button type="button" onClick={onOther} disabled={busy || disabled} className="px-1.5 text-xs text-stone-500 underline-offset-2 hover:text-stone-800 hover:underline">{t.other}</button>}
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}

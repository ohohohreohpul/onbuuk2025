import { useCallback, useEffect, useState } from 'react';
import { Check, Gift } from 'lucide-react';
import { supabase } from '../../../lib/supabase';
import { useCurrency } from '../../../lib/currencyContext';
import { useAdminText } from '../../../lib/adminLanguage';
import { fillText, type Translations } from '../../../lib/bookingLanguage';
import { ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON } from '../adminUi';
import VoucherReturnDialog from './VoucherReturnDialog';

const TEXT: Translations<{
  question: string; giveBack: string; keep: string; returned: string; kept: string; noShowKept: string; giveBackAnyway: string;
  visitOne: string; failed: string;
}> = {
  en: {
    question: 'Voucher {code} ({value}) – what happens to it?', giveBack: 'Give back', keep: 'Stays used',
    returned: 'Voucher {code} given back', kept: 'Voucher {code} stays used', noShowKept: 'No-show · voucher {code} stays used',
    giveBackAnyway: 'Give back anyway', visitOne: '1 visit', failed: 'Could not save: {reason}',
  },
  de: {
    question: 'Gutschein {code} ({value}) – was passiert damit?', giveBack: 'Zurückgeben', keep: 'Bleibt eingelöst',
    returned: 'Gutschein {code} zurückgegeben', kept: 'Gutschein {code} bleibt eingelöst', noShowKept: 'Nicht erschienen · Gutschein {code} bleibt eingelöst',
    giveBackAnyway: 'Doch zurückgeben', visitOne: '1 Besuch', failed: 'Speichern nicht möglich: {reason}',
  },
  th: {
    question: 'บัตรกำนัล {code} ({value}) – จะจัดการอย่างไร?', giveBack: 'คืนบัตร', keep: 'ถือว่าใช้แล้ว',
    returned: 'คืนบัตรกำนัล {code} แล้ว', kept: 'บัตรกำนัล {code} ถือว่าใช้แล้ว', noShowKept: 'ไม่มาตามนัด · บัตรกำนัล {code} ถือว่าใช้แล้ว',
    giveBackAnyway: 'คืนบัตรให้', visitOne: '1 ครั้ง', failed: 'บันทึกไม่ได้: {reason}',
  },
};

interface BookingVoucher {
  transaction_id: string;
  code: string;
  card_type: 'value' | 'service_pass';
  amount_cents: number;
  visit_count: number;
  returned: boolean;
  kept: boolean;
}

interface BookingVoucherDecisionProps {
  bookingId: string;
  isNoShow: boolean;
  onChanged: () => void;
}

/**
 * Cancelled appointment paid with a voucher: the counter decides right here
 * whether the voucher is given back or stays used. A no-show stays used unless
 * someone decides otherwise.
 */
export default function BookingVoucherDecision({ bookingId, isNoShow, onChanged }: BookingVoucherDecisionProps) {
  const { t } = useAdminText(TEXT);
  const { formatPrice } = useCurrency();
  const [vouchers, setVouchers] = useState<BookingVoucher[]>([]);
  const [returning, setReturning] = useState<BookingVoucher | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    const { data, error: loadError } = await supabase.rpc('get_booking_vouchers', { p_booking_id: bookingId });
    if (loadError) {
      console.error('Could not load the vouchers of this booking:', loadError);
      return;
    }
    setVouchers((data || []) as BookingVoucher[]);
  }, [bookingId]);

  useEffect(() => { load(); }, [load]);

  const save = async (action: () => PromiseLike<{ error: { message: string } | null }>) => {
    setBusy(true);
    setError('');
    const { error: saveError } = await action();
    setBusy(false);
    if (saveError) {
      console.error('Voucher decision failed:', saveError);
      setError(fillText(t.failed, { reason: saveError.message }));
      return false;
    }
    await load();
    onChanged();
    return true;
  };

  const giveBack = async (reason: string) => {
    if (!returning) return;
    const ok = await save(() => supabase.rpc('return_booking_voucher', { p_transaction_id: returning.transaction_id, p_reason: reason }));
    if (ok) setReturning(null);
  };

  if (vouchers.length === 0) return null;

  const valueOf = (voucher: BookingVoucher) => (voucher.card_type === 'service_pass' ? t.visitOne : formatPrice(voucher.amount_cents));

  return (
    <section className="space-y-2">
      {vouchers.map((voucher) => {
        const isOpen = !voucher.returned && !voucher.kept && !isNoShow;
        const vars = { code: voucher.code, value: valueOf(voucher) };
        if (isOpen) {
          return (
            <div key={voucher.transaction_id} className="rounded-2xl bg-amber-50/80 p-4 ring-1 ring-amber-200/70">
              <p className="mb-3 flex items-start gap-2 text-sm font-medium text-amber-950">
                <Gift className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />{fillText(t.question, vars)}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy} onClick={() => setReturning(voucher)} className={ADMIN_PRIMARY_BUTTON}>{t.giveBack}</button>
                <button type="button" disabled={busy} onClick={() => save(() => supabase.rpc('keep_booking_voucher', { p_transaction_id: voucher.transaction_id }))} className={ADMIN_SECONDARY_BUTTON}>{t.keep}</button>
              </div>
            </div>
          );
        }
        const label = voucher.returned ? t.returned : isNoShow && !voucher.kept ? t.noShowKept : t.kept;
        return (
          <div key={voucher.transaction_id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#F7F5F2] px-4 py-3">
            <p className="inline-flex items-center gap-1.5 text-sm text-stone-700"><Check className="h-4 w-4 text-emerald-700" aria-hidden="true" />{fillText(label, vars)}</p>
            {!voucher.returned && (
              <button type="button" disabled={busy} onClick={() => setReturning(voucher)} className="text-xs font-medium text-stone-600 underline underline-offset-2 hover:text-[#1A1714]">{t.giveBackAnyway}</button>
            )}
          </div>
        );
      })}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
      {returning && (
        <VoucherReturnDialog code={returning.code} busy={busy} onCancel={() => setReturning(null)} onConfirm={giveBack} />
      )}
    </section>
  );
}

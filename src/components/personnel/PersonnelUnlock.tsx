import { useState } from 'react';
import { Check, UsersRound } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_PRIMARY_BUTTON, ADMIN_SURFACE } from '../admin/adminUi';
import { euro } from '../admin/billing/billingApi';
import { startPersonnelCheckout, type PersonnelBilling } from './personnelBilling';
import { fill } from './personnelText';
import { STAFF_TOOLS_TEXT } from './staffToolsText';

/** Shown instead of the staff list while Personal is not unlocked for a shop that pays Zenno directly. */
export default function PersonnelUnlock({ billing }: { billing: PersonnelBilling }) {
  const { t, locale } = useAdminText(STAFF_TOOLS_TEXT);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const base = euro(billing.base_cents, locale);
  const extra = euro(billing.extra_cents, locale);

  const unlock = async () => {
    setBusy(true);
    setError('');
    try {
      window.location.assign(await startPersonnelCheckout());
    } catch (unlockError) {
      console.error('Personnel checkout failed', unlockError);
      setError(t.unlockError);
      setBusy(false);
    }
  };

  const points = [t.unlockPoint1, t.unlockPoint2, t.unlockPoint3, t.unlockPoint4];
  return (
    <section className={`${ADMIN_SURFACE} mx-auto max-w-xl p-8 text-center`} aria-labelledby="unlock-title">
      <span className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-900/[0.04] text-stone-600">
        <UsersRound className="h-6 w-6" strokeWidth={1.8} aria-hidden="true" />
      </span>
      <h2 id="unlock-title" className="mt-4 text-xl font-semibold tracking-tight text-[#1A1714]">{t.unlockTitle}</h2>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-[#1A1714]">
        {base}<span className="text-base font-normal text-stone-500"> {t.unlockPerMonth}</span>
      </p>
      <p className="mt-1 text-sm text-stone-500">{fill(t.unlockPriceLine, { included: billing.included, extra })}</p>
      <ul className="mx-auto mt-6 max-w-sm space-y-2 text-left text-sm text-stone-700">
        {points.map((point) => (
          <li key={point} className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />{point}</li>
        ))}
      </ul>
      <button type="button" onClick={unlock} disabled={busy} className={`${ADMIN_PRIMARY_BUTTON} mt-7 w-full justify-center py-3`}>{t.unlockButton}</button>
      <p className="mt-3 text-xs text-stone-500">{t.unlockFinePrint}</p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </section>
  );
}

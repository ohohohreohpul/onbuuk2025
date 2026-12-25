import { useAdminText } from '../../../lib/adminLanguage';
import { BILLING_TEXT } from './billingText';

interface NativeNoPlanScreenProps {
  onLogout: () => void;
}

/**
 * The app's version of the trial screen: it names no price, plan or way to buy (App Store 3.1.1),
 * and no brand (an agency's app must never show Zenno). Plans are started on the web.
 */
export default function NativeNoPlanScreen({ onLogout }: NativeNoPlanScreenProps) {
  const { t } = useAdminText(BILLING_TEXT);
  return (
    <main
      className="flex min-h-screen flex-col items-center justify-center bg-stone-50 px-6 text-center"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)' }}
    >
      <h1 className="text-2xl font-semibold tracking-tight text-[#1A1714]">{t.noPlanTitle}</h1>
      <p className="mt-3 max-w-sm text-base text-stone-600">{t.noPlanLead}</p>
      <button
        type="button"
        onClick={onLogout}
        className="mt-8 min-h-11 rounded-full border border-stone-300 bg-white px-6 text-sm font-medium text-[#1A1714] transition hover:border-stone-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-800"
      >
        {t.logOut}
      </button>
    </main>
  );
}

import { Mail, ShieldCheck } from 'lucide-react';
import { useAdminText } from '../../../lib/adminLanguage';
import { fillText, type Translations } from '../../../lib/bookingLanguage';
import type { ShopBrand } from '../../../lib/shopBrand';

const TEXT: Translations<{ title: string; body: string; contact: string }> = {
  en: {
    title: 'Your plan is managed by {agency}',
    body: '{agency} looks after your plan, AI replies and invoices. Changes to your plan go through them.',
    contact: 'Contact {agency}',
  },
  de: {
    title: 'Dein Tarif wird von {agency} betreut',
    body: '{agency} kümmert sich um deinen Tarif, die KI-Antworten und die Rechnungen. Änderungen am Tarif laufen über sie.',
    contact: '{agency} kontaktieren',
  },
  th: {
    title: 'แพ็กเกจของคุณดูแลโดย {agency}',
    body: '{agency} ดูแลแพ็กเกจ คำตอบ AI และใบแจ้งหนี้ของคุณ การเปลี่ยนแพ็กเกจให้ติดต่อผ่านพวกเขา',
    contact: 'ติดต่อ {agency}',
  },
};

/** Settings > Plan for agency clients (white label): no Zenno plans or prices, only who to ask. */
export default function AgencyManagedPlan({ brand }: { brand: ShopBrand }) {
  const { t } = useAdminText(TEXT);
  const values = { agency: brand.name };

  return (
    <section className="rounded-3xl bg-white p-6 ring-1 ring-stone-900/[0.06] sm:p-8">
      <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl text-white" style={{ backgroundColor: brand.primary_color }}>
        <ShieldCheck className="h-5 w-5" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold text-[#1A1714]">{fillText(t.title, values)}</h2>
      <p className="mt-2 max-w-prose text-sm leading-relaxed text-stone-500">{fillText(t.body, values)}</p>
      {brand.support_email && (
        <a href={`mailto:${brand.support_email}`}
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#1A1714] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2E2926]">
          <Mail className="h-4 w-4" aria-hidden="true" />
          {fillText(t.contact, values)}
        </a>
      )}
    </section>
  );
}

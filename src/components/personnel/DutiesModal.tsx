import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_SECONDARY_BUTTON } from '../admin/adminUi';
import LegalModalShell from '../legal/LegalModalShell';
import { PERSONNEL_DUTIES, type DutyForm } from './personnelDuties';

const FORM_TONE: Record<DutyForm, string> = {
  paper: 'bg-amber-50 text-amber-900 ring-amber-200/70',
  electronic: 'bg-sky-50 text-sky-900 ring-sky-200/70',
  either: 'bg-stone-100 text-stone-700 ring-stone-200',
};

/** The staff duties in one calm list: what, in which form, and the law behind it. */
export default function DutiesModal({ onClose, close }: { onClose: () => void; close: string }) {
  const { t } = useAdminText(PERSONNEL_DUTIES);
  const formLabel: Record<DutyForm, string> = { paper: t.form_paper, electronic: t.form_electronic, either: t.form_either };
  return (
    <LegalModalShell title={t.title} closeLabel={close} onClose={onClose}
      footer={<button type="button" onClick={onClose} className={ADMIN_SECONDARY_BUTTON}>{close}</button>}>
      <p className="mb-5 text-sm leading-6 text-stone-600">{t.intro}</p>
      <ol className="space-y-3">
        {t.duties.map((duty) => (
          <li key={duty.title} className="rounded-2xl bg-white/70 p-4 ring-1 ring-inset ring-stone-900/[0.06]">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-semibold text-[#1A1714]">{duty.title}</p>
              <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${FORM_TONE[duty.form]}`}>{formLabel[duty.form]}</span>
              <span className="ml-auto text-[11px] text-stone-400">{duty.law}</span>
            </div>
            <p className="mt-1.5 text-sm leading-6 text-stone-600">{duty.what}</p>
          </li>
        ))}
      </ol>
      <p className="mt-5 rounded-2xl bg-stone-900/[0.03] p-4 text-xs leading-5 text-stone-600">{t.planned}</p>
      <p className="mt-3 text-[11px] text-stone-400">{t.source}</p>
    </LegalModalShell>
  );
}

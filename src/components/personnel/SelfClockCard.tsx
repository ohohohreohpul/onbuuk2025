import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_SURFACE } from '../admin/adminUi';
import TimeTab from './TimeTab';
import { PERSONNEL_TEXT } from './personnelText';
import type { PersonnelOverview } from './personnelTypes';

interface SelfClockCardProps {
  overview: PersonnelOverview;
  month: string;
  onChanged: () => void;
}

/** What an employee with a linked login sees: their own clock and hours, nothing else. */
export default function SelfClockCard({ overview, month, onChanged }: SelfClockCardProps) {
  const { t } = useAdminText(PERSONNEL_TEXT);
  const self = overview.employees.find((employee) => employee.id === overview.self_id);

  if (!self) {
    return <p className={`${ADMIN_SURFACE} p-5 text-sm text-stone-600`}>{t.noRecord}</p>;
  }

  return (
    <section className={`${ADMIN_SURFACE} space-y-4 p-5`} aria-labelledby="self-clock-title">
      <div>
        <h2 id="self-clock-title" className="text-base font-semibold text-[#1A1714]">{t.selfTitle}</h2>
        <p className="mt-0.5 text-sm text-stone-500">{t.selfIntro}</p>
      </div>
      <TimeTab employee={self} startMonth={month} canManage={false} onChanged={onChanged} />
    </section>
  );
}

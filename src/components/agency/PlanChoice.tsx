import { CalendarCheck, MessagesSquare } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { AGENCY_TEXT } from './agencyText';
import type { ClientPlan } from './agencyApi';

/** Two choice tiles: Zenno or Zenno Social. */
export default function PlanChoice({ value, onChange, disabled = false }: {
  value: ClientPlan | null;
  onChange: (plan: ClientPlan) => void;
  disabled?: boolean;
}) {
  const { t } = useAdminText(AGENCY_TEXT);
  const options: { plan: ClientPlan; label: string; hint: string; Icon: typeof CalendarCheck }[] = [
    { plan: 'pro', label: t.planPro, hint: t.planProHint, Icon: CalendarCheck },
    { plan: 'social', label: t.planSocial, hint: t.planSocialHint, Icon: MessagesSquare },
  ];

  return (
    <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup">
      {options.map(({ plan, label, hint, Icon }) => {
        const isSelected = value === plan;
        return (
          <button key={plan} type="button" role="radio" aria-checked={isSelected} disabled={disabled}
            onClick={() => onChange(plan)}
            className={`group flex items-start gap-3 rounded-2xl border p-4 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#1A1714] disabled:cursor-not-allowed disabled:opacity-60 ${
              isSelected ? 'border-[#1A1714] bg-[#1A1714] text-white shadow-lg shadow-stone-900/10' : 'border-stone-200 bg-white hover:border-stone-300 hover:bg-stone-50'
            }`}>
            <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${isSelected ? 'bg-white/10' : 'bg-stone-100 text-stone-600'}`}>
              <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <span>
              <span className="block text-sm font-semibold">{label}</span>
              <span className={`mt-0.5 block text-xs leading-relaxed ${isSelected ? 'text-white/70' : 'text-stone-500'}`}>{hint}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

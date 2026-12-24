import type { LucideIcon } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import type { KioskAction, KioskState } from './personnelApi';
import { formatMinutes } from './personnelRules';
import { fill } from './personnelText';
import { STAFF_TOOLS_TEXT } from './staffToolsText';

interface KioskPersonScreenProps {
  name: string;
  state: KioskState;
  busy: boolean;
  time: (value: string | Date) => string;
  onAction: (action: KioskAction) => void;
  icons: Record<KioskAction, LucideIcon>;
}

/** After the PIN: where the person stands, their hours, and only the buttons that make sense now. */
export default function KioskPersonScreen({ name, state, busy, time, onAction, icons }: KioskPersonScreenProps) {
  const { t } = useAdminText(STAFF_TOOLS_TEXT);
  const actions: KioskAction[] = state.state === 'out' ? ['in'] : state.state === 'break' ? ['break_end', 'out'] : ['break_start', 'out'];
  const label: Record<KioskAction, string> = { in: t.actIn, break_start: t.actBreakStart, break_end: t.actBreakEnd, out: t.actOut };
  const tone: Record<KioskAction, string> = {
    in: 'bg-emerald-700 text-white',
    break_start: 'bg-white text-[#1A1714] ring-1 ring-inset ring-stone-900/[0.08]',
    break_end: 'bg-emerald-700 text-white',
    out: 'bg-[#1A1714] text-white',
  };
  const where = state.state === 'break' && state.break_started_at
    ? fill(t.personBreak, { time: time(state.break_started_at) })
    : state.state === 'in' && state.started_at ? fill(t.personIn, { time: time(state.started_at) }) : t.personOut;
  const figures = [
    { label: t.personToday, value: `${formatMinutes(state.today_minutes ?? 0)} ${t.hoursUnit}` },
    { label: t.personBreakLabel, value: `${state.break_minutes ?? 0} min` },
    { label: t.personMonth, value: `${formatMinutes(state.month_minutes ?? 0)} ${t.hoursUnit}` },
  ];

  return (
    <section className="mx-auto w-full max-w-xl text-center" aria-label={name}>
      <h2 className="text-3xl font-semibold tracking-tight text-[#1A1714]">{name}</h2>
      <p className="mt-1 text-stone-500">{where}</p>
      <dl className="mt-6 grid grid-cols-3 gap-3">
        {figures.map((figure) => (
          <div key={figure.label} className="rounded-2xl bg-white/70 px-3 py-4 ring-1 ring-inset ring-stone-900/[0.06]">
            <dt className="text-xs uppercase tracking-[0.1em] text-stone-500">{figure.label}</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums text-[#1A1714]">{figure.value}</dd>
          </div>
        ))}
      </dl>
      <div className={`mt-8 grid gap-3 ${actions.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {actions.map((action) => {
          const Icon = icons[action];
          return (
            <button key={action} type="button" onClick={() => onAction(action)} disabled={busy}
              className={`flex h-20 items-center justify-center gap-3 rounded-3xl text-xl font-semibold transition active:scale-[0.98] disabled:opacity-50 ${tone[action]}`}>
              <Icon className="h-6 w-6" aria-hidden="true" />{label[action]}
            </button>
          );
        })}
      </div>
    </section>
  );
}

import { useState } from 'react';
import { Scale, UserPlus, UserRound } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { ADMIN_ICON_TILE, ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON, ADMIN_STATUS_PILL, ADMIN_SURFACE, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import DutiesModal from './DutiesModal';
import EmployeeModal from './EmployeeModal';
import PersonnelUnlock from './PersonnelUnlock';
import { extraPeople, monthlyNetCents, usePersonnelBilling } from './personnelBilling';
import { euro } from '../admin/billing/billingApi';
import { STAFF_TOOLS_TEXT } from './staffToolsText';
import { missingChecklist } from './personnelRules';
import { fill, PERSONNEL_TEXT, type PersonnelText } from './personnelText';
import type { Employee } from './personnelTypes';
import { browserMonth, usePersonnelOverview } from './usePersonnel';

const PILL_TONE = { warn: 'bg-amber-50 text-amber-900', good: 'bg-stone-100 text-stone-600' };

function employeeStatus(employee: Employee, t: PersonnelText): { label: string; tone: keyof typeof PILL_TONE } {
  if (employee.archived_at) return { label: t.statusArchived, tone: 'good' };
  const missing = missingChecklist(employee).length;
  if (missing === 1) return { label: t.statusOneOpen, tone: 'warn' };
  if (missing > 1) return { label: fill(t.statusOpen, { count: missing }), tone: 'warn' };
  return { label: t.statusComplete, tone: 'good' };
}

/**
 * Personal app home: a document archive per person (status + "Bearbeiten").
 * Not linked to the booking calendar and no time clock; only owners/managers use it.
 */
export default function PersonnelView() {
  const { t, locale } = useAdminText(PERSONNEL_TEXT);
  const { t: tools } = useAdminText(STAFF_TOOLS_TEXT);
  const [month] = useState(browserMonth);
  const [showDuties, setShowDuties] = useState(false);
  const { overview, status, reload } = usePersonnelOverview(month);
  const [dialog, setDialog] = useState<{ employee: Employee | null } | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const activeCount = overview ? overview.employees.filter((employee) => !employee.archived_at).length : null;
  const { billing } = usePersonnelBilling(overview?.is_manager ? activeCount : null);

  /** Asks before adding people who cost extra; true = go ahead. */
  const confirmAdd = (adding: number): boolean => {
    if (!billing || billing.covered_by !== 'subscription' || activeCount === null) return true;
    const current = { ...billing, active_count: activeCount };
    if (extraPeople(current, adding) === 0) return true;
    return window.confirm(fill(tools.seatConfirm, {
      count: activeCount + adding,
      next: Math.max(billing.included, activeCount) + 1,
      extra: euro(billing.extra_cents, locale),
      total: euro(monthlyNetCents(billing, activeCount + adding), locale),
    }));
  };

  if (status === 'error') {
    return (
      <div role="alert" className={`${ADMIN_SURFACE} flex flex-wrap items-center gap-3 p-5 text-sm text-red-800`}>
        {t.loadError}
        <button type="button" onClick={reload} className={ADMIN_SECONDARY_BUTTON}>{t.retry}</button>
      </div>
    );
  }

  const header = (
    <header className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight text-[#1A1714]">{t.title}</h1>
      <p className="max-w-2xl text-sm text-stone-600">{t.intro}</p>
      {billing?.covered_by === 'subscription' && activeCount !== null && (
        <p className="text-xs text-stone-500">{fill(tools.priceNow, { count: activeCount, total: euro(monthlyNetCents(billing, activeCount), locale) })}</p>
      )}
    </header>
  );

  if (overview && !overview.is_manager) {
    return <div className="space-y-6">{header}<p className={`${ADMIN_SURFACE} p-5 text-sm text-stone-600`}>{t.managersOnly}</p></div>;
  }

  if (overview && billing && billing.covered_by === null) {
    return <div className="space-y-6">{header}<PersonnelUnlock billing={billing} /></div>;
  }

  const employees = overview?.employees ?? [];
  const active = employees.filter((employee) => !employee.archived_at);
  const archived = employees.filter((employee) => employee.archived_at);
  const shown = showArchived ? [...active, ...archived] : active;
  // Keep the open popup in step with fresh data after a change.
  const openEmployee = dialog?.employee ? employees.find((employee) => employee.id === dialog.employee?.id) ?? dialog.employee : null;

  return (
    <div className="space-y-6">
      {header}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => setShowDuties(true)}
          className="inline-flex items-center gap-2 rounded-full bg-white/70 px-3.5 py-2 text-sm text-stone-600 ring-1 ring-inset ring-stone-900/[0.06] transition hover:bg-white hover:text-[#1A1714]">
          <Scale className="h-4 w-4 text-stone-400" aria-hidden="true" />
          <span className="hidden sm:inline">{t.lawHint}</span>
          <span className="font-medium text-[#1A1714] underline-offset-4 hover:underline">{t.lawOpen}</span>
        </button>
        <button type="button" onClick={() => setDialog({ employee: null })} disabled={!overview} className={`${ADMIN_PRIMARY_BUTTON} ml-auto`}>
          <UserPlus className="h-4 w-4" aria-hidden="true" />{t.newPerson}
        </button>
      </div>

      {status === 'ready' && active.length === 0 && archived.length === 0 ? (
        <div className={`${ADMIN_SURFACE} px-6 py-12 text-center`}>
          <p className="text-base font-semibold text-[#1A1714]">{t.empty}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-stone-500">{t.emptyHint}</p>
        </div>
      ) : (
        <ul className={`${ADMIN_SURFACE} divide-y divide-stone-900/[0.06]`} aria-busy={status === 'loading'}>
          {shown.map((employee) => {
            const pill = employeeStatus(employee, t);
            return (
              <li key={employee.id} className={`flex items-center gap-4 px-4 py-3.5 sm:px-5 ${employee.archived_at ? 'opacity-60' : ''}`}>
                <span className={ADMIN_ICON_TILE}><UserRound className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" /></span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-[#1A1714]">{employee.full_name}</p>
                  <p className="truncate text-xs text-stone-500">
                    {[employee.job_title, fill(t.docCount, { count: employee.document_count })].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <span className={`${ADMIN_STATUS_PILL} hidden sm:inline-flex ${PILL_TONE[pill.tone]}`}>
                  {pill.label}
                </span>
                <button type="button" onClick={() => setDialog({ employee })} className={ADMIN_TERTIARY_BUTTON}>{t.edit}</button>
              </li>
            );
          })}
          {status === 'loading' && shown.length === 0 && <li className="px-5 py-6 text-sm text-stone-400">…</li>}
        </ul>
      )}
      {archived.length > 0 && (
        <button type="button" onClick={() => setShowArchived((value) => !value)} className={ADMIN_TERTIARY_BUTTON}>
          {showArchived ? t.hideArchived : fill(t.showArchived, { count: archived.length })}
        </button>
      )}

      {showDuties && <DutiesModal close={t.close} onClose={() => setShowDuties(false)} />}
      {dialog && overview && (
        <EmployeeModal employee={openEmployee} confirmAdd={confirmAdd}
          onSaved={(saved) => { setDialog({ employee: saved }); reload(); }}
          onChanged={reload} onClose={() => setDialog(null)} />
      )}
    </div>
  );
}

import { useState, type FormEvent, type ReactNode } from 'react';
import { Printer } from 'lucide-react';
import { useAdminText } from '../../lib/adminLanguage';
import { useTenant } from '../../lib/tenantContext';
import { idNoticePdf } from './idNoticePdf';
import { ADMIN_INPUT, ADMIN_PRIMARY_BUTTON, ADMIN_SECONDARY_BUTTON, ADMIN_SELECT, ADMIN_TERTIARY_BUTTON } from '../admin/adminUi';
import { archiveEmployee, deleteEmployee, saveEmployee } from './personnelApi';
import { STAFF_TOOLS_TEXT } from './staffToolsText';
import { errorText, formatDate } from './personnelFormat';
import { draftOf, draftProblem, emptyDraft } from './personnelRules';
import { fill, PERSONNEL_TEXT } from './personnelText';
import { CHECKLIST_KEYS, EMPLOYMENT_TYPES, type ChecklistKey, type Employee, type EmployeeDraft, type ShopLogin } from './personnelTypes';

interface EmployeeDetailsFormProps {
  confirmAdd: (adding: number) => boolean;
  employee: Employee | null;
  logins: ShopLogin[];
  onSaved: (employee: Employee) => void;
  onChanged: () => void;
  onCancel: () => void;
}

const LABEL = 'block text-xs font-semibold uppercase tracking-[0.12em] text-stone-500';

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block"><span className={LABEL}>{label}</span><span className="mt-1.5 block">{children}</span></label>;
}

function todayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** Person details and the four start duties (each ticked with the date it was done). */
export default function EmployeeDetailsForm({ employee, logins, confirmAdd, onSaved, onChanged, onCancel }: EmployeeDetailsFormProps) {
  const { t, locale } = useAdminText(PERSONNEL_TEXT);
  const { businessName } = useTenant();
  const { t: tools } = useAdminText(STAFF_TOOLS_TEXT);
  const [draft, setDraft] = useState<EmployeeDraft>(employee ? draftOf(employee) : emptyDraft());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const problem = draftProblem(draft);
  const set = <K extends keyof EmployeeDraft>(key: K, value: EmployeeDraft[K]) => setDraft((current) => ({ ...current, [key]: value }));
  const setCheck = (key: ChecklistKey, value: string | null) => setDraft((current) => ({
    ...current,
    checklist: Object.fromEntries(
      Object.entries({ ...current.checklist, [key]: value }).filter(([, date]) => Boolean(date)),
    ) as EmployeeDraft['checklist'],
  }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (problem || busy) return;
    if (!employee && !confirmAdd(1)) return;
    setBusy(true);
    setError(null);
    try {
      onSaved(await saveEmployee(employee?.id ?? null, draft));
    } catch (saveError) {
      setError(errorText(saveError, t));
    } finally {
      setBusy(false);
    }
  };

  const toggleArchive = async () => {
    if (!employee) return;
    const archive = !employee.archived_at;
    if (!archive && !confirmAdd(1)) return;
    if (archive && !window.confirm(fill(t.archiveConfirm, { name: employee.full_name }))) return;
    try {
      await archiveEmployee(employee.id, archive);
      onChanged();
      onCancel();
    } catch (archiveError) {
      setError(errorText(archiveError, t));
    }
  };

  const removeMistake = async () => {
    if (!employee || !window.confirm(fill(tools.deleteConfirm, { name: employee.full_name }))) return;
    try {
      await deleteEmployee(employee.id);
      onChanged();
      onCancel();
    } catch (deleteError) {
      setError(errorText(deleteError, t));
    }
  };

  const printIdNotice = async () => {
    if (!employee) return;
    try {
      const blob = await idNoticePdf(employee.full_name, businessName ?? '');
      const url = URL.createObjectURL(blob);
      window.open(url, '_blank', 'noopener');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (pdfError) {
      console.error('ID notice PDF failed', pdfError);
      setError(t.error_unknown);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.fullName}><input required maxLength={120} className={ADMIN_INPUT} value={draft.full_name} onChange={(e) => set('full_name', e.target.value)} /></Field>
        <Field label={t.jobTitle}><input maxLength={80} className={ADMIN_INPUT} value={draft.job_title} onChange={(e) => set('job_title', e.target.value)} /></Field>
        <Field label={t.email}><input type="email" maxLength={254} className={ADMIN_INPUT} value={draft.email} onChange={(e) => set('email', e.target.value)} /></Field>
        <Field label={t.phone}><input type="tel" maxLength={40} className={ADMIN_INPUT} value={draft.phone} onChange={(e) => set('phone', e.target.value)} /></Field>
        <Field label={t.employmentType}>
          <select className={ADMIN_SELECT} value={draft.employment_type} onChange={(e) => set('employment_type', e.target.value as EmployeeDraft['employment_type'])}>
            {EMPLOYMENT_TYPES.map((type) => <option key={type} value={type}>{t[`type_${type}`]}</option>)}
          </select>
        </Field>
        <Field label={t.weeklyHours}><input inputMode="decimal" className={ADMIN_INPUT} value={draft.weekly_hours} onChange={(e) => set('weekly_hours', e.target.value)} /></Field>
        <Field label={t.startDate}><input type="date" className={ADMIN_INPUT} value={draft.start_date} onChange={(e) => set('start_date', e.target.value)} /></Field>
        <Field label={t.endDate}><input type="date" className={ADMIN_INPUT} value={draft.end_date} onChange={(e) => set('end_date', e.target.value)} /></Field>
      </div>

      <Field label={t.login}>
        <select className={ADMIN_SELECT} value={draft.admin_user_id} onChange={(e) => set('admin_user_id', e.target.value)}>
          <option value="">{t.loginNone}</option>
          {logins.map((login) => (
            <option key={login.id} value={login.id}>{login.full_name ? `${login.full_name} · ${login.email}` : login.email}</option>
          ))}
        </select>
        <span className="mt-1.5 block text-xs text-stone-500">{t.loginHint}</span>
      </Field>

      <fieldset className="space-y-2">
        <legend className={LABEL}>{t.checklistTitle}</legend>
        {employee && (
          <button type="button" onClick={printIdNotice} className={`${ADMIN_TERTIARY_BUTTON} mb-1`}>
            <Printer className="h-4 w-4" aria-hidden="true" />{t.printNotice}
          </button>
        )}
        {CHECKLIST_KEYS.map((key) => {
          const doneOn = draft.checklist[key];
          return (
            <div key={key} className="flex flex-wrap items-start gap-3 rounded-xl px-3 py-2.5 ring-1 ring-inset ring-stone-200">
              <input id={`check-${key}`} type="checkbox" checked={Boolean(doneOn)} onChange={(e) => setCheck(key, e.target.checked ? todayIso() : null)}
                className="mt-0.5 h-4 w-4 accent-[#1A1714]" />
              <label htmlFor={`check-${key}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="block text-sm text-[#1A1714]">{t[`check_${key}`]}</span>
                <span className="block text-xs text-stone-500">{t[`checkHint_${key}`]}</span>
              </label>
              {doneOn && (
                <label className="flex items-center gap-2 text-xs text-stone-500">
                  {t.checkDoneOn}
                  <input type="date" value={doneOn} max={todayIso()} onChange={(e) => setCheck(key, e.target.value || null)}
                    aria-label={`${t[`check_${key}`]} – ${t.checkDoneOn} ${formatDate(doneOn, locale)}`}
                    className="rounded-lg border border-stone-200 bg-white/80 px-2 py-1 text-xs text-[#1A1714]" />
                </label>
              )}
            </div>
          );
        })}
      </fieldset>

      <Field label={t.notes}><textarea maxLength={4000} className={`${ADMIN_INPUT} min-h-[72px]`} value={draft.notes} onChange={(e) => set('notes', e.target.value)} /></Field>

      {problem && <p className="text-sm text-amber-700">{t[`problem_${problem}`]}</p>}
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <div className="flex flex-col-reverse gap-2 border-t border-stone-900/[0.06] pt-4 sm:flex-row sm:items-center sm:justify-end">
        {employee && (
          <div className="flex flex-wrap gap-1 sm:mr-auto">
            <button type="button" onClick={toggleArchive} className={ADMIN_TERTIARY_BUTTON}>
              {employee.archived_at ? t.unarchive : t.archive}
            </button>
            <button type="button" onClick={removeMistake} className={`${ADMIN_TERTIARY_BUTTON} text-red-700 hover:text-red-800`}>
              {tools.deleteMistake}
            </button>
          </div>
        )}
        <button type="button" onClick={onCancel} className={ADMIN_SECONDARY_BUTTON}>{t.cancel}</button>
        <button type="submit" disabled={Boolean(problem) || busy} className={ADMIN_PRIMARY_BUTTON}>{busy ? t.saving : t.save}</button>
      </div>
    </form>
  );
}

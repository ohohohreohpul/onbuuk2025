import { CHECKLIST_KEYS, type ChecklistKey, type Employee, type EmployeeDraft, type TimeEntry } from './personnelTypes';

const MINUTES_PER_HOUR = 60;
/** Arbeitszeitgesetz §4: more than 6 h work needs 30 min break, more than 9 h needs 45 min. */
const BREAK_RULES = [
  { overMinutes: 9 * MINUTES_PER_HOUR, breakMinutes: 45 },
  { overMinutes: 6 * MINUTES_PER_HOUR, breakMinutes: 30 },
] as const;
/** Arbeitszeitgesetz §3: at most 10 h a day. */
const MAX_DAY_MINUTES = 10 * MINUTES_PER_HOUR;
/** Payroll records are kept 8 years (§147 AO since 2025). */
const PAYROLL_KEEP_YEARS = 8;

export type DayWarning = 'over10h' | 'break30' | 'break45';

/** 450 -> "7:30". */
export function formatMinutes(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hours = Math.floor(safe / MINUTES_PER_HOUR);
  return `${hours}:${String(safe % MINUTES_PER_HOUR).padStart(2, '0')}`;
}

/** "2026-12-01" moved by whole months, always the first day. */
export function shiftMonth(month: string, delta: number): string {
  const [year, monthIndex] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, monthIndex - 1 + delta, 1));
  return date.toISOString().slice(0, 10);
}

export function monthOf(isoDay: string): string {
  return `${isoDay.slice(0, 7)}-01`;
}

/** Warnings for one day's counted entries (work = time minus breaks). */
export function dayWarnings(entries: readonly TimeEntry[]): DayWarning[] {
  const counted = entries.filter((entry) => !entry.voided_at && entry.ended_at);
  const work = counted.reduce((sum, entry) => sum + entry.minutes, 0);
  const breaks = counted.reduce((sum, entry) => sum + entry.break_minutes, 0)
    + gapMinutes(counted);
  const warnings: DayWarning[] = [];
  if (work > MAX_DAY_MINUTES) warnings.push('over10h');
  const rule = BREAK_RULES.find((candidate) => work > candidate.overMinutes);
  if (rule && breaks < rule.breakMinutes) warnings.push(rule.breakMinutes === 45 ? 'break45' : 'break30');
  return warnings;
}

/** Time between clocking out and in again the same day also counts as a break. */
function gapMinutes(entries: readonly TimeEntry[]): number {
  const sorted = [...entries].sort((a, b) => a.started_at.localeCompare(b.started_at));
  let gaps = 0;
  for (let index = 1; index < sorted.length; index += 1) {
    const previousEnd = sorted[index - 1].ended_at;
    if (!previousEnd) continue;
    gaps += Math.max(0, (Date.parse(sorted[index].started_at) - Date.parse(previousEnd)) / 60000);
  }
  return Math.round(gaps);
}

export function groupByDay(entries: readonly TimeEntry[]): { day: string; entries: TimeEntry[] }[] {
  const days = new Map<string, TimeEntry[]>();
  for (const entry of entries) days.set(entry.work_date, [...(days.get(entry.work_date) ?? []), entry]);
  return [...days.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([day, list]) => ({ day, entries: list }));
}

export function missingChecklist(employee: Pick<Employee, 'checklist'>): ChecklistKey[] {
  return CHECKLIST_KEYS.filter((key) => !employee.checklist[key]);
}

export function suggestedKeepUntil(kind: string, today: Date): string | null {
  if (kind !== 'payroll') return null;
  return `${today.getFullYear() + PAYROLL_KEEP_YEARS}-12-31`;
}

/** ISO timestamp -> value for <input type="datetime-local"> in the browser's time zone. */
export function toLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function fromLocalInput(value: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

export type EntryProblem = 'missing' | 'order' | 'tooLong' | 'break' | 'future';

/** Checks an entry before it goes to the database (which checks again). */
export function entryProblem(startedAt: string | null, endedAt: string | null, breakMinutes: number, now: Date): EntryProblem | null {
  if (!startedAt || !endedAt) return 'missing';
  const span = (Date.parse(endedAt) - Date.parse(startedAt)) / 60000;
  if (span <= 0) return 'order';
  if (span > 16 * MINUTES_PER_HOUR) return 'tooLong';
  if (!Number.isInteger(breakMinutes) || breakMinutes < 0 || breakMinutes >= span) return 'break';
  if (Date.parse(endedAt) > now.getTime() + 5 * 60000) return 'future';
  return null;
}

export function emptyDraft(): EmployeeDraft {
  return {
    full_name: '', email: '', phone: '', job_title: '', employment_type: 'parttime', weekly_hours: '',
    start_date: '', end_date: '', admin_user_id: '', checklist: {}, notes: '',
  };
}

export function draftOf(employee: Employee): EmployeeDraft {
  return {
    full_name: employee.full_name,
    email: employee.email ?? '',
    phone: employee.phone ?? '',
    job_title: employee.job_title ?? '',
    employment_type: employee.employment_type,
    weekly_hours: employee.weekly_hours === null ? '' : String(employee.weekly_hours),
    start_date: employee.start_date ?? '',
    end_date: employee.end_date ?? '',
    admin_user_id: employee.admin_user_id ?? '',
    checklist: { ...employee.checklist },
    notes: employee.notes ?? '',
  };
}

export type DraftProblem = 'name' | 'hours' | 'dates' | 'email';

export function draftProblem(draft: EmployeeDraft): DraftProblem | null {
  if (!draft.full_name.trim()) return 'name';
  if (draft.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email.trim())) return 'email';
  if (draft.weekly_hours.trim()) {
    const hours = Number(draft.weekly_hours.replace(',', '.'));
    if (!Number.isFinite(hours) || hours < 0 || hours > 60) return 'hours';
  }
  if (draft.start_date && draft.end_date && draft.end_date < draft.start_date) return 'dates';
  return null;
}

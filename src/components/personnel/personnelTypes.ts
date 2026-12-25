export const CHECKLIST_KEYS = ['contract', 'sofortmeldung', 'id_notice', 'privacy'] as const;
export type ChecklistKey = (typeof CHECKLIST_KEYS)[number];

export const EMPLOYMENT_TYPES = ['fulltime', 'parttime', 'minijob', 'trainee', 'other'] as const;
export type EmploymentType = (typeof EMPLOYMENT_TYPES)[number];

export const DOCUMENT_KINDS = ['contract', 'id_notice', 'conditions', 'id', 'certificate', 'payroll', 'other'] as const;
export type DocumentKind = (typeof DOCUMENT_KINDS)[number];

export interface Employee {
  id: string;
  full_name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  employment_type: EmploymentType;
  weekly_hours: number | null;
  start_date: string | null;
  end_date: string | null;
  admin_user_id: string | null;
  specialist_id?: string | null;
  has_pin?: boolean;
  checklist: Partial<Record<ChecklistKey, string>>;
  notes: string | null;
  archived_at: string | null;
  login_email: string | null;
  open_entry: { id: string; started_at: string } | null;
  month_minutes: number;
  month_signed: boolean;
  document_count: number;
}

export interface ShopLogin {
  id: string;
  email: string;
  full_name: string | null;
}

export interface PersonnelOverview {
  is_manager: boolean;
  self_id: string | null;
  month: string;
  today?: string;
  employees: Employee[];
  logins: ShopLogin[];
}

export interface TimeEntry {
  id: string;
  employee_id: string;
  work_date: string;
  started_at: string;
  ended_at: string | null;
  break_minutes: number;
  source: 'clock' | 'manual';
  note: string | null;
  voided_at: string | null;
  void_reason: string | null;
  minutes: number;
}

export interface EntrySnapshot {
  started_at: string;
  ended_at: string | null;
  break_minutes: number;
  note: string | null;
}

export interface TimeChange {
  entry_id: string;
  action: 'created' | 'changed' | 'voided';
  reason: string | null;
  before: EntrySnapshot | null;
  after: EntrySnapshot | null;
  changed_at: string;
  changed_by: string | null;
}

export interface MonthData {
  month: string;
  entries: TimeEntry[];
  changes: TimeChange[];
  signoff: { signed_at: string; total_minutes: number; signed_by: string | null } | null;
}

export interface PersonnelDocument {
  id: string;
  employee_id: string;
  kind: DocumentKind;
  file_path: string;
  file_name: string;
  size_bytes: number;
  keep_until: string | null;
  uploaded_at: string;
  doc_year: number;
}

/** What the employee form edits (sent to team_save_employee as JSON). */
export interface EmployeeDraft {
  full_name: string;
  email: string;
  phone: string;
  job_title: string;
  employment_type: EmploymentType;
  weekly_hours: string;
  start_date: string;
  end_date: string;
  admin_user_id: string;
  checklist: Partial<Record<ChecklistKey, string>>;
  notes: string;
}

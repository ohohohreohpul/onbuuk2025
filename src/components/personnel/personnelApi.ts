import { supabase } from '../../lib/supabase';
import type {
  DocumentKind, Employee, EmployeeDraft, MonthData, PersonnelDocument, PersonnelOverview,
} from './personnelTypes';

const BUCKET = 'team-documents';
const SIGNED_URL_SECONDS = 60;

/** Database messages the app turns into plain words (see personnelText `error_*`). */
export type PersonnelErrorCode =
  | 'not_allowed' | 'month_signed' | 'overlap' | 'reason' | 'still_in' | 'open_too_long'
  | 'future' | 'archived' | 'upload' | 'keep'
  | 'pin_invalid' | 'pin_taken' | 'pin_locked' | 'no_pin' | 'records_kept' | 'plan_needed' | 'unknown';

const MESSAGE_CODES: [string, PersonnelErrorCode][] = [
  ['Not allowed', 'not_allowed'],
  ['Month signed', 'month_signed'],
  ['Overlaps another entry', 'overlap'],
  ['Reason needed', 'reason'],
  ['Still clocked in', 'still_in'],
  ['Open too long', 'open_too_long'],
  ['End in the future', 'future'],
  ['Employee archived', 'archived'],
  ['Document must be kept', 'keep'],
  ['PIN invalid', 'pin_invalid'],
  ['PIN taken', 'pin_taken'],
  ['PIN locked', 'pin_locked'],
  ['No PIN', 'no_pin'],
  ['Records must be kept', 'records_kept'],
  ['Personnel plan needed', 'plan_needed'],
];

export class PersonnelError extends Error {
  constructor(readonly code: PersonnelErrorCode, message: string) {
    super(message);
  }
}

function toError(error: { message?: string } | null): PersonnelError {
  const message = error?.message ?? '';
  const code = MESSAGE_CODES.find(([text]) => message.includes(text))?.[1] ?? 'unknown';
  return new PersonnelError(code, message);
}

async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args);
  if (error) throw toError(error);
  return data as T;
}

export const loadOverview = (month: string) => rpc<PersonnelOverview>('team_overview', { p_month: month });

export interface BookingStaff { id: string; name: string }

/** People in the booking calendar who are not in Personal yet. */
export const loadBookingStaff = () => rpc<BookingStaff[]>('team_booking_staff', {});

export const importBookingStaff = (ids: string[]) => rpc<number>('team_import_specialists', { p_ids: ids });

export function saveEmployee(id: string | null, draft: EmployeeDraft): Promise<Employee> {
  const data = {
    ...draft,
    full_name: draft.full_name.trim(),
    weekly_hours: draft.weekly_hours.trim().replace(',', '.'),
  };
  return rpc<Employee>('team_save_employee', { p_id: id, p_data: data });
}

export const archiveEmployee = (id: string, archive: boolean) =>
  rpc<void>('team_archive_employee', { p_id: id, p_archive: archive });

export const clock = (employeeId: string) =>
  rpc<{ state: 'in' | 'out' }>('team_clock', { p_employee_id: employeeId });

export const loadMonth = (employeeId: string, month: string) =>
  rpc<MonthData>('team_month', { p_employee_id: employeeId, p_month: month });

export interface EntryInput {
  entryId: string | null;
  employeeId: string;
  startedAt: string;
  endedAt: string;
  breakMinutes: number;
  note: string;
  reason: string;
}

export const saveEntry = (input: EntryInput) => rpc<string>('team_save_entry', {
  p_entry_id: input.entryId,
  p_employee_id: input.employeeId,
  p_started_at: input.startedAt,
  p_ended_at: input.endedAt,
  p_break_minutes: input.breakMinutes,
  p_note: input.note,
  p_reason: input.reason,
});

export const voidEntry = (entryId: string, reason: string) =>
  rpc<void>('team_void_entry', { p_entry_id: entryId, p_reason: reason });

export const signMonth = (employeeId: string, month: string) =>
  rpc<MonthData>('team_sign_month', { p_employee_id: employeeId, p_month: month });

export const loadDocuments = (employeeId: string) =>
  rpc<PersonnelDocument[]>('team_documents', { p_employee_id: employeeId });

function safeFileName(name: string): string {
  const cleaned = name.normalize('NFKD').replace(/[^\w.-]+/g, '_').replace(/_+/g, '_');
  return cleaned.slice(-80) || 'file';
}

/** Uploads to <business>/<employee>/<random>-<name> and registers it. */
export async function uploadDocument(
  businessId: string, employeeId: string, file: File, kind: DocumentKind, keepUntil: string | null, year: number,
): Promise<PersonnelDocument> {
  const path = `${businessId}/${employeeId}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new PersonnelError('upload', error.message);
  try {
    return await rpc<PersonnelDocument>('team_add_document', {
      p_employee_id: employeeId, p_kind: kind, p_path: path, p_file_name: file.name, p_size: file.size, p_keep_until: keepUntil, p_year: year,
    });
  } catch (registerError) {
    // Do not leave an unlisted file behind.
    await supabase.storage.from(BUCKET).remove([path]);
    throw registerError;
  }
}

export const setDocumentYear = (documentId: string, year: number) =>
  rpc<PersonnelDocument>('team_set_document_year', { p_id: documentId, p_year: year });

export async function openDocument(path: string): Promise<string> {
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error || !data) throw new PersonnelError('unknown', error?.message ?? '');
  return data.signedUrl;
}

export async function deleteDocument(id: string): Promise<void> {
  const path = await rpc<string>('team_delete_document', { p_id: id });
  const { error } = await supabase.storage.from(BUCKET).remove([path]);
  if (error) console.error('Personnel file left in storage', path, error.message);
}

// PIN clock, delete for mistakes, bookable ---------------------------------------------

export const setPin = (employeeId: string, pin: string | null) => rpc<void>('team_set_pin', { p_employee_id: employeeId, p_pin: pin });

export interface KioskPerson { id: string; name: string; has_pin: boolean; started_at: string | null; break_started_at?: string | null }
export interface KioskData { has_exit_code: boolean; people: KioskPerson[] }
export interface KioskResult { state: 'in' | 'out' | 'wrong_pin'; name?: string; started_at?: string }

export const loadKiosk = () => rpc<KioskData>('team_kiosk_people', {});
export const kioskClock = (employeeId: string, pin: string) => rpc<KioskResult>('team_kiosk_clock', { p_employee_id: employeeId, p_pin: pin });

export type KioskAction = 'in' | 'break_start' | 'break_end' | 'out';
export interface KioskState {
  state: 'out' | 'in' | 'break' | 'wrong_pin';
  name?: string;
  started_at?: string | null;
  break_started_at?: string | null;
  break_minutes?: number;
  today_minutes?: number;
  month_minutes?: number;
  action?: KioskAction;
}
export const kioskStatus = (employeeId: string, pin: string) => rpc<KioskState>('team_kiosk_status', { p_employee_id: employeeId, p_pin: pin });
export const kioskAction = (employeeId: string, pin: string, action: KioskAction) =>
  rpc<KioskState>('team_kiosk_action', { p_employee_id: employeeId, p_pin: pin, p_action: action });
export const setKioskCode = (code: string) => rpc<void>('team_set_kiosk_code', { p_code: code });
export const checkKioskCode = (code: string) => rpc<boolean>('team_check_kiosk_code', { p_code: code });

/** Deletes a person entered by mistake and their files; refused once records must be kept. */
export async function deleteEmployee(id: string): Promise<void> {
  const paths = await rpc<string[]>('team_delete_employee', { p_id: id });
  if (paths.length === 0) return;
  const { error } = await supabase.storage.from(BUCKET).remove(paths);
  if (error) console.error('Personnel files left in storage', paths, error.message);
}

export const makeBookable = (employeeId: string) => rpc<string>('team_make_bookable', { p_employee_id: employeeId });

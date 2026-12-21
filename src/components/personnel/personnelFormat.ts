import { PersonnelError } from './personnelApi';
import type { PersonnelText } from './personnelText';

export function formatTime(iso: string, locale: string): string {
  return new Date(iso).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
}

export function formatDay(isoDay: string, locale: string): string {
  return new Date(`${isoDay}T12:00:00`).toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit' });
}

export function formatDate(iso: string, locale: string): string {
  return new Date(iso.length === 10 ? `${iso}T12:00:00` : iso).toLocaleDateString(locale, { day: '2-digit', month: '2-digit', year: 'numeric' });
}

export function formatMonth(month: string, locale: string): string {
  return new Date(`${month}T12:00:00`).toLocaleDateString(locale, { month: 'long', year: 'numeric' });
}

/** Plain words for anything an action throws. */
export function errorText(error: unknown, t: PersonnelText): string {
  if (error instanceof PersonnelError) return t[`error_${error.code}`];
  return t.error_unknown;
}

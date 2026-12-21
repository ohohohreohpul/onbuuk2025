import { Building2, CalendarDays, FileText, Scale, UsersRound, type LucideIcon } from 'lucide-react';
import type { AppKey } from '../../lib/suite/apps';

/** One flat outline icon per app, shared by the launcher and the Apps page. */
export const APP_ICONS: Record<AppKey, LucideIcon> = {
  booking: CalendarDays,
  invoices: FileText,
  legal: Scale,
  personnel: UsersRound,
  'client-portal': Building2,
};

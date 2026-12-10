import { supabase } from '../../lib/supabase';
import type { EmailSenderForm } from './emailSenderForm';

export interface EmailSender {
  from_email: string;
  smtp_host: string;
  smtp_username: string;
  has_secret: boolean;
}

export async function loadEmailSender(agencyId: string): Promise<EmailSender | null> {
  const { data, error } = await supabase.rpc('agency_get_email_sender', { p_agency_id: agencyId });
  if (error) throw new Error(error.message);
  return (data as EmailSender | null) ?? null;
}

/** The password is write-only: it is sent once and never read back. */
export async function saveEmailSender(agencyId: string, form: EmailSenderForm): Promise<void> {
  const { error } = await supabase.rpc('agency_save_email_sender', {
    p_agency_id: agencyId,
    p_provider: 'smtp',
    p_from_email: form.fromEmail.trim(),
    p_smtp_host: form.server.trim(),
    p_smtp_port: 465,
    p_smtp_username: form.username.trim(),
    p_secret: form.password || null,
  });
  if (error) throw new Error(error.message);
}

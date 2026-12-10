/**
 * Login emails on an agency's own address come from the agency's own mailbox
 * (edge function send-login-email). Until the agency has set one up, the standard
 * Supabase email is used instead.
 */
import { supabase } from './supabase';
import { authReturnUrl } from './authHandoff';

export type LoginEmailKind = 'magiclink' | 'recovery';

function pageLanguage(): string {
  return (document.documentElement.lang || navigator.language || 'de').slice(0, 2).toLowerCase();
}

/** 'sent' when the agency mailbox handled it, 'fallback' when the standard email must be used. */
export async function sendAgencyLoginEmail(email: string, kind: LoginEmailKind): Promise<'sent' | 'fallback'> {
  const { data, error } = await supabase.functions.invoke('send-login-email', {
    body: {
      email: email.trim(),
      kind,
      host: window.location.host,
      redirectTo: authReturnUrl('/reset-password'),
      language: pageLanguage(),
    },
  });
  if (error) throw new Error('Could not send the email. Please try again.');
  return data?.fallback ? 'fallback' : 'sent';
}

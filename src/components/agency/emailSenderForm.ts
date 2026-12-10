/** The portal form for the agency email sender, and its checks (no network). */
export interface EmailSenderForm {
  fromEmail: string;
  server: string;
  username: string;
  password: string;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const SERVER = /^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

/** Field → error key; empty when the form can be saved. */
export function emailSenderErrors(form: EmailSenderForm, hasStoredPassword: boolean): Partial<Record<keyof EmailSenderForm, string>> {
  const errors: Partial<Record<keyof EmailSenderForm, string>> = {};
  if (!EMAIL.test(form.fromEmail.trim())) errors.fromEmail = 'invalidEmail';
  if (!SERVER.test(form.server.trim())) errors.server = 'invalidServer';
  if (!form.username.trim()) errors.username = 'invalidEmail';
  if (!hasStoredPassword && !form.password) errors.password = 'passwordNeeded';
  return errors;
}

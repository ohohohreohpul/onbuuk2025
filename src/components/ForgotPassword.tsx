import { useState } from 'react';
import { ArrowLeft, Mail } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { authReturnUrl } from '../lib/authHandoff';
import { sendAgencyLoginEmail } from '../lib/agencyLoginEmail';
import { useTenant } from '../lib/tenantContext';
import { fillText } from '../lib/bookingLanguage';
import AuthShell, { AUTH_ERROR, AUTH_INPUT, AUTH_LINK, AUTH_PRIMARY } from './auth/AuthShell';
import { authText } from './auth/authText';

export function BackToSignIn({ label }: { label: string }) {
  return (
    <a href="/login" className="inline-flex items-center gap-2 text-sm font-medium text-stone-500 transition-colors hover:text-[#1A1714]">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />{label}
    </a>
  );
}

export function ForgotPassword() {
  const { hostKind } = useTenant();
  const t = authText();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      // On an agency address the email comes from the agency's own mailbox.
      const handled = hostKind === 'agency' && (await sendAgencyLoginEmail(email, 'recovery')) === 'sent';
      if (!handled) {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: authReturnUrl('/reset-password') });
        if (resetError) throw resetError;
      }
      setSuccess(true);
    } catch (err) {
      console.error('Password reset email failed:', err);
      setError(t.sendFailed);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <AuthShell
        icon={<Mail className="h-5 w-5" strokeWidth={1.8} />}
        title={t.checkTitle}
        subtitle={<>{fillText(t.checkReset, { email })}<br />{t.checkNote}</>}
      >
        <div className="text-center"><BackToSignIn label={t.backToSignIn} /></div>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t.forgotTitle} subtitle={t.forgotHint} above={<BackToSignIn label={t.back} />}>
      {error && <p role="alert" className={AUTH_ERROR}>{error}</p>}
      <form onSubmit={handleSubmit} className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-stone-700">{t.email}</span>
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={AUTH_INPUT} placeholder="name@example.com" autoComplete="email" required />
        </label>
        <button type="submit" disabled={loading} className={AUTH_PRIMARY}>{loading ? t.sending : t.send}</button>
      </form>
      <p className="mt-6 text-center text-sm text-stone-500">{t.remembered} <a href="/login" className={AUTH_LINK}>{t.signIn}</a></p>
    </AuthShell>
  );
}

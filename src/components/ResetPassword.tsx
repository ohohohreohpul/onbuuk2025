import { useEffect, useState } from 'react';
import { KeyRound } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { takeAuthLinkType } from '../lib/authLinkType';
import { isAgencyMember } from './agency/agencyApi';
import AppPreloader from './ui/AppPreloader';
import AuthShell, { AUTH_ERROR, AUTH_INPUT, AUTH_PRIMARY } from './auth/AuthShell';
import { authText } from './auth/authText';
import { BackToSignIn } from './ForgotPassword';

const MIN_PASSWORD_LENGTH = 8;
const AFTER_SAVE_REDIRECT_MS = 2500;

type Stage = 'checking' | 'invalid' | 'form' | 'saved';

/** After a magic link: remember the shop for the admin and go straight in. */
async function enterAfterMagicLink(userId: string, email: string | undefined): Promise<void> {
  const { data: adminUser, error } = await supabase
    .from('admin_users')
    .select('id, business_id, role, full_name, businesses(permalink)')
    .eq('user_id', userId)
    .eq('is_active', true)
    .maybeSingle();
  if (error) console.error('Could not load the admin account:', error);

  if (adminUser) {
    localStorage.setItem('admin_user', JSON.stringify({
      id: adminUser.id, email, full_name: adminUser.full_name, role: adminUser.role, is_active: true, business_id: adminUser.business_id,
    }));
    localStorage.setItem('current_business_id', adminUser.business_id);
    const permalink = (adminUser.businesses as { permalink?: string } | null)?.permalink;
    if (permalink) localStorage.setItem('business_permalink', permalink);
    const { error: lastLoginError } = await supabase.from('admin_users').update({ last_login: new Date().toISOString() }).eq('id', adminUser.id);
    if (lastLoginError) console.error('Could not save the last login:', lastLoginError);
    window.location.replace('/admin');
    return;
  }
  window.location.replace((await isAgencyMember()) ? '/agency' : '/admin');
}

/** Landing page of sign-in and password links. Magic links go straight in (only the loading mark shows). */
export function ResetPassword() {
  const t = authText();
  const [stage, setStage] = useState<Stage>('checking');
  const [isMagicLink, setIsMagicLink] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const isMagic = takeAuthLinkType() === 'magiclink';
    setIsMagicLink(isMagic);
    supabase.auth.getSession()
      .then(async ({ data: { session } }) => {
        if (!session) {
          setStage('invalid');
          return;
        }
        if (isMagic) {
          await enterAfterMagicLink(session.user.id, session.user.email);
          return;
        }
        setStage('form');
      })
      .catch((err) => {
        console.error('Could not check the link:', err);
        setStage('invalid');
      });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPassword.length < MIN_PASSWORD_LENGTH) return setError(t.tooShort);
    if (newPassword !== confirmPassword) return setError(t.mismatch);
    setSaving(true);
    const { error: updateError } = await supabase.auth.updateUser({ password: newPassword });
    setSaving(false);
    if (updateError) {
      console.error('Password update failed:', updateError);
      setError(t.saveFailed);
      return;
    }
    setStage('saved');
    setTimeout(() => window.location.replace('/login'), AFTER_SAVE_REDIRECT_MS);
  };

  if (stage === 'checking') return <AppPreloader label={isMagicLink ? t.signingIn : t.verifying} />;

  if (stage === 'invalid') {
    return (
      <AuthShell title={t.invalidTitle} subtitle={t.invalidHint}>
        <a href={isMagicLink ? '/login' : '/forgot-password'} className={AUTH_PRIMARY}>{t.requestNew}</a>
        <div className="mt-5 text-center"><BackToSignIn label={t.backToSignIn} /></div>
      </AuthShell>
    );
  }

  if (stage === 'saved') {
    return (
      <AuthShell icon={<KeyRound className="h-5 w-5" strokeWidth={1.8} />} title={t.savedTitle} subtitle={t.savedHint}>
        <a href="/login" className={AUTH_PRIMARY}>{t.signIn}</a>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t.newTitle} subtitle={t.newHint}>
      {error && <p role="alert" className={AUTH_ERROR}>{error}</p>}
      <form onSubmit={handleSubmit} className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-stone-700">{t.newPassword}</span>
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className={AUTH_INPUT} minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" required />
        </label>
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-stone-700">{t.confirmPassword}</span>
          <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className={AUTH_INPUT} minLength={MIN_PASSWORD_LENGTH} autoComplete="new-password" required />
        </label>
        <button type="submit" disabled={saving} className={AUTH_PRIMARY}>{saving ? t.saving : t.save}</button>
      </form>
    </AuthShell>
  );
}

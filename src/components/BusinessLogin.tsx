import { useState, useEffect } from 'react';
import { Mail, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { useTenant } from '../lib/tenantContext';
import { authReturnUrl } from '../lib/authHandoff';
import { fillText } from '../lib/bookingLanguage';
import AuthShell, { AUTH_ERROR, AUTH_INPUT, AUTH_LINK, AUTH_PRIMARY } from './auth/AuthShell';
import { authText } from './auth/authText';
import { isAgencyMember } from './agency/agencyApi';
import { sendAgencyLoginEmail } from '../lib/agencyLoginEmail';
import { isNativeApp } from '../lib/native/platform';

interface BusinessLoginProps {
  onBack: () => void;
  onLoginSuccess: () => void;
}

async function sendExistingLoginLink(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: authReturnUrl('/reset-password') },
  });
  // Unknown addresses fail here too; log it, but the page answers the same either way.
  if (error) console.error('Login link not sent:', error.message);
}

/** On an agency address the link comes from the agency's own mailbox (white label). */
async function sendAgencyLoginLink(email: string): Promise<void> {
  if ((await sendAgencyLoginEmail(email, 'magiclink')) === 'fallback') await sendExistingLoginLink(email);
}

export function BusinessLogin({ onBack, onLoginSuccess }: BusinessLoginProps) {
  // On a shop's or an agency's own address (white label) the page carries that
  // name only: no platform logo, no sign-up, and no Google (Google only accepts
  // pre-registered addresses).
  const { hostKind, brand } = useTenant();
  const isShopHost = hostKind === 'shop';
  const agencyBrand = hostKind === 'agency' ? brand : null;
  const isWhiteLabel = isShopHost || Boolean(agencyBrand);
  // The iOS app opens on this page: no way back to the website, no sign-up (that stays on the
  // web) and no Google (Google refuses sign-ins inside an app's web view; see docs/ios-app.md).
  const isNative = isNativeApp();
  const showPlatformOptions = !isWhiteLabel && !isNative;
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showMagicLink, setShowMagicLink] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const t = authText();

  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const errorParam = urlParams.get('error');
    if (errorParam) {
      setError(decodeURIComponent(errorParam));
    }
  }, []);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError('');

    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/admin`,
        },
      });

      if (error) throw error;
    } catch (err: any) {
      console.error('Google sign-in failed:', err);
      setError(t.googleFailed);
      setLoading(false);
    }
  };

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Agency address: team and client admins alike get the agency's email, and the
      // page answers the same for every address (never reveals who has an account).
      if (hostKind === 'agency') {
        await sendAgencyLoginLink(email);
        setMagicLinkSent(true);
        return;
      }

      // Only "is this an admin email?" is public; admin records are not.
      const { data: isAdminEmail, error: lookupError } = await supabase.rpc('is_admin_email', { p_email: email });
      if (lookupError) throw lookupError;

      if (!isAdminEmail) {
        setError(t.noAccount);
        setLoading(false);
        return;
      }

      const { error: magicLinkError } = await supabase.auth.signInWithOtp({
        email,
        options: {
          emailRedirectTo: authReturnUrl('/reset-password'),
        },
      });

      if (magicLinkError) throw magicLinkError;

      setMagicLinkSent(true);
    } catch (err: any) {
      console.error('Sign-in link failed:', err);
      setError(t.sendFailed);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (authError) throw authError;

      if (authData.user) {
        const { data: adminUser, error: adminError } = await supabase
          .from('admin_users')
          .select('id, business_id, role, full_name, businesses(permalink)')
          .eq('email', email)
          .eq('is_active', true)
          .maybeSingle();

        if (adminError || !adminUser) {
          if (await isAgencyMember()) {
            window.location.href = '/agency';
            return;
          }
          setError(t.noAccount);
          await supabase.auth.signOut();
          setLoading(false);
          return;
        }

        const adminUserData = {
          id: adminUser.id,
          email: email,
          full_name: adminUser.full_name,
          role: adminUser.role,
          is_active: true,
          business_id: adminUser.business_id,
        };

        localStorage.setItem('admin_user', JSON.stringify(adminUserData));
        localStorage.setItem('current_business_id', adminUser.business_id);

        const permalink = (adminUser.businesses as any)?.permalink;
        if (permalink) {
          localStorage.setItem('business_permalink', permalink);
        }

        await supabase
          .from('admin_users')
          .update({ last_login: new Date().toISOString() })
          .eq('id', adminUser.id);

        const role = adminUser.role;
        if (role === 'owner' || role === 'admin') {
          window.location.href = '/admin';
        } else if (role === 'staff') {
          window.location.href = '/staff';
        } else {
          window.location.href = '/admin';
        }
      }
    } catch (err: any) {
      console.error('Login error:', err);
      setError(t.badLogin);
      await supabase.auth.signOut();
    } finally {
      setLoading(false);
    }
  };

  if (magicLinkSent) {
    return (
      <AuthShell
        icon={<Mail className="h-5 w-5" strokeWidth={1.8} />}
        title={t.checkTitle}
        subtitle={<>{fillText(t.checkMagic, { email })}<br />{t.checkNote}</>}
      >
        <div className="text-center">
          <button type="button" onClick={() => { setMagicLinkSent(false); setShowMagicLink(false); }} className="text-sm font-medium text-stone-500 transition-colors hover:text-[#1A1714]">
            {t.backToSignIn}
          </button>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title={t.loginTitle}
      subtitle={t.loginHint}
      above={showPlatformOptions ? (
        <button type="button" onClick={onBack} className="text-sm font-medium text-stone-500 transition-colors hover:text-[#1A1714]">← {t.backShort}</button>
      ) : undefined}
    >
      {error && <p role="alert" className={AUTH_ERROR}>{error}</p>}

      {showPlatformOptions && (
        <>
          <button type="button" onClick={handleGoogleSignIn} disabled={loading}
            className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-stone-200 bg-white/80 text-[15px] font-medium text-[#1A1714] transition hover:border-stone-300 hover:bg-white disabled:opacity-60">
            <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {t.google}
          </button>
          <div className="my-6 flex items-center gap-3 text-xs text-stone-400">
            <span className="h-px flex-1 bg-stone-200" />{t.or}<span className="h-px flex-1 bg-stone-200" />
          </div>
        </>
      )}

      <form onSubmit={showMagicLink ? handleMagicLink : handleLogin} className="space-y-5">
        <label className="block">
          <span className="mb-2 block text-sm font-medium text-stone-700">{t.email}</span>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={AUTH_INPUT} placeholder="name@example.com" autoComplete="email" required />
        </label>

        {!showMagicLink && (
          <div>
            <label className="block">
              <span className="mb-2 block text-sm font-medium text-stone-700">{t.password}</span>
              <span className="relative block">
                <input id="password" type={showPassword ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)}
                  className={`${AUTH_INPUT} pr-12`} autoComplete="current-password" required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? t.hidePassword : t.showPassword}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-400 transition-colors hover:text-stone-700">
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </span>
            </label>
            <div className="mt-2 text-right"><a href="/forgot-password" className="text-sm text-stone-500 transition-colors hover:text-[#1A1714]">{t.forgotLink}</a></div>
          </div>
        )}

        <button type="submit" disabled={loading} className={AUTH_PRIMARY}>
          {loading ? (showMagicLink ? t.sending : t.signingInBtn) : (showMagicLink ? t.sendMagic : t.signIn)}
        </button>
      </form>

      <div className="mt-6 space-y-3 text-center text-sm">
        <button type="button" onClick={() => setShowMagicLink(!showMagicLink)} className="text-stone-500 underline-offset-4 transition-colors hover:text-[#1A1714] hover:underline">
          {showMagicLink ? t.usePassword : t.useMagic}
        </button>
        {showPlatformOptions && <p className="text-stone-500">{t.noAccountYet} <a href="/signup" className={AUTH_LINK}>{t.signUp}</a></p>}
      </div>
    </AuthShell>
  );
}

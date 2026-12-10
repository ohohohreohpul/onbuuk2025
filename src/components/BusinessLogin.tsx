import { useState, useEffect } from 'react';
import { ArrowLeft, Loader2, Mail, Lock, CheckCircle, Sparkles, Eye, EyeOff } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { BRAND_LOGO } from '@/lib/brand';
import { useTenant } from '../lib/tenantContext';
import { authReturnUrl } from '../lib/authHandoff';
import { brandInitials } from '@/lib/shopBrand';
import { isAgencyMember } from './agency/agencyApi';
import { sendAgencyLoginEmail } from '../lib/agencyLoginEmail';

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
  const { hostKind, businessName, brand } = useTenant();
  const isShopHost = hostKind === 'shop';
  const agencyBrand = hostKind === 'agency' ? brand : null;
  const isWhiteLabel = isShopHost || Boolean(agencyBrand);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [showMagicLink, setShowMagicLink] = useState(false);
  const [magicLinkSent, setMagicLinkSent] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    setIsLoaded(true);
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
      setError(err.message || 'Failed to sign in with Google');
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
        setError('No active account found with this email.');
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
      setError(err.message || 'Failed to send magic link. Please try again.');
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
          setError('No active account found. Please contact your administrator.');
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
      setError(err.message || 'Invalid credentials. Please try again.');
      await supabase.auth.signOut();
    } finally {
      setLoading(false);
    }
  };

  if (magicLinkSent) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
        {/* Background decorations */}
        <div className="absolute inset-0 gradient-mesh opacity-50 pointer-events-none" />
        <div className="absolute top-20 right-20 w-72 h-72 bg-[#1A1714]/10 rounded-full blur-3xl animate-pulse-slow" />
        <div className="absolute bottom-20 left-20 w-96 h-96 bg-[#A09990]/10 rounded-full blur-3xl animate-pulse-slow animation-delay-300" />
        
        <Card glass className="max-w-md w-full animate-scale-in relative z-10">
          <CardContent className="pt-8 pb-8">
            <div className="text-center">
              <div className="w-20 h-20 bg-gradient-to-br from-green-400 to-green-500 rounded-2xl flex items-center justify-center mx-auto mb-6 shadow-lg shadow-green-500/30">
                <CheckCircle className="w-10 h-10 text-white" />
              </div>
              <CardTitle className="text-3xl mb-3">
                Check Your Email
              </CardTitle>
              <CardDescription className="text-base mb-6">
                We've sent a magic link to <strong className="text-foreground">{email}</strong>
              </CardDescription>
              <p className="text-sm text-muted-foreground mb-8 px-4">
                Click the link in the email to sign in instantly. The link will expire in 1 hour.
              </p>
              <Button
                variant="ghost"
                onClick={() => {
                  setMagicLinkSent(false);
                  setShowMagicLink(false);
                }}
                className="hover:bg-[#1A1714]/10"
              >
                <ArrowLeft className="w-4 h-4 mr-2" />
                Back to sign in
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-slate-100 flex items-center justify-center p-4 relative overflow-hidden">
      {/* Background decorations */}
      <div className="absolute inset-0 gradient-mesh opacity-50 pointer-events-none" />
      <div className="absolute top-20 right-20 w-72 h-72 bg-[#1A1714]/10 rounded-full blur-3xl animate-pulse-slow" />
      <div className="absolute bottom-20 left-20 w-96 h-96 bg-[#A09990]/10 rounded-full blur-3xl animate-pulse-slow animation-delay-300" />

      <div className="max-w-md w-full relative z-10">
        {!agencyBrand && <Button
          variant="ghost"
          onClick={onBack}
          className={`mb-6 hover:bg-white/80 transform transition-all duration-500 ${isLoaded ? 'translate-x-0 opacity-100' : '-translate-x-4 opacity-0'}`}
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </Button>}

        <Card glass className={`shadow-2xl shadow-black/5 transform transition-all duration-700 ${isLoaded ? 'translate-y-0 opacity-100' : 'translate-y-8 opacity-0'}`}>
          <CardHeader className="text-center space-y-3 pb-2">
            {agencyBrand ? (
              agencyBrand.logo_url ? (
                <img src={agencyBrand.logo_url} alt={agencyBrand.name} className="h-12 object-contain mx-auto" />
              ) : (
                <span className="flex items-center justify-center gap-2.5">
                  <span aria-hidden="true" className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-sm font-bold text-white"
                    style={{ backgroundColor: agencyBrand.primary_color }}>{brandInitials(agencyBrand.name)}</span>
                  <span className="text-lg font-semibold text-[#1A1714]">{agencyBrand.name}</span>
                </span>
              )
            ) : isShopHost ? (
              <p className="text-lg font-semibold text-[#1A1714]">{businessName}</p>
            ) : (
              <div className="relative inline-block mx-auto mb-2">
                <div className="absolute inset-0 bg-[#1A1714]/20 blur-2xl rounded-full scale-150" />
                <img
                  src={BRAND_LOGO}
                  alt="Zenno"
                  className="h-12 object-contain mx-auto relative"
                />
              </div>
            )}
            <CardTitle className="text-3xl">Sign In</CardTitle>
            <CardDescription className="text-base">
              Welcome back! Sign in to your account
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-6 pt-4">
            {error && (
              <Alert variant="destructive" className="animate-fade-in border-red-200 bg-red-50/80 backdrop-blur-sm">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            )}

            {!isWhiteLabel && (
              <>
            <Button
              onClick={handleGoogleSignIn}
              disabled={loading}
              type="button"
              variant="outline"
              className="w-full h-12 bg-white/70 hover:bg-white hover:shadow-md transition-all duration-200"
              size="lg"
            >
              <svg className="w-5 h-5 mr-3" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
            </Button>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <Separator className="bg-gray-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-white/80 backdrop-blur-sm px-3 text-muted-foreground rounded-full">or</span>
              </div>
            </div>
              </>
            )}

            <form onSubmit={showMagicLink ? handleMagicLink : handleLogin} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email" className="text-sm font-medium">Email Address</Label>
                <div className="relative group">
                  <Mail className="absolute left-4 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4 group-focus-within:text-[#1A1714] transition-colors" />
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-11 h-12 bg-white/70 hover:bg-white focus:bg-white"
                    placeholder="you@example.com"
                    required
                    glass
                  />
                </div>
              </div>

              {!showMagicLink && (
                <div className="space-y-2">
                  <Label htmlFor="password" className="text-sm font-medium">Password</Label>
                  <div className="relative group">
                    <Lock className="absolute left-4 top-1/2 transform -translate-y-1/2 text-muted-foreground w-4 h-4 group-focus-within:text-[#1A1714] transition-colors" />
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-11 pr-11 h-12 bg-white/70 hover:bg-white focus:bg-white"
                      placeholder="Enter your password"
                      required
                      glass
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-4 top-1/2 transform -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="text-right">
                    <a
                      href="/forgot-password"
                      className="text-sm text-[#1A1714] hover:text-[#2E2926] hover:underline transition-colors"
                    >
                      Forgot password?
                    </a>
                  </div>
                </div>
              )}

              <Button
                type="submit"
                disabled={loading}
                className="w-full h-12 bg-gradient-to-r from-[#1A1714] to-[#3D3833] hover:shadow-lg hover:shadow-[#1A1714]/25 transition-all duration-300"
                size="lg"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    {showMagicLink ? 'Sending link...' : 'Signing in...'}
                  </>
                ) : (
                  <>
                    {showMagicLink && <Sparkles className="w-4 h-4 mr-2" />}
                    {showMagicLink ? 'Send Magic Link' : 'Sign In'}
                  </>
                )}
              </Button>
            </form>

            <div className="text-center space-y-3 pt-2">
              <Button
                variant="link"
                onClick={() => setShowMagicLink(!showMagicLink)}
                className="text-sm text-[#1A1714] hover:text-[#2E2926]"
              >
                {showMagicLink ? 'Sign in with password instead' : 'Sign in with magic link instead'}
              </Button>
              {!isWhiteLabel && <p className="text-sm text-muted-foreground">
                Don't have an account?{' '}
                <a href="/signup" className="text-[#1A1714] font-semibold hover:text-[#2E2926] hover:underline transition-colors">
                  Sign up
                </a>
              </p>}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

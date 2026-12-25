import AppPreloader from '../ui/AppPreloader';
import { useState, useEffect, useRef } from 'react';
import WhatsNewModal from './whatsNew/WhatsNewModal';
import { RELEASE_120 } from './whatsNew/release120';
import InvoiceSetupGuide, { type GuideDestination } from './invoiceGuide/InvoiceSetupGuide';
import { INVOICE_GUIDE_EVENT, openInvoiceGuide } from './invoiceGuide/invoiceSetup';
import { requestSettingsTab } from '../../lib/settingsNavigation';
import AdminLayout from './AdminLayout';
import PlanGate from './billing/PlanGate';
import { queueOwnerEvent } from '../../lib/ownerTracking';
import BookingsView from './BookingsView';
import CustomersView from './CustomersView';
import ServicesView from './ServicesView';
import SpecialistsView from './SpecialistsView';
import TeamManagementView from './TeamManagementView';
import SettingsView from './SettingsView';
import PosHomeView from './PosHomeView';
import ReceptionistView from './receptionist/ReceptionistView';
import { LoyaltyRewardsView } from './LoyaltyRewardsView';
import NoShowFeesView from './NoShowFeesView';
import TaxReportsView from './TaxReportsView';
import ProductsView from './ProductsView';
import AiAgentsView from './AiAgentsView';
import MarketingView from './marketing/MarketingView';
import SocialView from './social/SocialView';
import LegalView from '../legal/LegalView';
import PersonnelView from '../personnel/PersonnelView';
import { adminAuth } from '../../lib/adminAuth';
import { AdminLanguageProvider } from '../../lib/adminLanguage';
import { supabase } from '../../lib/supabase';
import { useTenant, type TenantInfo } from '../../lib/tenantContext';
import { executeWithTimeout } from '../../lib/queryUtils';
import { BRAND_LOGO } from '../../lib/brand';
import { agencyAdminUser, endAgencySession, getAgencySession, isAgencyAdminId } from '../../lib/agencySession';
import { isAgencyMember, resumeAgencySession } from '../agency/agencyApi';
import { isAppOn } from '../../lib/suite/apps';
import { useAppSwitches } from '../../lib/suite/useSuiteApps';

const AUTH_CHECK_TIMEOUT = 15000;

// The app's own parameters (page, settings tab, results coming back from Stripe).
const KEPT_PARAMS = ['view', 'tab', 'upgrade', 'credits', 'connect_return', 'connect_refresh'];

/** Drops sign-in leftovers (OAuth hash, tokens) from the address but keeps the open page. */
function cleanAdminUrl() {
  const current = new URLSearchParams(window.location.search);
  const kept = new URLSearchParams();
  for (const key of KEPT_PARAMS) {
    const value = current.get(key);
    if (value) kept.set(key, value);
  }
  const query = kept.toString();
  window.history.replaceState({}, document.title, query ? `/admin?${query}` : '/admin');
}
const OAUTH_PROCESSING_TIMEOUT = 60000;

/** The shop's permalink: already known when the address resolved to this shop, else one lookup. */
async function loadPermalink(businessId: string, tenant: Pick<TenantInfo, 'businessId' | 'subdomain'>): Promise<string | null> {
  if (tenant.businessId === businessId && tenant.subdomain) return tenant.subdomain;
  const businessResult = await executeWithTimeout(
    supabase
      .from('businesses')
      .select('permalink')
      .eq('id', businessId)
      .maybeSingle(),
    { timeout: 5000, retries: 2 }
  );
  if (businessResult.error) console.error('Could not load the shop address:', businessResult.error);
  return (businessResult.data as { permalink?: string } | null)?.permalink ?? null;
}

export default function Admin() {
  return (
    <AdminLanguageProvider>
      <AdminPanel />
    </AdminLanguageProvider>
  );
}

const LEGACY_VIEWS: Record<string, string> = { calendar: 'pos', dashboard: 'pos' };

function canonicalView(view: string | null): string | null {
  return view ? LEGACY_VIEWS[view] ?? view : null;
}

function AdminPanel() {
  const tenant = useTenant();
  const { brand: tenantBrand, isLoading: isTenantLoading } = tenant;
  // Read by the sign-in check below, which runs once on mount.
  const tenantRef = useRef(tenant);
  tenantRef.current = tenant;
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMessage, setLoadingMessage] = useState('Loading...');
  const appSwitches = useAppSwitches();
  const [currentView, setCurrentView] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedView = params.get('view');
    const validViews = new Set([
      'pos',
      'bookings',
      'customers',
      'services',
      'specialists',
      'staff',
      'loyalty',
      'tax',
      'fees',
      'products',
      'settings',
      'gift-cards',
      'agents',
      'marketing',
      'social',
      'receptionist',
      'legal',
      'personnel',
    ]);

    const view = canonicalView(requestedView);
    if (view && validViews.has(view)) return view;
    if (params.has('connect_return') || params.has('connect_refresh')) return 'settings';
    return 'pos';
  });

  // Old links (?view=calendar / ?view=dashboard) now open the POS; show the new address.
  useEffect(() => {
    const url = new URL(window.location.href);
    const requested = url.searchParams.get('view');
    if (requested && canonicalView(requested) !== requested) {
      url.searchParams.set('view', canonicalView(requested) as string);
      window.history.replaceState(window.history.state, '', url);
    }
  }, []);

  // Keep ?view= in the address bar so Back, refresh and shared links work.
  const navigate = (target: string) => {
    const view = canonicalView(target) as string;
    setCurrentView(view);
    const url = new URL(window.location.href);
    if (url.searchParams.get('view') === view) return;
    url.searchParams.set('view', view);
    window.history.pushState({ view }, '', url);
  };

  const [isInvoiceGuideOpen, setIsInvoiceGuideOpen] = useState(false);
  useEffect(() => {
    const open = () => setIsInvoiceGuideOpen(true);
    window.addEventListener(INVOICE_GUIDE_EVENT, open);
    return () => window.removeEventListener(INVOICE_GUIDE_EVENT, open);
  }, []);
  const navigateFromGuide = ({ view, settingsTab }: GuideDestination) => {
    if (settingsTab) requestSettingsTab(settingsTab);
    navigate(view);
  };

  useEffect(() => {
    const onPopState = () => {
      const view = new URLSearchParams(window.location.search).get('view');
      setCurrentView(canonicalView(view) || 'pos');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);
  const processingOAuthRef = useRef(false);
  const authCheckTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const mountedRef = useRef(true);

  useEffect(() => {
    let mounted = true;
    mountedRef.current = true;

    authCheckTimeoutRef.current = setTimeout(() => {
      if (mountedRef.current && loading) {
        console.error('Auth check timeout - redirecting to login');
        window.location.href = '/login?error=timeout';
      }
    }, AUTH_CHECK_TIMEOUT);

    const generateUniquePermalink = (): string => {
      return `biz-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    };

    const handleOAuthCallback = async (session: any) => {
      if (!mounted || processingOAuthRef.current) return;
      processingOAuthRef.current = true;

      const oauthTimeout = setTimeout(() => {
        if (processingOAuthRef.current && mounted) {
          console.error('OAuth processing timeout');
          processingOAuthRef.current = false;
          window.location.href = '/login?error=oauth_timeout';
        }
      }, OAUTH_PROCESSING_TIMEOUT);

      const finishSignIn = () => {
        cleanAdminUrl();
        if (authCheckTimeoutRef.current) {
          clearTimeout(authCheckTimeoutRef.current);
          authCheckTimeoutRef.current = null;
        }
        if (mounted) {
          setIsAuthenticated(true);
          setLoading(false);
        }
      };

      try {
        // Agency staff working inside a client shop (assist mode).
        const agencySession = getAgencySession();
        if (agencySession) {
          clearTimeout(oauthTimeout);
          if (await resumeAgencySession(agencySession)) {
            const fullName = session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || 'Agency';
            localStorage.setItem('admin_user', JSON.stringify(agencyAdminUser(agencySession, session.user.email, fullName)));
            finishSignIn();
          } else {
            endAgencySession();
            window.location.replace('/agency');
          }
          return;
        }

        const adminUserResult = await executeWithTimeout(
          supabase
            .from('admin_users')
            .select('id, business_id, role, full_name')
            .eq('email', session.user.email)
            .eq('is_active', true)
            .maybeSingle(),
          { timeout: 10000, retries: 3 }
        );

        if (adminUserResult.error) {
          throw new Error(adminUserResult.error.message);
        }

        const adminUser = adminUserResult.data;
        const permalink = adminUser ? await loadPermalink(adminUser.business_id, tenantRef.current) : null;

        clearTimeout(oauthTimeout);

        if (adminUser) {
          const adminUserData = {
            id: adminUser.id,
            email: session.user.email,
            full_name: adminUser.full_name,
            role: adminUser.role,
            is_active: true,
            business_id: adminUser.business_id,
          };

          localStorage.setItem('admin_user', JSON.stringify(adminUserData));
          localStorage.setItem('current_business_id', adminUser.business_id);

          if (permalink) {
            localStorage.setItem('business_permalink', permalink);
          }

          executeWithTimeout(
            supabase
              .from('admin_users')
              .update({ last_login: new Date().toISOString() })
              .eq('id', adminUser.id),
            { timeout: 8000, retries: 1 }
          ).catch(err => console.error('Failed to update last login:', err));

          cleanAdminUrl();

          if (authCheckTimeoutRef.current) {
            clearTimeout(authCheckTimeoutRef.current);
            authCheckTimeoutRef.current = null;
          }

          if (mounted) {
            setIsAuthenticated(true);
            setLoading(false);
          }
        } else if (await isAgencyMember()) {
          // Agency logins have no shop of their own: their home is the agency portal.
          clearTimeout(oauthTimeout);
          window.location.replace('/agency');
          return;
        } else {
          if (mounted) {
            setLoadingMessage('Setting up your account...');
            setLoading(true);
          }

          const uniquePermalink = generateUniquePermalink();
          const fullName = session.user.user_metadata?.full_name || session.user.user_metadata?.name || session.user.email?.split('@')[0] || 'User';

          const businessResult = await executeWithTimeout(
            supabase
              .from('businesses')
              .insert({
                name: null,
                permalink: uniquePermalink,
                business_type: null,
                phone: null,
                address: null,
                plan_type: 'free',
                is_active: true,
                owner_id: session.user.id,
                custom_logo_url: BRAND_LOGO,
                profile_completed: false,
              })
              .select()
              .single(),
            { timeout: 15000, retries: 3 }
          );

          if (businessResult.error) {
            if (businessResult.error.message?.includes('23505')) {
              throw new Error('Unable to create unique business permalink. Please try again.');
            }
            throw businessResult.error;
          }

          const business = businessResult.data;

          const adminInsertResult = await executeWithTimeout(
            supabase
              .from('admin_users')
              .insert({
                business_id: business.id,
                email: session.user.email,
                password_hash: null,
                full_name: fullName,
                role: 'owner',
                is_owner: true,
                is_active: true,
                user_id: session.user.id,
              })
              .select()
              .single(),
            { timeout: 12000, retries: 3 }
          );

          if (adminInsertResult.error) {
            if (adminInsertResult.error.message?.includes('23505')) {
              throw new Error('An account with this email already exists.');
            }
            throw adminInsertResult.error;
          }

          // Default booking colours are seeded by the database when the
          // business row is created (initialize_business_defaults).

          queueOwnerEvent('CompleteRegistration', { content_name: 'google' });

          const adminUserData = {
            id: adminInsertResult.data.id,
            email: adminInsertResult.data.email,
            full_name: adminInsertResult.data.full_name,
            role: adminInsertResult.data.role,
            is_active: adminInsertResult.data.is_active,
            business_id: adminInsertResult.data.business_id,
          };
          localStorage.setItem('admin_user', JSON.stringify(adminUserData));

          localStorage.setItem('current_business_id', business.id);
          localStorage.setItem('business_permalink', business.permalink);

          cleanAdminUrl();

          if (authCheckTimeoutRef.current) {
            clearTimeout(authCheckTimeoutRef.current);
            authCheckTimeoutRef.current = null;
          }

          // The tenant context was resolved before this shop existed; reload so
          // every admin screen picks it up.
          if (mounted) {
            window.location.replace('/admin');
          }
        }
      } catch (err: any) {
        console.error('OAuth callback error:', err);
        clearTimeout(oauthTimeout);
        processingOAuthRef.current = false;

        if (mounted) {
          setLoading(false);
          setIsAuthenticated(false);
        }

        await supabase.auth.signOut().catch(e => console.error('Failed to sign out:', e));

        if (mounted) {
          setTimeout(() => {
            window.location.href = '/login?error=' + encodeURIComponent(err.message || 'Failed to complete sign in');
          }, 100);
        }
      } finally {
        processingOAuthRef.current = false;
        clearTimeout(oauthTimeout);
      }
    };

    const checkAuth = async () => {
      try {
        const { data: { session } } = await Promise.race([
          supabase.auth.getSession(),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error('Session check timeout')), 8000)
          )
        ]);

        if (!session) {
          if (mounted) {
            setLoading(false);
            window.location.href = '/login';
          }
          return;
        }

        await handleOAuthCallback(session);
      } catch (err: any) {
        console.error('Auth check error:', err);
        if (mounted) {
          setLoading(false);
          if (err.message === 'Session check timeout') {
            window.location.href = '/login?error=timeout';
          } else {
            window.location.href = '/login';
          }
        }
      }
    };

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session && !processingOAuthRef.current && mounted) {
        (async () => {
          await handleOAuthCallback(session);
        })();
      } else if (event === 'SIGNED_OUT' && mounted) {
        window.location.href = '/login';
      }
    });

    checkAuth();

    return () => {
      mounted = false;
      mountedRef.current = false;
      if (authCheckTimeoutRef.current) {
        clearTimeout(authCheckTimeoutRef.current);
      }
      authListener.subscription.unsubscribe();
    };
  }, []);

  const handleLogout = async () => {
    await adminAuth.logout();
    window.location.href = '/login';
  };

  if (loading || !isAuthenticated) {
    return (
      <AppPreloader key="loading-screen" label={loadingMessage || 'Loading'} />
    );
  }

  const renderView = () => {
    switch (currentView) {
      case 'pos':
        return <PosHomeView onNavigate={navigate} />;
      case 'bookings':
        return <BookingsView onNavigate={navigate} />;
      case 'customers':
        return <CustomersView />;
      case 'services':
        return <ServicesView />;
      case 'specialists':
        return <SpecialistsView />;
      case 'staff':
        return <TeamManagementView />;
      case 'loyalty':
        return <LoyaltyRewardsView />;
      case 'tax':
        return <TaxReportsView />;
      case 'fees':
        return <NoShowFeesView />;
      case 'products':
        return <ProductsView />;
      case 'settings':
        return <SettingsView />;
      case 'gift-cards':
        return <LoyaltyRewardsView />;
      case 'receptionist':
        return <ReceptionistView onNavigate={navigate} />;
      case 'agents':
        return <AiAgentsView />;
      case 'marketing':
        return <MarketingView />;
      case 'social':
        return <SocialView onNavigate={navigate} />;
      case 'legal':
      case 'personnel': {
        // Side apps open only when switched on for this shop (links and old bookmarks included).
        if (!appSwitches.isLoaded) return null;
        if (!isAppOn(currentView, appSwitches.switches)) return <PosHomeView onNavigate={navigate} />;
        return currentView === 'legal' ? <LegalView /> : <PersonnelView />;
      }
      default:
        return <PosHomeView onNavigate={navigate} />;
    }
  };

  return (
    <PlanGate onLogout={handleLogout}>
      <AdminLayout
        currentView={currentView}
        onViewChange={navigate}
        onLogout={handleLogout}
      >
        {renderView()}
        {/* Zenno release notes; agency clients hear about updates from their agency (white label). */}
        {!isTenantLoading && !tenantBrand && !isAgencyAdminId(adminAuth.getCurrentUser()?.id) && <WhatsNewModal announcement={RELEASE_120} onFinalAction={openInvoiceGuide} />}
        {isInvoiceGuideOpen && (
          <InvoiceSetupGuide onClose={() => setIsInvoiceGuideOpen(false)} onNavigate={navigateFromGuide} />
        )}
      </AdminLayout>
    </PlanGate>
  );
}

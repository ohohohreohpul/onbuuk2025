import { useCallback, useEffect, useState } from 'react';
import { Globe, Landmark, Loader2, LogOut, Mail, Palette, Plus, Store } from 'lucide-react';
import { AdminLanguageProvider } from '../../lib/adminLanguage';
import { supabase } from '../../lib/supabase';
import { endAgencySession, startAgencySession } from '../../lib/agencySession';
import { useAgencyText } from './useAgencyText';
import { loadAgencyOverview, loadMyAgencies, type AgencyClient, type AgencyOverview, type MyAgency } from './agencyApi';
import AgencySummaryTiles from './AgencySummaryTiles';
import ClientList from './ClientList';
import ClientModal from './backoffice/ClientModal';
import StatusFilterBar from './backoffice/StatusFilterBar';
import { countByStatus, filterClientsByStatus, type StatusFilter } from './backoffice/clientStatus';
import { useBackofficeText } from './backoffice/useBackofficeText';
import NewClientModal from './NewClientModal';
import BrandingModal from './BrandingModal';
import EmailSenderModal from './EmailSenderModal';
import { EMAIL_SENDER_TEXT } from './emailSenderText';
import { useBrandedText } from '../../lib/useBrandedText';
import AddressModal from './AddressModal';
import AppLauncher from '../suite/AppLauncher';
import { primaryButton, secondaryButton } from './AgencyModal';
import InvoicesSection from './billing/InvoicesSection';
import InvoiceSettingsModal from './billing/InvoiceSettingsModal';
import { useAgencyBilling } from './billing/useAgencyBilling';
import { useBillingText } from './billing/useBillingText';

export default function AgencyPortal() {
  return (
    <AdminLanguageProvider>
      <AgencyPortalPage />
    </AdminLanguageProvider>
  );
}

type Dialog = { kind: 'new' } | { kind: 'branding' } | { kind: 'email' } | { kind: 'address' } | { kind: 'invoiceSettings' } | { kind: 'client'; clientId: string } | null;

const ADMIN_HOME = '/admin';

/** Only paths inside the shop admin may be opened from the portal. */
const safeAdminPath = (path?: string): string => (path && path.startsWith(`${ADMIN_HOME}?`) ? path : ADMIN_HOME);

function AgencyPortalPage() {
  const { t, isWhiteLabel } = useAgencyText();
  const { t: emailText } = useBrandedText(EMAIL_SENDER_TEXT);
  const [membership, setMembership] = useState<MyAgency | null>(null);
  const [overview, setOverview] = useState<AgencyOverview | null>(null);
  const [state, setState] = useState<'loading' | 'ready' | 'none' | 'error'>('loading');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [user, setUser] = useState<{ email: string; fullName: string } | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const { t: bo } = useBackofficeText();
  const { t: billingText } = useBillingText();
  const billing = useAgencyBilling(overview?.agency.id ?? null);

  const reload = useCallback(async (agencyId: string) => {
    setOverview(await loadAgencyOverview(agencyId));
  }, []);

  useEffect(() => {
    // Back in the portal: no client shop is open any more.
    endAgencySession();
    const load = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        window.location.replace('/login');
        return;
      }
      setUser({
        email: session.user.email ?? '',
        fullName: session.user.user_metadata?.full_name || session.user.email?.split('@')[0] || '',
      });
      try {
        const [first] = await loadMyAgencies();
        if (!first) {
          setState('none');
          return;
        }
        setMembership(first);
        await reload(first.id);
        setState('ready');
      } catch (loadError) {
        console.error('Could not load the agency portal:', loadError);
        setState('error');
      }
    };
    load();
  }, [reload]);

  const signOut = async () => {
    await supabase.auth.signOut();
    window.location.replace('/login');
  };

  const openShop = (client: AgencyClient, adminPath?: string) => {
    if (!overview || !user) return;
    startAgencySession({
      agencyId: overview.agency.id,
      agencyName: overview.agency.name,
      businessId: client.id,
      businessName: client.name,
      permalink: client.permalink,
    }, user.email, user.fullName);
    window.location.href = safeAdminPath(adminPath);
  };

  const refresh = async () => {
    if (membership) await reload(membership.id);
  };

  const afterChange = async () => {
    setDialog(null);
    if (membership) await reload(membership.id).catch((error) => console.error('Could not refresh the agency:', error));
  };

  if (state === 'loading') {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F6F3EE]">
        <p className="flex items-center gap-2 text-stone-500"><Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />{t.loading}</p>
      </main>
    );
  }

  if (state !== 'ready' || !overview || !membership) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#F6F3EE] px-4">
        <div className="max-w-md rounded-3xl bg-white p-8 text-center shadow-sm">
          <Store className="mx-auto h-8 w-8 text-stone-400" aria-hidden="true" />
          <h1 className="mt-4 text-lg font-semibold text-[#1A1714]">{state === 'none' ? t.noAgency : t.loadFailed}</h1>
          {state === 'none' && !isWhiteLabel && <p className="mt-2 text-sm text-stone-500">{t.noAgencyHint}</p>}
          <button type="button" onClick={signOut} className={`${secondaryButton} mt-6`}>{t.signOut}</button>
        </div>
      </main>
    );
  }

  const { agency, clients } = overview;
  const visibleClients = filterClientsByStatus(clients, statusFilter);
  const openClient = dialog?.kind === 'client' ? clients.find((client) => client.id === dialog.clientId) ?? null : null;
  const isOwner = membership.role === 'owner';
  const canWork = agency.status === 'active' || agency.status === 'past_due';

  return (
    <div className="min-h-screen bg-[#F6F3EE]" style={{ ['--brand' as string]: agency.primary_color }}>
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-[#F6F3EE]/85 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
          <AppLauncher current="client-portal" />
          {agency.logo_url ? (
            // The agency's own logo (any shape) replaces its typed name.
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <img src={agency.logo_url} alt={agency.name} className="h-8 w-auto max-w-[180px] object-contain" />
              <span className="hidden h-5 w-px bg-stone-300 sm:block" aria-hidden="true" />
              <p className="hidden text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400 sm:block">{t.portal}</p>
            </div>
          ) : (
            <>
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-sm font-bold text-white" style={{ backgroundColor: agency.primary_color }}>
                {agency.name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-[#1A1714]">{agency.name}</p>
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-400">{t.portal}</p>
              </div>
            </>
          )}
          <button type="button" onClick={signOut}
            className="inline-flex h-9 items-center gap-2 rounded-full border border-stone-200 bg-white/70 px-3.5 text-sm font-medium text-stone-600 transition hover:border-stone-300 hover:bg-white hover:text-[#1A1714] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-stone-400">
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{t.signOut}</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        {agency.status !== 'active' && (
          <p role="status" className="mb-6 rounded-2xl bg-amber-50 px-5 py-4 text-sm text-amber-900 ring-1 ring-inset ring-amber-200">
            {agency.status === 'past_due' ? t.statusPastDue : t.statusPaused}
          </p>
        )}

        <AgencySummaryTiles agency={agency} clients={clients} />

        <section className="mt-8 overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-stone-200/60" aria-labelledby="clients-heading">
          <div className="flex flex-wrap items-center gap-3 border-b border-stone-100 px-4 py-4 sm:px-6">
            <h2 id="clients-heading" className="flex-1 text-base font-semibold text-[#1A1714]">
              {t.clients} <span className="ml-1 font-normal text-stone-400">{clients.length}</span>
            </h2>
            <button type="button" onClick={() => setDialog({ kind: 'address' })} className={secondaryButton}>
              <Globe className="h-4 w-4" aria-hidden="true" />{t.address}
            </button>
            {isOwner && (
              <button type="button" onClick={() => setDialog({ kind: 'branding' })} className={secondaryButton}>
                <Palette className="h-4 w-4" aria-hidden="true" />{t.branding}
              </button>
            )}
            {isOwner && (
              <button type="button" onClick={() => setDialog({ kind: 'email' })} className={secondaryButton}>
                <Mail className="h-4 w-4" aria-hidden="true" />{emailText.email}
              </button>
            )}
            {isOwner && (
              <button type="button" onClick={() => setDialog({ kind: 'invoiceSettings' })} className={secondaryButton}>
                <Landmark className="h-4 w-4" aria-hidden="true" />{billingText.settingsButton}
              </button>
            )}
            <button type="button" onClick={() => setDialog({ kind: 'new' })} disabled={agency.status !== 'active'} className={primaryButton}>
              <Plus className="h-4 w-4" aria-hidden="true" />{t.newClient}
            </button>
          </div>

          {clients.length > 0 && (
            <StatusFilterBar value={statusFilter} counts={countByStatus(clients)} onChange={setStatusFilter} />
          )}

          {clients.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-lg font-semibold text-[#1A1714]">{t.emptyTitle}</p>
              <p className="mx-auto mt-2 max-w-sm text-sm text-stone-500">{t.emptyBody}</p>
            </div>
          ) : visibleClients.length === 0 ? (
            <p className="px-6 py-12 text-center text-sm text-stone-500">{bo.filterEmpty}</p>
          ) : (
            <ClientList clients={visibleClients} brandColor={agency.primary_color} onEdit={(client) => setDialog({ kind: 'client', clientId: client.id })} />
          )}
        </section>

        <InvoicesSection agencyId={agency.id} clients={clients} billing={billing} isOwner={isOwner} canWork={canWork}
          onOpenSettings={() => setDialog({ kind: 'invoiceSettings' })} />
      </main>

      {dialog?.kind === 'new' && (
        <NewClientModal agencyId={agency.id} isOwner={isOwner} onClose={() => setDialog(null)}
          onCreated={async (businessId) => {
            await refresh().catch((error) => console.error('Could not refresh the agency:', error));
            setDialog({ kind: 'client', clientId: businessId });
          }} />
      )}
      {dialog?.kind === 'address' && (
        <AddressModal agency={agency} isOwner={isOwner} onClose={() => setDialog(null)}
          onChanged={() => reload(agency.id).catch((error) => console.error('Could not refresh the agency:', error))} />
      )}
      {dialog?.kind === 'email' && <EmailSenderModal agencyId={agency.id} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'invoiceSettings' && (
        <InvoiceSettingsModal agencyId={agency.id} settings={billing.settings} onClose={() => setDialog(null)}
          onSaved={(saved) => billing.setSettings(saved)} />
      )}
      {dialog?.kind === 'branding' && <BrandingModal agency={agency} onClose={() => setDialog(null)} onSaved={afterChange} />}
      {openClient && (
        <ClientModal key={openClient.id} client={openClient} isOwner={isOwner} canOpen={canWork} onOpenShop={openShop}
          onClose={() => setDialog(null)} onChanged={refresh} billing={billing} />
      )}
    </div>
  );
}

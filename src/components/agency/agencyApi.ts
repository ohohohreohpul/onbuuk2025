import { supabase } from '../../lib/supabase';
import type { AgencySession } from '../../lib/agencySession';
import { loadAdminBusinessId } from '../../lib/adminBusinessId';
import type { ClientProfile } from './backoffice/clientProfile';

export interface MyAgency {
  id: string;
  name: string;
  slug: string;
  role: 'owner' | 'staff' | 'sales';
  status: 'active' | 'past_due' | 'paused' | 'cancelled';
  logo_url: string | null;
  primary_color: string;
}

export interface AgencyBranding {
  name: string;
  logo_url: string | null;
  favicon_url: string | null;
  primary_color: string;
  support_email: string | null;
  sender_name: string | null;
  terms_url: string | null;
  privacy_url: string | null;
}

export interface Agency extends AgencyBranding {
  id: string;
  slug: string;
  plan: 'agency' | 'agency_unlimited';
  status: MyAgency['status'];
  included_clients: number;
  app_domain: string | null;
  app_domain_verified_at: string | null;
}

export type ClientPlan = 'pro' | 'social';

export interface AgencyClient {
  id: string;
  name: string;
  permalink: string;
  plan_type: string;
  subscription_status: string | null;
  is_active: boolean;
  created_at: string;
  owner_email: string | null;
  owner_name: string | null;
  owner_has_login: boolean;
  services_count: number;
  specialists_count: number;
  bookings_total: number;
  bookings_30d: number;
  last_booking_at: string | null;
  ai_monthly_allowance: number;
  ai_used_this_month: number;
  has_logo: boolean;
  has_hours: boolean;
  online_bookings: number;
  /** Back-office customer record; null until the shop has one. */
  profile: ClientProfile | null;
  /** Stored app switches ({ app_key: enabled }); defaults come from the suite app list. */
  app_switches: Record<string, boolean>;
}

export interface AgencyOverview {
  agency: Agency;
  clients: AgencyClient[];
}

const fail = (error: { message: string }): never => {
  throw new Error(error.message);
};

export async function loadMyAgencies(): Promise<MyAgency[]> {
  const { data, error } = await supabase.rpc('get_my_agencies');
  if (error) fail(error);
  return (data ?? []) as MyAgency[];
}

/** Does the signed-in login belong to an agency? Errors count as no (the caller falls back to the shop flow). */
export async function isAgencyMember(): Promise<boolean> {
  try {
    return (await loadMyAgencies()).length > 0;
  } catch (error) {
    console.error('Could not check agency membership:', error);
    return false;
  }
}

export async function loadAgencyOverview(agencyId: string): Promise<AgencyOverview> {
  const { data, error } = await supabase.rpc('get_agency_overview', { p_agency_id: agencyId });
  if (error) fail(error);
  const overview = data as { agency: Agency; clients: AgencyClient[] | null };
  const clients = (overview.clients ?? []).map((client) => ({
    ...client,
    profile: client.profile ?? null,
    app_switches: client.app_switches ?? {},
  }));
  return { agency: overview.agency, clients };
}

export async function createClient(agencyId: string, name: string, plan: ClientPlan, language: string): Promise<string> {
  const { data, error } = await supabase.rpc('agency_create_client', {
    p_agency_id: agencyId, p_name: name, p_plan: plan, p_language: language,
  });
  if (error) fail(error);
  return data as string;
}

export async function setClientPlan(businessId: string, plan: ClientPlan | 'paused', aiMonthlyAllowance: number): Promise<void> {
  const { error } = await supabase.rpc('agency_set_client_plan', {
    p_business_id: businessId, p_plan: plan, p_ai_monthly_allowance: aiMonthlyAllowance,
  });
  if (error) fail(error);
}

export async function saveBranding(agencyId: string, branding: AgencyBranding): Promise<void> {
  const { error } = await supabase.from('agencies').update(branding).eq('id', agencyId);
  if (error) fail(error);
}

/**
 * Re-checks an open client shop after a reload: the database must still let this login run it
 * (the header is already sent from the stored session).
 */
export async function resumeAgencySession(session: AgencySession): Promise<boolean> {
  const { data, error } = await loadAdminBusinessId();
  if (error) {
    console.error('Could not reopen the client shop:', error);
    return false;
  }
  return data === session.businessId;
}

export interface DnsRecord { type: string; name: string; value: string }
export interface DomainStatus { domain: string; isVerified: boolean; records: DnsRecord[] }

/** Connect, check or remove the agency's own app domain (agency owner only). */
export async function agencyDomain(agencyId: string, action: 'add' | 'check' | 'remove', domain?: string): Promise<DomainStatus | null> {
  const { data, error } = await supabase.functions.invoke('agency-domain', { body: { action, agencyId, domain } });
  if (error) {
    const context = (error as { context?: Response }).context;
    const body = context ? await context.json().catch(() => null) as { error?: string } | null : null;
    throw new Error(body?.error ?? error.message);
  }
  return action === 'remove' ? null : data as DomainStatus;
}

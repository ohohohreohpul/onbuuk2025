import { supabase } from '../../../lib/supabase';
import { authReturnUrl } from '../../../lib/authHandoff';
import { sendAgencyLoginEmail } from '../../../lib/agencyLoginEmail';
import type { ClientPlan } from '../agencyApi';
import type { ClientProfile, ClientStatus, ProfilePayload } from './clientProfile';

/** The database's own message (validation texts are written for people), else the fallback. */
function rpcError(error: { message: string } | null, fallback: string): Error {
  return new Error(error?.message || fallback);
}

export async function createCustomer(
  agencyId: string, name: string, plan: ClientPlan, language: string, profile: ProfilePayload,
): Promise<string> {
  const { data, error } = await supabase.rpc('agency_create_customer', {
    p_agency_id: agencyId, p_name: name, p_plan: plan, p_language: language, p_profile: profile,
  });
  if (error) throw rpcError(error, 'Could not create the customer.');
  const businessId = (data as { business_id?: string } | null)?.business_id;
  if (!businessId) throw new Error('Could not create the customer.');
  return businessId;
}

export async function saveClientProfile(businessId: string, profile: ProfilePayload): Promise<ClientProfile> {
  const { data, error } = await supabase.rpc('agency_save_client_profile', {
    p_business_id: businessId, p_profile: profile,
  });
  if (error) throw rpcError(error, 'Could not save the customer data.');
  return data as ClientProfile;
}

export async function setClientStatus(businessId: string, status: ClientStatus): Promise<void> {
  const { error } = await supabase.rpc('agency_set_client_status', { p_business_id: businessId, p_status: status });
  if (error) throw rpcError(error, 'Could not change the status.');
}

export async function sendStandardLoginLink(email: string): Promise<void> {
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: authReturnUrl('/reset-password') },
  });
  if (error) throw rpcError(error, 'Could not send the login email.');
}

/**
 * Gives the studio owner their own login for the shop and sends the login email:
 * from the agency's mailbox on the agency address, otherwise the standard login email.
 */
export async function inviteShopOwner(
  businessId: string, email: string, fullName: string, isAgencyHost: boolean,
): Promise<void> {
  const cleanEmail = email.trim().toLowerCase();
  const { error } = await supabase.rpc('agency_invite_shop_owner', {
    p_business_id: businessId, p_email: cleanEmail, p_full_name: fullName.trim(),
  });
  if (error) throw rpcError(error, 'Could not create the owner login.');

  if (isAgencyHost && (await sendAgencyLoginEmail(cleanEmail, 'magiclink')) === 'sent') return;
  await sendStandardLoginLink(cleanEmail);
}

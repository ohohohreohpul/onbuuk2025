import { supabase } from './supabase';
import { requestedBusinessId } from './agencySession';

/**
 * get_admin_business_id(): the shop the signed-in login runs right now (it honours the
 * x-zenno-business header only for shops this login may run). The tenant lookup, the
 * agency resume check, the shop-team gate and the app launcher all ask it during one
 * admin load; they now share one request per requested shop.
 */
export interface AdminBusinessIdResult {
  data: string | null;
  error: { message: string } | null;
}

const NO_HEADER_KEY = 'none';
const requests = new Map<string, Promise<AdminBusinessIdResult>>();

async function fetchAdminBusinessId(): Promise<AdminBusinessIdResult> {
  const { data, error } = await supabase.rpc('get_admin_business_id');
  if (error) return { data: null, error };
  return { data: typeof data === 'string' ? data : null, error: null };
}

/** Shared per page load and per requested shop; failures are never cached. */
export function loadAdminBusinessId(): Promise<AdminBusinessIdResult> {
  const key = requestedBusinessId() ?? NO_HEADER_KEY;
  const cached = requests.get(key);
  if (cached) return cached;

  const request = fetchAdminBusinessId().then((result) => {
    if (result.error) requests.delete(key);
    return result;
  });
  requests.set(key, request);
  return request;
}

export function clearAdminBusinessIdCache(): void {
  requests.clear();
}

// A different login on this page must ask again.
supabase.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT' || event === 'USER_UPDATED') clearAdminBusinessIdCache();
});

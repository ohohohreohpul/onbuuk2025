/**
 * Agency "assist mode": an agency member works inside one of its client shops.
 *
 * The database decides access (get_admin_business_id() honours the x-zenno-business
 * header only for shops the login may run). This module only remembers which client
 * is open on this device, so the admin screens and the request header agree.
 */

const SESSION_KEY = 'zenno_agency_session';
const ADMIN_ID_PREFIX = 'agency-';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface AgencySession {
  agencyId: string;
  agencyName: string;
  businessId: string;
  businessName: string;
  permalink: string;
}

const isAgencySession = (value: unknown): value is AgencySession => {
  if (!value || typeof value !== 'object') return false;
  const session = value as Record<string, unknown>;
  return typeof session.agencyId === 'string' && UUID.test(session.agencyId)
    && typeof session.businessId === 'string' && UUID.test(session.businessId)
    && typeof session.agencyName === 'string'
    && typeof session.businessName === 'string'
    && typeof session.permalink === 'string';
};

export function getAgencySession(): AgencySession | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null');
    return isAgencySession(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** Admin user stand-in for an agency member inside a client shop (full owner rights). */
export function agencyAdminUser(session: AgencySession, email: string, fullName: string) {
  return {
    id: `${ADMIN_ID_PREFIX}${session.agencyId}`,
    email,
    full_name: fullName,
    role: 'owner' as const,
    is_active: true,
    business_id: session.businessId,
  };
}

export const isAgencyAdminId = (adminUserId: string | null | undefined): boolean =>
  Boolean(adminUserId?.startsWith(ADMIN_ID_PREFIX));

/** Open a client shop: the admin screens and every API request now target it. */
export function startAgencySession(session: AgencySession, email: string, fullName: string): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  localStorage.setItem('current_business_id', session.businessId);
  localStorage.setItem('business_permalink', session.permalink);
  localStorage.setItem('admin_user', JSON.stringify(agencyAdminUser(session, email, fullName)));
}

/** Leave the client shop (back to the agency portal). */
export function endAgencySession(): void {
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem('current_business_id');
  localStorage.removeItem('business_permalink');
  localStorage.removeItem('admin_user');
}

/** The shop the API should act on, sent as x-zenno-business. */
export function requestedBusinessId(): string | null {
  try {
    const id = getAgencySession()?.businessId ?? localStorage.getItem('current_business_id');
    return id && UUID.test(id) ? id : null;
  } catch {
    return null;
  }
}

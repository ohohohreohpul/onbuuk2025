/**
 * The booking link a shop hands to guests. White label: never the platform address
 * when the shop has its own domain or belongs to an agency.
 *   1. the shop's own domain            https://booking.satuuu99.de
 *   2. its agency's address + permalink https://app.rerd.io/satuuu99
 *   3. the platform address             shopUrl(permalink)
 */
import { shopUrl } from './tenantHost';

export interface ShopPublicHosts {
  custom_domain: string | null;
  agency_domain: string | null;
}

export function bookingLinkFor(permalink: string, hosts: ShopPublicHosts | null): string {
  if (hosts?.custom_domain) return `https://${hosts.custom_domain}`;
  if (hosts?.agency_domain) return `https://${hosts.agency_domain}/${permalink}`;
  return shopUrl(permalink);
}

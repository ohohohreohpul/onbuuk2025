import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useTenant } from '../lib/tenantContext';
import { isPaidPlanType } from '../lib/plans';
import { brandPageDefaults } from '../lib/shopBrand';
import {
  BRAND_FAVICON,
  BRAND_NAME,
  BRAND_OG_IMAGE,
  BRAND_TAGLINE,
} from '../lib/brand';

interface BrandingSettings {
  custom_page_title: string | null;
  custom_favicon_url: string | null;
  custom_og_image_url: string | null;
  custom_meta_description: string | null;
  name: string;
  plan_type: string;
  hide_powered_by_badge: boolean;
}

const DEFAULT_TITLE = `${BRAND_NAME} — Booking and revenue management`;
const DEFAULT_DESCRIPTION = BRAND_TAGLINE;
const DEFAULT_FAVICON = BRAND_FAVICON;
const DEFAULT_OG_IMAGE = BRAND_OG_IMAGE;

export function DynamicBranding() {
  const { businessId, isLoading, brand } = useTenant();
  const [brandingApplied, setBrandingApplied] = useState(false);

  useEffect(() => {
    // Don't do anything while tenant is still loading
    if (isLoading) {
      return;
    }

    // White label: never offer Zenno's install icon or app name for an agency's shop or address.
    if (brand) applyAgencyAppIdentity(brand.name);

    if (!businessId && brand) {
      // An agency's own address (login, partner portal): the agency brand.
      const defaults = brandPageDefaults(brand, null);
      updateDocumentHead(defaults);
      setBrandingApplied(true);
      return;
    }

    if (!businessId) {
      // No business context - apply Zenno defaults
      updateDocumentHead({
        title: DEFAULT_TITLE,
        description: DEFAULT_DESCRIPTION,
        favicon: DEFAULT_FAVICON,
        ogImage: DEFAULT_OG_IMAGE,
      });
      setBrandingApplied(true);
      return;
    }

    async function fetchBranding() {
      try {
        const { data: business, error } = await supabase
          .from('businesses')
          .select('custom_page_title, custom_favicon_url, custom_og_image_url, custom_meta_description, name, plan_type, hide_powered_by_badge')
          .eq('id', businessId)
          .single();

        if (error || !business) {
          console.error('Error fetching branding:', error);
          return;
        }

        // Agency client (white label): the agency's brand is the default, never Zenno's.
        if (brand) {
          const defaults = brandPageDefaults(brand, business.name);
          updateDocumentHead({
            title: business.custom_page_title || defaults.title,
            description: business.custom_meta_description || defaults.description,
            favicon: business.custom_favicon_url || defaults.favicon,
            ogImage: business.custom_og_image_url || defaults.ogImage,
            businessName: business.name,
          });
          return;
        }

        // Check if premium plan - same check as hide_powered_by_badge
        const isPremium = isPaidPlanType(business.plan_type);
        
        // Only apply custom branding for premium users
        if (isPremium) {
          updateDocumentHead({
            title: business.custom_page_title || business.name || DEFAULT_TITLE,
            description: business.custom_meta_description || DEFAULT_DESCRIPTION,
            favicon: business.custom_favicon_url || DEFAULT_FAVICON,
            ogImage: business.custom_og_image_url || DEFAULT_OG_IMAGE,
            businessName: business.name,
          });
        } else {
          // Non-premium users get default Zenno branding
          updateDocumentHead({
            title: DEFAULT_TITLE,
            description: DEFAULT_DESCRIPTION,
            favicon: DEFAULT_FAVICON,
            ogImage: DEFAULT_OG_IMAGE,
          });
        }
      } catch (error) {
        console.error('Error fetching branding settings:', error);
      }
    }

    fetchBranding();

  }, [businessId, isLoading, brand]);

  return null; // This component doesn't render anything
}

function updateDocumentHead({
  title,
  description,
  favicon,
  ogImage,
  businessName,
}: {
  title: string;
  description: string;
  favicon: string;
  ogImage: string;
  businessName?: string;
}) {
  // Update page title
  document.title = title;
  rememberHeadForThisAddress(title, favicon, businessName);

  // Update favicon
  updateFavicon(favicon);

  // Update meta description
  updateMetaTag('description', description);

  // Update Open Graph tags
  updateMetaTag('og:title', title, 'property');
  updateMetaTag('og:description', description, 'property');
  updateMetaTag('og:image', ogImage, 'property');

  // Update Twitter tags
  updateMetaTag('twitter:title', title, 'name');
  updateMetaTag('twitter:description', description, 'name');
  updateMetaTag('twitter:image', ogImage, 'name');
}

function updateFavicon(url: string) {
  let link = document.querySelector("link[rel='icon']") as HTMLLinkElement;
  
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  
  // Handle relative URLs
  if (url.startsWith('/')) {
    link.href = url;
  } else {
    link.href = url;
  }
  
  // Also update apple-touch-icon if it exists
  const appleIcon = document.querySelector("link[rel='apple-touch-icon']") as HTMLLinkElement;
  if (appleIcon) {
    appleIcon.href = url;
  }
}

function updateMetaTag(name: string, content: string, attributeName: 'name' | 'property' = 'name') {
  let meta = document.querySelector(`meta[${attributeName}='${name}']`) as HTMLMetaElement;
  
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute(attributeName, name);
    document.head.appendChild(meta);
  }
  
  meta.content = content;
}

export default DynamicBranding;

/**
 * Saved per address so index.html can show this brand from the very first paint next
 * time (see the inline script there), instead of Zenno or a blank tab while loading.
 */
function rememberHeadForThisAddress(title: string, favicon: string, name?: string) {
  try {
    localStorage.setItem(`zenno:head:${window.location.hostname}`, JSON.stringify({ title, favicon, name: name ?? title }));
  } catch (error) {
    console.warn('Could not remember the page branding:', error);
  }
}

/** Drops the Zenno web-app manifest and names the home-screen icon after the agency. */
function applyAgencyAppIdentity(name: string) {
  document.querySelector("link[rel='manifest']")?.remove();
  const appTitle = document.querySelector("meta[name='apple-mobile-web-app-title']");
  if (appTitle) appTitle.setAttribute('content', name);
}

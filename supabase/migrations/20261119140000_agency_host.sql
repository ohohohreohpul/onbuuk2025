/*
  Agency white label, slice 2B (2026-11-19): the agency's own address.
  Plan: docs/zenno-agency-plan.md.

  An agency's app (login, partner portal, client admin) is served on
  - its subdomain:    <slug>.zennohq.com   (live right away, same wildcard as shops)
  - its own domain:   e.g. app.glow-partners.de, once DNS is verified (agency-domain function)

  Shops and agencies share the *.zennohq.com namespace, so a shop address and an
  agency slug can never be the same, and an agency domain is never a shop domain.
*/

-- 1. Domain verification ---------------------------------------------------------
ALTER TABLE public.agencies ADD COLUMN IF NOT EXISTS app_domain_verified_at timestamptz;

-- Mirrors RESERVED_SUBDOMAINS in src/lib/tenantHost.ts.
ALTER TABLE public.agencies DROP CONSTRAINT IF EXISTS agencies_slug_not_reserved;
ALTER TABLE public.agencies ADD CONSTRAINT agencies_slug_not_reserved CHECK (slug NOT IN (
  'www', 'app', 'api', 'book', 'booking', 'admin', 'superadmin', 'staff',
  'login', 'signup', 'register', 'account', 'accounts', 'auth', 'dashboard',
  'mail', 'email', 'smtp', 'imap', 'ftp', 'cdn', 'static', 'assets', 'media',
  'status', 'docs', 'help', 'support', 'blog', 'pay', 'payments', 'billing',
  'shop', 'store', 'studio', 'zenno', 'onbuuk', 'buuk', 'test', 'demo', 'partner', 'partners'
));

-- 2. No clashes between shop addresses, agency slugs and agency domains -------------
CREATE OR REPLACE FUNCTION private.guard_agency_slug_unique()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.businesses WHERE lower(permalink) = lower(NEW.slug)) THEN
    RAISE EXCEPTION 'The address % is already used by a shop.', NEW.slug USING ERRCODE = '23505';
  END IF;
  IF NEW.app_domain IS NOT NULL
     AND EXISTS (SELECT 1 FROM public.custom_domains WHERE lower(domain) = lower(NEW.app_domain)) THEN
    RAISE EXCEPTION 'The domain % is already used by a shop.', NEW.app_domain USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_agency_slug_unique ON public.agencies;
CREATE TRIGGER guard_agency_slug_unique BEFORE INSERT OR UPDATE OF slug, app_domain ON public.agencies
  FOR EACH ROW EXECUTE FUNCTION private.guard_agency_slug_unique();

CREATE OR REPLACE FUNCTION private.guard_permalink_not_agency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.permalink IS NOT NULL AND EXISTS (SELECT 1 FROM public.agencies WHERE slug = lower(NEW.permalink)) THEN
    RAISE EXCEPTION 'The address % is already taken.', NEW.permalink USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_permalink_not_agency ON public.businesses;
CREATE TRIGGER guard_permalink_not_agency BEFORE INSERT OR UPDATE OF permalink ON public.businesses
  FOR EACH ROW EXECUTE FUNCTION private.guard_permalink_not_agency();

CREATE OR REPLACE FUNCTION private.guard_shop_domain_not_agency()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.agencies WHERE lower(app_domain) = lower(NEW.domain)) THEN
    RAISE EXCEPTION 'The domain % is already in use.', NEW.domain USING ERRCODE = '23505';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_shop_domain_not_agency ON public.custom_domains;
CREATE TRIGGER guard_shop_domain_not_agency BEFORE INSERT OR UPDATE OF domain ON public.custom_domains
  FOR EACH ROW EXECUTE FUNCTION private.guard_shop_domain_not_agency();

-- 3. Which agency (if any) serves this address --------------------------------------
/**
 * The public brand of the agency whose app lives at this host, or NULL.
 * Safe for anonymous callers (login page). Ports are ignored; localhost counts as a
 * Zenno base so <slug>.localhost works in development.
 */
CREATE OR REPLACE FUNCTION public.get_agency_for_host(p_host text)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH h AS (
    SELECT lower(split_part(btrim(coalesce(p_host, '')), ':', 1)) AS host
  )
  SELECT jsonb_build_object(
    'agency_id', a.id,
    'slug', a.slug,
    'name', a.name,
    'logo_url', a.logo_url,
    'favicon_url', a.favicon_url,
    'primary_color', a.primary_color,
    'support_email', a.support_email,
    'sender_name', coalesce(a.sender_name, a.name),
    'terms_url', a.terms_url,
    'privacy_url', a.privacy_url
  )
  FROM public.agencies a, h
  WHERE a.status <> 'cancelled'
    AND (
      (a.app_domain = h.host AND a.app_domain_verified_at IS NOT NULL)
      OR (
        a.slug = split_part(h.host, '.', 1)
        AND substr(h.host, length(split_part(h.host, '.', 1)) + 2) IN ('zennohq.com', 'zennohq.studio', 'localhost')
      )
    )
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_agency_for_host(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_agency_for_host(text) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

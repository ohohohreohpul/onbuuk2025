/*
  Agency white label, slice 2 (2026-11-19). Plan: docs/zenno-agency-plan.md.

  get_shop_brand(business_id): the brand guests and the shop team see for a shop.
  NULL for a direct Zenno shop; for an agency client, the agency's public brand
  (name, logo, favicon, colour, support email, sender name, terms/privacy links).
  Safe for anonymous callers: it returns only what a booking page shows anyway.
  The brand stays while an agency is paused or past due, so guests never see a
  sudden switch to Zenno.
*/

CREATE OR REPLACE FUNCTION public.get_shop_brand(p_business_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'agency_id', a.id,
    'name', a.name,
    'logo_url', a.logo_url,
    'favicon_url', a.favicon_url,
    'primary_color', a.primary_color,
    'support_email', a.support_email,
    'sender_name', coalesce(a.sender_name, a.name),
    'terms_url', a.terms_url,
    'privacy_url', a.privacy_url
  )
  FROM public.businesses b
  JOIN public.agencies a ON a.id = b.agency_id
  WHERE b.id = p_business_id
    AND a.status <> 'cancelled';
$$;
REVOKE ALL ON FUNCTION public.get_shop_brand(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shop_brand(uuid) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

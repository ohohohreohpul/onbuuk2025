/*
  Where a shop's guests book (white label, 2026-12-10).

  The admin showed every shop's booking link as book.zennohq.com/<permalink>, even for
  agency clients. This returns the addresses the link should use instead:
    custom_domain  the shop's own verified primary domain (while it may use one),
    agency_domain  for an agency client, the agency's verified address (app.rerd.io).
  The app builds the link: custom domain first, then agency address + permalink, then
  the platform address. Public: booking pages show these addresses anyway.
*/
CREATE OR REPLACE FUNCTION public.get_shop_public_hosts(p_business_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'custom_domain', (
      SELECT lower(cd.domain)
      FROM public.custom_domains cd
      WHERE cd.business_id = b.id AND cd.status = 'verified' AND cd.is_primary AND b.custom_domain_enabled
      LIMIT 1
    ),
    'agency_domain', (
      SELECT a.app_domain
      FROM public.agencies a
      WHERE a.id = b.agency_id AND a.status <> 'cancelled' AND a.app_domain_verified_at IS NOT NULL
    )
  )
  FROM public.businesses b
  WHERE b.id = p_business_id;
$$;

REVOKE ALL ON FUNCTION public.get_shop_public_hosts(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_shop_public_hosts(uuid) TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

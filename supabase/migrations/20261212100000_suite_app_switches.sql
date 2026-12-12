/*
  Suite step 1: app switches per shop (2026-12-12).

  Zenno (and every white-label agency) becomes a suite of apps behind one
  launcher: Booking & Gutscheine, E-Rechnung, later Rechtstexte, Studio, ...
  The list of apps lives in the code (src/lib/suite/apps.ts). The database only
  stores a shop's deviations from each app's default: one row = "this app is
  switched on/off for this shop".

  get_my_app_switches(): the switches of the shop the admin has open.
  set_business_app(): the shop's owner/admin, or the owner of the shop's agency,
  switches an app on or off.
*/

CREATE TABLE IF NOT EXISTS public.business_apps (
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  app_key text NOT NULL CHECK (app_key ~ '^[a-z][a-z0-9-]{1,39}$'),
  enabled boolean NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (business_id, app_key)
);

ALTER TABLE public.business_apps ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.business_apps FROM anon, authenticated;

/** { "<app_key>": true|false } for the shop the admin has open; {} when none is stored. */
CREATE OR REPLACE FUNCTION public.get_my_app_switches()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(jsonb_object_agg(a.app_key, a.enabled), '{}'::jsonb)
  FROM public.business_apps a
  WHERE a.business_id = public.get_admin_business_id();
$$;

CREATE OR REPLACE FUNCTION public.set_business_app(p_business_id uuid, p_app_key text, p_enabled boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_agency uuid;
BEGIN
  SELECT b.agency_id INTO v_agency FROM public.businesses b WHERE b.id = p_business_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Shop not found' USING ERRCODE = '22023';
  END IF;

  IF NOT (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE au.business_id = p_business_id AND au.is_active
        AND au.role IN ('owner', 'admin')
        AND (au.auth_user_id = auth.uid() OR au.user_id = auth.uid())
    )
    OR (v_agency IS NOT NULL AND private.is_agency_member(v_agency, ARRAY['owner']))
  ) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  IF p_app_key IS NULL OR p_app_key !~ '^[a-z][a-z0-9-]{1,39}$' THEN
    RAISE EXCEPTION 'Unknown app' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.business_apps (business_id, app_key, enabled)
  VALUES (p_business_id, p_app_key, coalesce(p_enabled, false))
  ON CONFLICT (business_id, app_key) DO UPDATE SET enabled = EXCLUDED.enabled, updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.get_my_app_switches() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_app_switches() TO authenticated;
REVOKE ALL ON FUNCTION public.set_business_app(uuid, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_business_app(uuid, text, boolean) TO authenticated;

NOTIFY pgrst, 'reload schema';

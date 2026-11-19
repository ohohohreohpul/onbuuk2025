/*
  Agency foundation (2026-11-19): the Zenno Partner Program, slice 1.
  Plan: docs/zenno-agency-plan.md. Decisions: docs/DECISIONS.md (2026-11-19 reseller program).

  An agency (reseller) manages many client shops under its own brand and bills them itself
  ("managed mode"). This migration adds:

  1. agencies, agency_members, businesses.agency_id
  2. One login, many shops: get_admin_business_id() honours the x-zenno-business request header
     when the caller may run that shop (own admin row, or active member of the shop's agency).
     Without the header nothing changes for existing shops.
  3. Agency access everywhere: private.is_business_admin() and extra permissive policies on the
     tables whose rules check admin_users directly. Existing rules stay untouched.
  4. Guards: only Zenno (service role / SECURITY DEFINER code) moves a shop between agencies or
     changes an agency's plan, status or client allowance.
  5. RPCs for the agency portal: my agencies, overview, create client, set client plan, branding.
     Super admins create agencies (agency billing comes in slice 4).

  Managed clients are marked subscription_status 'active' with no Stripe subscription, so every
  existing paid-plan check (business_is_paid, business_has_social, AI allowance) works unchanged.
*/

-- 1. Tables --------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agencies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 2 AND 80),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]([a-z0-9-]{1,38}[a-z0-9])$'),
  logo_url text,
  favicon_url text,
  primary_color text NOT NULL DEFAULT '#1A1714' CHECK (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  support_email text CHECK (support_email IS NULL OR support_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  sender_name text CHECK (sender_name IS NULL OR length(btrim(sender_name)) BETWEEN 2 AND 80),
  terms_url text CHECK (terms_url IS NULL OR terms_url ~ '^https://'),
  privacy_url text CHECK (privacy_url IS NULL OR privacy_url ~ '^https://'),
  app_domain text UNIQUE CHECK (app_domain IS NULL OR app_domain ~ '^[a-z0-9.-]+\.[a-z]{2,}$'),
  plan text NOT NULL DEFAULT 'agency' CHECK (plan IN ('agency', 'agency_unlimited')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'past_due', 'paused', 'cancelled')),
  included_clients integer NOT NULL DEFAULT 10 CHECK (included_clients >= 0),
  stripe_customer_id text,
  stripe_subscription_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.agency_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  auth_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  role text NOT NULL DEFAULT 'staff' CHECK (role IN ('owner', 'staff')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, auth_user_id)
);
CREATE INDEX IF NOT EXISTS agency_members_user_idx ON public.agency_members (auth_user_id) WHERE is_active;

ALTER TABLE public.businesses ADD COLUMN IF NOT EXISTS agency_id uuid REFERENCES public.agencies(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS businesses_agency_idx ON public.businesses (agency_id) WHERE agency_id IS NOT NULL;

-- 2. Access helpers ---------------------------------------------------------------
/** Is the caller an active member of this agency (optionally with one of these roles)? */
CREATE OR REPLACE FUNCTION private.is_agency_member(p_agency_id uuid, p_roles text[] DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.agency_members m
    WHERE m.agency_id = p_agency_id
      AND m.auth_user_id = auth.uid()
      AND m.is_active
      AND (p_roles IS NULL OR m.role = ANY (p_roles))
  );
$$;

/** May the caller run this shop as its agency? Needs an active member row and an agency that isn't stopped. */
CREATE OR REPLACE FUNCTION private.agency_can_open(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND EXISTS (
    SELECT 1
    FROM public.businesses b
    JOIN public.agencies a ON a.id = b.agency_id
    JOIN public.agency_members m ON m.agency_id = a.id
    WHERE b.id = p_business_id
      AND a.status IN ('active', 'past_due')
      AND m.auth_user_id = auth.uid()
      AND m.is_active
  );
$$;

/** May the caller run this shop: an own active admin row, or as its agency. */
CREATE OR REPLACE FUNCTION private.can_admin_business(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE au.business_id = p_business_id
        AND COALESCE(au.is_active, true)
        AND (au.auth_user_id = auth.uid() OR au.user_id = auth.uid())
    )
    OR private.agency_can_open(p_business_id)
  );
$$;

REVOKE ALL ON FUNCTION private.is_agency_member(uuid, text[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.agency_can_open(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.can_admin_business(uuid) FROM PUBLIC;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.is_agency_member(uuid, text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION private.agency_can_open(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_admin_business(uuid) TO authenticated;

-- 3. One login, many shops ------------------------------------------------------------
/** The shop asked for in the x-zenno-business header, as uuid (NULL when missing or malformed). */
CREATE OR REPLACE FUNCTION private.requested_business_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SET search_path = ''
AS $$
DECLARE
  v_raw text;
BEGIN
  v_raw := nullif(current_setting('request.headers', true), '')::json ->> 'x-zenno-business';
  IF v_raw ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RETURN v_raw::uuid;
  END IF;
  RETURN NULL;
EXCEPTION WHEN others THEN
  RETURN NULL;
END;
$$;
REVOKE ALL ON FUNCTION private.requested_business_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.requested_business_id() TO authenticated;

CREATE OR REPLACE FUNCTION public.get_admin_business_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_business_id uuid;
  v_auth_uid uuid;
  v_requested uuid;
BEGIN
  v_auth_uid := auth.uid();
  IF v_auth_uid IS NULL THEN
    RETURN NULL;
  END IF;

  -- The shop the app has open, if this login may run it.
  v_requested := private.requested_business_id();
  IF v_requested IS NOT NULL AND private.can_admin_business(v_requested) THEN
    RETURN v_requested;
  END IF;

  -- Unchanged fallback: the login's own shop.
  SELECT business_id INTO v_business_id FROM admin_users
  WHERE auth_user_id = v_auth_uid AND is_active = true LIMIT 1;
  IF v_business_id IS NOT NULL THEN RETURN v_business_id; END IF;

  SELECT business_id INTO v_business_id FROM admin_users
  WHERE user_id = v_auth_uid AND is_active = true LIMIT 1;
  IF v_business_id IS NOT NULL THEN RETURN v_business_id; END IF;

  SELECT business_id INTO v_business_id FROM admin_users
  WHERE email = (SELECT email FROM auth.users WHERE id = v_auth_uid) AND is_active = true LIMIT 1;
  RETURN v_business_id;
END;
$$;

CREATE OR REPLACE FUNCTION private.is_business_admin(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.can_admin_business(p_business_id);
$$;
REVOKE ALL ON FUNCTION private.is_business_admin(uuid) FROM PUBLIC;

-- 4. Agency access on tables whose rules check admin_users directly ---------------------
DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'booking_form_customization', 'email_logs', 'email_settings', 'email_templates',
    'gift_card_customization', 'integrations', 'loyalty_settings', 'staff_invitations',
    'welcome_feature_cards'
  ] LOOP
    IF to_regclass('public.' || v_table) IS NOT NULL THEN
      EXECUTE format('DROP POLICY IF EXISTS "Agency staff manage client rows" ON public.%I', v_table);
      EXECUTE format(
        'CREATE POLICY "Agency staff manage client rows" ON public.%I FOR ALL TO authenticated
           USING (private.agency_can_open(business_id)) WITH CHECK (private.agency_can_open(business_id))',
        v_table);
    END IF;
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS "Agency staff manage client rows" ON public.customer_notes;
CREATE POLICY "Agency staff manage client rows" ON public.customer_notes FOR ALL TO authenticated
  USING (private.agency_can_open((SELECT c.business_id FROM public.customers c WHERE c.id = customer_notes.customer_id)))
  WITH CHECK (private.agency_can_open((SELECT c.business_id FROM public.customers c WHERE c.id = customer_notes.customer_id)));

DROP POLICY IF EXISTS "Agency staff read client rows" ON public.booking_gift_cards;
CREATE POLICY "Agency staff read client rows" ON public.booking_gift_cards FOR SELECT TO authenticated
  USING (private.agency_can_open((SELECT b.business_id FROM public.bookings b WHERE b.id = booking_gift_cards.booking_id)));

DROP POLICY IF EXISTS "Agency staff read client rows" ON public.integration_logs;
CREATE POLICY "Agency staff read client rows" ON public.integration_logs FOR SELECT TO authenticated
  USING (private.agency_can_open(public.get_integration_business_id(integration_id)));

DROP POLICY IF EXISTS "Agency staff update client shops" ON public.businesses;
CREATE POLICY "Agency staff update client shops" ON public.businesses FOR UPDATE TO authenticated
  USING (private.agency_can_open(id)) WITH CHECK (private.agency_can_open(id));

-- 5. Guards: billing-relevant fields change only through Zenno code ----------------------
/** True when the statement comes from the API as a signed-in or anonymous user (not service role / definer code). */
CREATE OR REPLACE FUNCTION private.is_api_user_statement()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT current_user IN ('authenticated', 'anon');
$$;
REVOKE ALL ON FUNCTION private.is_api_user_statement() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.is_api_user_statement() TO authenticated, anon;

-- The existing billing guard treats every API request as untrusted, including our own
-- SECURITY DEFINER RPCs. Those RPCs set a transaction-local flag around their writes;
-- API users can't set it (set_config isn't exposed through the API).
CREATE OR REPLACE FUNCTION private.protect_business_billing_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  -- Direct database sessions (migrations, SQL editor) carry no API JWT.
  v_is_api_request boolean := coalesce(current_setting('request.jwt.claims', true), '') <> '';
  v_is_privileged boolean := NOT v_is_api_request
    OR coalesce((SELECT auth.role()), '') = 'service_role'
    OR coalesce(current_setting('zenno.billing_rpc', true), '') = 'on'
    OR public.is_super_admin();
BEGIN
  IF v_is_privileged THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.plan_type := 'free';
    NEW.custom_domain_enabled := false;
    NEW.stripe_subscription_id := NULL;
    NEW.plan_required := true;
    NEW.agency_id := NULL;
    RETURN NEW;
  END IF;

  IF NEW.plan_type IS DISTINCT FROM OLD.plan_type
     OR NEW.custom_domain_enabled IS DISTINCT FROM OLD.custom_domain_enabled
     OR NEW.subscription_status IS DISTINCT FROM OLD.subscription_status
     OR NEW.stripe_subscription_id IS DISTINCT FROM OLD.stripe_subscription_id
     OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
     OR NEW.trial_end_date IS DISTINCT FROM OLD.trial_end_date
     OR NEW.plan_required IS DISTINCT FROM OLD.plan_required
     OR NEW.agency_id IS DISTINCT FROM OLD.agency_id THEN
    RAISE EXCEPTION 'Plan and billing details can only be changed through billing.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION private.guard_agency_billing_fields()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF private.is_api_user_statement() AND (
    NEW.plan IS DISTINCT FROM OLD.plan OR NEW.status IS DISTINCT FROM OLD.status
    OR NEW.included_clients IS DISTINCT FROM OLD.included_clients
    OR NEW.stripe_customer_id IS DISTINCT FROM OLD.stripe_customer_id
    OR NEW.stripe_subscription_id IS DISTINCT FROM OLD.stripe_subscription_id
    OR NEW.slug IS DISTINCT FROM OLD.slug OR NEW.app_domain IS DISTINCT FROM OLD.app_domain
  ) THEN
    RAISE EXCEPTION 'Plan, status, address and billing of an agency change only through Zenno.' USING ERRCODE = '42501';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS guard_agency_billing_fields ON public.agencies;
CREATE TRIGGER guard_agency_billing_fields BEFORE UPDATE ON public.agencies
  FOR EACH ROW EXECUTE FUNCTION private.guard_agency_billing_fields();

-- 6. RLS on the agency tables -----------------------------------------------------------
ALTER TABLE public.agencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_members ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Members read own agency" ON public.agencies;
CREATE POLICY "Members read own agency" ON public.agencies FOR SELECT TO authenticated
  USING (private.is_agency_member(id) OR public.is_super_admin());
DROP POLICY IF EXISTS "Owners edit own agency branding" ON public.agencies;
CREATE POLICY "Owners edit own agency branding" ON public.agencies FOR UPDATE TO authenticated
  USING (private.is_agency_member(id, ARRAY['owner'])) WITH CHECK (private.is_agency_member(id, ARRAY['owner']));

DROP POLICY IF EXISTS "Members read own agency team" ON public.agency_members;
CREATE POLICY "Members read own agency team" ON public.agency_members FOR SELECT TO authenticated
  USING (private.is_agency_member(agency_id) OR public.is_super_admin());

GRANT SELECT, UPDATE ON public.agencies TO authenticated;
GRANT SELECT ON public.agency_members TO authenticated;

-- 7. RPCs -------------------------------------------------------------------------------
/** Agencies the caller belongs to, for routing after login. */
CREATE OR REPLACE FUNCTION public.get_my_agencies()
RETURNS TABLE (id uuid, name text, slug text, role text, status text, logo_url text, primary_color text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT a.id, a.name, a.slug, m.role, a.status, a.logo_url, a.primary_color
  FROM public.agency_members m
  JOIN public.agencies a ON a.id = m.agency_id
  WHERE m.auth_user_id = auth.uid() AND m.is_active
  ORDER BY a.name;
$$;
REVOKE ALL ON FUNCTION public.get_my_agencies() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_agencies() TO authenticated;

/** Agency home: its clients with plan, setup progress, bookings and AI use this month. */
CREATE OR REPLACE FUNCTION public.get_agency_overview(p_agency_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_month date := date_trunc('month', now() AT TIME ZONE 'Europe/Berlin')::date;
BEGIN
  IF NOT (private.is_agency_member(p_agency_id) OR public.is_super_admin()) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'generated_at', now(),
    'agency', (SELECT to_jsonb(a) - 'stripe_customer_id' - 'stripe_subscription_id' FROM public.agencies a WHERE a.id = p_agency_id),
    'clients', coalesce((
      SELECT jsonb_agg(row_to_json(s) ORDER BY s.created_at DESC)
      FROM (
        SELECT
          b.id, b.name, b.permalink, b.plan_type, b.subscription_status, b.is_active, b.created_at,
          (SELECT a.email FROM public.admin_users a
            WHERE a.business_id = b.id AND a.role = 'owner' ORDER BY a.created_at LIMIT 1) AS owner_email,
          (SELECT count(*) FROM public.services sv WHERE sv.business_id = b.id) AS services_count,
          (SELECT count(*) FROM public.specialists sp WHERE sp.business_id = b.id) AS specialists_count,
          bk.bookings_total, bk.bookings_30d, bk.last_booking_at,
          coalesce(ca.monthly_allowance, 1000) AS ai_monthly_allowance,
          CASE WHEN ca.period_month = v_month THEN ca.used_in_period ELSE 0 END AS ai_used_this_month
        FROM public.businesses b
        LEFT JOIN public.ai_credit_accounts ca ON ca.business_id = b.id
        LEFT JOIN LATERAL (
          SELECT count(*) AS bookings_total,
                 count(*) FILTER (WHERE x.created_at >= now() - interval '30 days') AS bookings_30d,
                 max(x.created_at) AS last_booking_at
          FROM public.bookings x
          WHERE x.business_id = b.id AND coalesce(x.status, '') NOT IN ('cancelled', 'canceled')
        ) bk ON true
        WHERE b.agency_id = p_agency_id
      ) s
    ), '[]'::jsonb)
  );
END;
$$;
REVOKE ALL ON FUNCTION public.get_agency_overview(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_agency_overview(uuid) TO authenticated;

/** Shop address rules shared with sign-up: lowercase letters, digits, dashes. */
CREATE OR REPLACE FUNCTION private.slugify(p_text text)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT nullif(btrim(regexp_replace(lower(coalesce(p_text, '')), '[^a-z0-9]+', '-', 'g'), '-'), '');
$$;

/** A new client shop managed by the agency. Starts on the agency's chosen plan, no Stripe subscription. */
CREATE OR REPLACE FUNCTION public.agency_create_client(
  p_agency_id uuid,
  p_name text,
  p_plan text DEFAULT 'social',
  p_language text DEFAULT 'de'
)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text := btrim(coalesce(p_name, ''));
  v_base text;
  v_permalink text;
  v_business_id uuid;
  v_attempt integer := 0;
BEGIN
  IF NOT private.is_agency_member(p_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.agencies WHERE id = p_agency_id AND status = 'active') THEN
    RAISE EXCEPTION 'This agency can''t add shops right now. Check the agency plan.' USING ERRCODE = 'P0001';
  END IF;
  IF length(v_name) NOT BETWEEN 2 AND 80 THEN
    RAISE EXCEPTION 'Shop name must be 2 to 80 characters.' USING ERRCODE = '22023';
  END IF;
  IF p_plan NOT IN ('pro', 'social') THEN
    RAISE EXCEPTION 'Plan must be pro or social.' USING ERRCODE = '22023';
  END IF;
  IF p_language NOT IN ('en', 'de', 'th') THEN
    RAISE EXCEPTION 'Language must be en, de or th.' USING ERRCODE = '22023';
  END IF;

  v_base := left(coalesce(private.slugify(v_name), 'shop'), 40);
  v_permalink := v_base;
  WHILE EXISTS (SELECT 1 FROM public.businesses WHERE permalink = v_permalink) LOOP
    v_attempt := v_attempt + 1;
    v_permalink := v_base || '-' || substr(md5(random()::text), 1, 4);
    IF v_attempt > 10 THEN
      RAISE EXCEPTION 'Could not find a free shop address.' USING ERRCODE = 'P0001';
    END IF;
  END LOOP;

  PERFORM set_config('zenno.billing_rpc', 'on', true);
  INSERT INTO public.businesses (name, permalink, plan_type, subscription_status, plan_required, is_active,
                                 language, profile_completed, agency_id)
  VALUES (v_name, v_permalink, p_plan, 'active', false, true, p_language, false, p_agency_id)
  RETURNING id INTO v_business_id;
  PERFORM set_config('zenno.billing_rpc', 'off', true);

  RETURN v_business_id;
END;
$$;
REVOKE ALL ON FUNCTION public.agency_create_client(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_create_client(uuid, text, text, text) TO authenticated;

/** Managed mode: the agency sets a client's plan and monthly AI replies (it invoices the client itself). */
CREATE OR REPLACE FUNCTION public.agency_set_client_plan(
  p_business_id uuid,
  p_plan text,
  p_ai_monthly_allowance integer DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_agency_id uuid;
BEGIN
  SELECT agency_id INTO v_agency_id FROM public.businesses WHERE id = p_business_id;
  IF v_agency_id IS NULL OR NOT private.is_agency_member(v_agency_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_plan NOT IN ('pro', 'social', 'paused') THEN
    RAISE EXCEPTION 'Plan must be pro, social or paused.' USING ERRCODE = '22023';
  END IF;
  IF p_ai_monthly_allowance IS NOT NULL AND p_ai_monthly_allowance NOT BETWEEN 0 AND 100000 THEN
    RAISE EXCEPTION 'AI replies per month must be between 0 and 100,000.' USING ERRCODE = '22023';
  END IF;

  PERFORM set_config('zenno.billing_rpc', 'on', true);
  IF p_plan = 'paused' THEN
    UPDATE public.businesses SET subscription_status = 'canceled' WHERE id = p_business_id;
  ELSE
    UPDATE public.businesses SET plan_type = p_plan, subscription_status = 'active' WHERE id = p_business_id;
  END IF;
  PERFORM set_config('zenno.billing_rpc', 'off', true);

  IF p_ai_monthly_allowance IS NOT NULL THEN
    INSERT INTO public.ai_credit_accounts (business_id, monthly_allowance)
    VALUES (p_business_id, p_ai_monthly_allowance)
    ON CONFLICT (business_id) DO UPDATE SET monthly_allowance = EXCLUDED.monthly_allowance, updated_at = now();
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.agency_set_client_plan(uuid, text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_set_client_plan(uuid, text, integer) TO authenticated;

/** Zenno creates an agency for an existing login (agency self sign-up and billing come later). */
CREATE OR REPLACE FUNCTION public.admin_create_agency(p_name text, p_slug text, p_owner_email text)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_owner_id uuid;
  v_agency_id uuid;
  v_email text := lower(btrim(coalesce(p_owner_email, '')));
BEGIN
  IF NOT public.is_super_admin() THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT id INTO v_owner_id FROM auth.users WHERE lower(email) = v_email;
  IF v_owner_id IS NULL THEN
    RAISE EXCEPTION 'No Zenno login with this email. The agency owner signs up first.' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.agencies (name, slug) VALUES (btrim(p_name), lower(btrim(p_slug))) RETURNING id INTO v_agency_id;
  INSERT INTO public.agency_members (agency_id, auth_user_id, email, role) VALUES (v_agency_id, v_owner_id, v_email, 'owner');
  RETURN v_agency_id;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_create_agency(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_create_agency(text, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

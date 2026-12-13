/*
  Agency back office, phase 1 (2026-12-13).

  An agency's team (e.g. RERD on app.rerd.io) sells to a new studio and sets it
  up without a developer: full customer record with an automatic customer
  number, package and price, status, the studio owner's login and a setup
  checklist. Invoices stay manual for now (phase 2: E-Rechnung).

  1. agency_customer_counters: one running number per agency (K-0001, K-0002, ...).
  2. agency_client_profiles: the customer record per client shop. RLS on, no
     direct grants; everything goes through the RPCs below.
  3. RPCs (SECURITY DEFINER, search_path ''):
       agency_save_client_profile(business_id, profile jsonb)   any member; price fields owner only
       agency_set_client_status(business_id, status)            owner only
       agency_invite_shop_owner(business_id, email, full_name)  any member
       agency_create_customer(agency, name, plan, language, profile jsonb)
     agency_create_client (unchanged signature) now also gives the shop a profile.
     get_agency_overview additionally returns profile, app switches, owner login
     state and the setup checklist facts.
  4. Shop owner login: agency_invite_shop_owner creates the shop's owner row in
     admin_users. The owner then signs in on the agency address with the
     key-free login email (send-login-email already accepts every admin email of
     the agency's client shops). A new trigger links that admin row to the login
     once its email is confirmed; admin_users_guard allows exactly this link.
  5. Backfill: every existing agency client gets a profile and a number, in the
     order the shops were created.
*/

-- 1. Tables -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agency_customer_counters (
  agency_id uuid PRIMARY KEY REFERENCES public.agencies(id) ON DELETE CASCADE,
  last_number integer NOT NULL DEFAULT 0 CHECK (last_number >= 0)
);

CREATE TABLE IF NOT EXISTS public.agency_client_profiles (
  business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  customer_number integer NOT NULL CHECK (customer_number > 0),
  owner_name text CHECK (owner_name IS NULL OR length(owner_name) <= 120),
  email text CHECK (email IS NULL OR (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254)),
  phone text CHECK (phone IS NULL OR phone ~ '^[0-9+()/ .-]{5,30}$'),
  street text CHECK (street IS NULL OR length(street) <= 120),
  zip text CHECK (zip IS NULL OR length(zip) <= 12),
  city text CHECK (city IS NULL OR length(city) <= 80),
  country text NOT NULL DEFAULT 'DE' CHECK (country ~ '^[A-Z]{2}$'),
  tax_number text CHECK (tax_number IS NULL OR length(tax_number) <= 30),
  vat_id text CHECK (vat_id IS NULL OR vat_id ~ '^[A-Z]{2}[0-9A-Z]{2,13}$'),
  package_name text CHECK (package_name IS NULL OR length(package_name) <= 80),
  setup_fee_cents integer NOT NULL DEFAULT 0 CHECK (setup_fee_cents BETWEEN 0 AND 10000000),
  monthly_fee_cents integer NOT NULL DEFAULT 0 CHECK (monthly_fee_cents BETWEEN 0 AND 10000000),
  billing_day smallint NOT NULL DEFAULT 1 CHECK (billing_day BETWEEN 1 AND 28),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'cancelled')),
  status_changed_at timestamptz NOT NULL DEFAULT now(),
  owner_invited_at timestamptz,
  notes text CHECK (notes IS NULL OR length(notes) <= 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, customer_number)
);
CREATE INDEX IF NOT EXISTS agency_client_profiles_agency_idx ON public.agency_client_profiles (agency_id);

ALTER TABLE public.agency_customer_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_client_profiles ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agency_customer_counters FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.agency_client_profiles FROM PUBLIC, anon, authenticated;

-- 2. Helpers -----------------------------------------------------------------------------
/** Next customer number of an agency (atomic: concurrent calls never get the same number). */
CREATE OR REPLACE FUNCTION private.next_customer_number(p_agency_id uuid)
RETURNS integer
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.agency_customer_counters AS c (agency_id, last_number)
  VALUES (p_agency_id, 1)
  ON CONFLICT (agency_id) DO UPDATE SET last_number = c.last_number + 1
  RETURNING c.last_number;
$$;

/** K-0001 style label; numbers above 9999 keep all digits (same rule as formatCustomerNumber in the app). */
CREATE OR REPLACE FUNCTION private.format_customer_number(p_number integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT 'K-' || CASE WHEN p_number >= 10000 THEN p_number::text ELSE lpad(p_number::text, 4, '0') END;
$$;

/** The shop's profile, created (with the next number) when it has none yet. Caller checks access. */
CREATE OR REPLACE FUNCTION private.ensure_client_profile(p_business_id uuid)
RETURNS public.agency_client_profiles
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile public.agency_client_profiles;
  v_agency_id uuid;
  v_owner record;
BEGIN
  SELECT * INTO v_profile FROM public.agency_client_profiles WHERE business_id = p_business_id;
  IF FOUND THEN
    RETURN v_profile;
  END IF;

  SELECT b.agency_id INTO v_agency_id FROM public.businesses b WHERE b.id = p_business_id;
  IF v_agency_id IS NULL THEN
    RAISE EXCEPTION 'This shop is not managed by an agency.' USING ERRCODE = '22023';
  END IF;

  SELECT lower(au.email) AS email, au.full_name INTO v_owner
  FROM public.admin_users au
  WHERE au.business_id = p_business_id AND au.role = 'owner'
  ORDER BY au.created_at LIMIT 1;

  INSERT INTO public.agency_client_profiles (business_id, agency_id, customer_number, owner_name, email, status)
  SELECT p_business_id, v_agency_id, private.next_customer_number(v_agency_id),
         left(nullif(btrim(v_owner.full_name), ''), 120),
         CASE WHEN v_owner.email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN v_owner.email END,
         CASE WHEN b.subscription_status = 'active' THEN 'active' ELSE 'suspended' END
  FROM public.businesses b WHERE b.id = p_business_id
  RETURNING * INTO v_profile;
  RETURN v_profile;
END;
$$;

/** Trimmed text field from the profile json: NULL when empty, error when longer than p_max. */
CREATE OR REPLACE FUNCTION private.profile_text(p_profile jsonb, p_key text, p_max integer, p_label text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_value text := nullif(btrim(coalesce(p_profile ->> p_key, '')), '');
BEGIN
  IF v_value IS NOT NULL AND length(v_value) > p_max THEN
    RAISE EXCEPTION '% is too long (max % characters).', p_label, p_max USING ERRCODE = '22023';
  END IF;
  RETURN v_value;
END;
$$;

/** Whole-cent amount from the profile json (0 when missing); error when negative, fractional or too large. */
CREATE OR REPLACE FUNCTION private.profile_cents(p_profile jsonb, p_key text, p_label text)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_raw text := btrim(coalesce(p_profile ->> p_key, '0'));
BEGIN
  IF v_raw ~ '^[0-9]{1,8}$' THEN
    IF v_raw::integer <= 10000000 THEN
      RETURN v_raw::integer;
    END IF;
  END IF;
  RAISE EXCEPTION '% must be a whole amount between 0 and 100,000 €.', p_label USING ERRCODE = '22023';
END;
$$;

/** The profile as the portal sees it: row plus formatted customer number. */
CREATE OR REPLACE FUNCTION private.client_profile_json(p_profile public.agency_client_profiles)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE WHEN p_profile.business_id IS NULL THEN NULL ELSE
    to_jsonb(p_profile) - 'agency_id' || jsonb_build_object('customer_label', private.format_customer_number(p_profile.customer_number))
  END;
$$;

REVOKE ALL ON FUNCTION private.next_customer_number(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.ensure_client_profile(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.format_customer_number(integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.profile_text(jsonb, text, integer, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.profile_cents(jsonb, text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.client_profile_json(public.agency_client_profiles) FROM PUBLIC;

-- 3. Save a customer record -----------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.agency_save_client_profile(p_business_id uuid, p_profile jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_agency_id uuid;
  v_current public.agency_client_profiles;
  v_saved public.agency_client_profiles;
  v_email text;
  v_phone text;
  v_country text;
  v_vat text;
  v_setup integer;
  v_monthly integer;
  v_day integer;
  v_package text;
BEGIN
  SELECT agency_id INTO v_agency_id FROM public.businesses WHERE id = p_business_id;
  IF v_agency_id IS NULL OR NOT private.is_agency_member(v_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_profile IS NULL OR jsonb_typeof(p_profile) <> 'object' THEN
    RAISE EXCEPTION 'Customer data is missing.' USING ERRCODE = '22023';
  END IF;

  v_email := lower(private.profile_text(p_profile, 'email', 254, 'Email'));
  IF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Email address is not valid.' USING ERRCODE = '22023';
  END IF;
  v_phone := private.profile_text(p_profile, 'phone', 30, 'Phone');
  IF v_phone IS NOT NULL AND v_phone !~ '^[0-9+()/ .-]{5,30}$' THEN
    RAISE EXCEPTION 'Phone number is not valid.' USING ERRCODE = '22023';
  END IF;
  v_country := upper(coalesce(private.profile_text(p_profile, 'country', 2, 'Country'), 'DE'));
  IF v_country !~ '^[A-Z]{2}$' THEN
    RAISE EXCEPTION 'Country must be a two-letter code like DE.' USING ERRCODE = '22023';
  END IF;
  v_vat := upper(regexp_replace(coalesce(p_profile ->> 'vat_id', ''), '[\s.-]', '', 'g'));
  v_vat := nullif(v_vat, '');
  IF v_vat IS NOT NULL AND v_vat !~ '^[A-Z]{2}[0-9A-Z]{2,13}$' THEN
    RAISE EXCEPTION 'VAT ID is not valid (e.g. DE123456789).' USING ERRCODE = '22023';
  END IF;
  v_setup := private.profile_cents(p_profile, 'setup_fee_cents', 'Setup fee');
  v_monthly := private.profile_cents(p_profile, 'monthly_fee_cents', 'Monthly fee');
  v_day := CASE WHEN coalesce(p_profile ->> 'billing_day', '1') ~ '^[0-9]{1,2}$'
                THEN (coalesce(p_profile ->> 'billing_day', '1'))::integer END;
  IF v_day IS NULL OR v_day NOT BETWEEN 1 AND 28 THEN
    RAISE EXCEPTION 'Billing day must be between 1 and 28.' USING ERRCODE = '22023';
  END IF;
  v_package := private.profile_text(p_profile, 'package_name', 80, 'Package');

  v_current := private.ensure_client_profile(p_business_id);

  -- Prices are the owner's call, like plans (agency_set_client_plan).
  IF NOT private.is_agency_member(v_agency_id, ARRAY['owner']) AND (
       v_setup IS DISTINCT FROM v_current.setup_fee_cents
    OR v_monthly IS DISTINCT FROM v_current.monthly_fee_cents
    OR v_day IS DISTINCT FROM v_current.billing_day::integer
    OR v_package IS DISTINCT FROM v_current.package_name
  ) THEN
    RAISE EXCEPTION 'Only the agency owner can change package and prices.' USING ERRCODE = '42501';
  END IF;

  UPDATE public.agency_client_profiles SET
    owner_name = private.profile_text(p_profile, 'owner_name', 120, 'Owner name'),
    email = v_email,
    phone = v_phone,
    street = private.profile_text(p_profile, 'street', 120, 'Street'),
    zip = private.profile_text(p_profile, 'zip', 12, 'Postcode'),
    city = private.profile_text(p_profile, 'city', 80, 'City'),
    country = v_country,
    tax_number = private.profile_text(p_profile, 'tax_number', 30, 'Tax number'),
    vat_id = v_vat,
    package_name = v_package,
    setup_fee_cents = v_setup,
    monthly_fee_cents = v_monthly,
    billing_day = v_day,
    notes = private.profile_text(p_profile, 'notes', 2000, 'Notes'),
    updated_at = now()
  WHERE business_id = p_business_id
  RETURNING * INTO v_saved;

  RETURN private.client_profile_json(v_saved);
END;
$$;
REVOKE ALL ON FUNCTION public.agency_save_client_profile(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_save_client_profile(uuid, jsonb) TO authenticated;

-- 4. Status ------------------------------------------------------------------------------------
/** active | suspended | cancelled. Suspended and cancelled shops stop like a paused shop today. */
CREATE OR REPLACE FUNCTION public.agency_set_client_status(p_business_id uuid, p_status text)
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
  IF p_status IS NULL OR p_status NOT IN ('active', 'suspended', 'cancelled') THEN
    RAISE EXCEPTION 'Status must be active, suspended or cancelled.' USING ERRCODE = '22023';
  END IF;

  PERFORM private.ensure_client_profile(p_business_id);
  UPDATE public.agency_client_profiles
  SET status = p_status, status_changed_at = now(), updated_at = now()
  WHERE business_id = p_business_id AND status IS DISTINCT FROM p_status;

  PERFORM set_config('zenno.billing_rpc', 'on', true);
  UPDATE public.businesses
  SET subscription_status = CASE WHEN p_status = 'active' THEN 'active' ELSE 'canceled' END
  WHERE id = p_business_id;
  PERFORM set_config('zenno.billing_rpc', 'off', true);
END;
$$;
REVOKE ALL ON FUNCTION public.agency_set_client_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_set_client_status(uuid, text) TO authenticated;

-- 5. Shop owner login -------------------------------------------------------------------------
/**
  Creates (or re-sends for) the shop's owner row. Returns { admin_user_id, has_login }.
  The portal then sends the agency's key-free login email to that address.
*/
CREATE OR REPLACE FUNCTION public.agency_invite_shop_owner(p_business_id uuid, p_email text, p_full_name text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_agency_id uuid;
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name text := btrim(coalesce(p_full_name, ''));
  v_existing record;
  v_has_row boolean;
  v_login_id uuid;
  v_admin_id uuid;
BEGIN
  SELECT agency_id INTO v_agency_id FROM public.businesses WHERE id = p_business_id;
  IF v_agency_id IS NULL OR NOT private.is_agency_member(v_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 254 THEN
    RAISE EXCEPTION 'Email address is not valid.' USING ERRCODE = '22023';
  END IF;
  IF length(v_name) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'Name must be 2 to 120 characters.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.agency_members m WHERE lower(m.email) = v_email AND m.is_active) THEN
    RAISE EXCEPTION 'This email belongs to an agency team login. Use the studio owner''s own email.' USING ERRCODE = '22023';
  END IF;

  SELECT au.id, au.business_id, au.role INTO v_existing
  FROM public.admin_users au WHERE lower(au.email) = v_email LIMIT 1;
  v_has_row := FOUND;
  IF v_has_row AND v_existing.business_id IS DISTINCT FROM p_business_id THEN
    RAISE EXCEPTION 'This email already has a login for another shop.' USING ERRCODE = '23505';
  END IF;
  IF v_has_row AND v_existing.role IS DISTINCT FROM 'owner' THEN
    RAISE EXCEPTION 'This email is already on the shop''s team with another role.' USING ERRCODE = '23505';
  END IF;
  IF NOT v_has_row AND EXISTS (
    SELECT 1 FROM public.admin_users au
    WHERE au.business_id = p_business_id AND au.role = 'owner' AND au.is_active
  ) THEN
    RAISE EXCEPTION 'This shop already has an owner login.' USING ERRCODE = '23505';
  END IF;

  IF v_has_row THEN
    UPDATE public.admin_users SET full_name = v_name, is_active = true WHERE id = v_existing.id
    RETURNING id, coalesce(auth_user_id, user_id) INTO v_admin_id, v_login_id;
  ELSE
    -- Link straight away when this person already has a confirmed login.
    SELECT u.id INTO v_login_id FROM auth.users u
    WHERE lower(u.email) = v_email AND u.email_confirmed_at IS NOT NULL LIMIT 1;
    INSERT INTO public.admin_users (email, full_name, role, is_owner, business_id, is_active, user_id, auth_user_id)
    VALUES (v_email, v_name, 'owner', true, p_business_id, true, v_login_id, v_login_id)
    RETURNING id INTO v_admin_id;
  END IF;

  PERFORM private.ensure_client_profile(p_business_id);
  UPDATE public.agency_client_profiles
  SET owner_invited_at = now(),
      owner_name = coalesce(owner_name, left(v_name, 120)),
      email = coalesce(email, v_email),
      updated_at = now()
  WHERE business_id = p_business_id;

  RETURN jsonb_build_object('admin_user_id', v_admin_id, 'has_login', v_login_id IS NOT NULL);
END;
$$;
REVOKE ALL ON FUNCTION public.agency_invite_shop_owner(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_invite_shop_owner(uuid, text, text) TO authenticated;

/** admin_users_guard (20261014160000) plus one exception: linking a row to the login that owns its email. */
CREATE OR REPLACE FUNCTION private.admin_users_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  email_matches_login boolean := false;
  is_login_link boolean := false;
BEGIN
  NEW.password_hash := NULL;  -- passwords live in Supabase Auth only

  IF TG_OP = 'UPDATE' AND NEW.email IS DISTINCT FROM OLD.email AND NEW.user_id IS NOT NULL THEN
    SELECT lower(u.email) = lower(NEW.email) INTO email_matches_login
    FROM auth.users u WHERE u.id = NEW.user_id;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.user_id IS NULL AND OLD.auth_user_id IS NULL
     AND NEW.user_id IS NOT NULL AND NEW.auth_user_id = NEW.user_id
     AND NEW.email IS NOT DISTINCT FROM OLD.email THEN
    SELECT lower(u.email) = lower(NEW.email) AND u.email_confirmed_at IS NOT NULL INTO is_login_link
    FROM auth.users u WHERE u.id = NEW.user_id;
  END IF;

  IF TG_OP = 'UPDATE' AND COALESCE(auth.role(), '') <> 'service_role' AND (
       NEW.business_id IS DISTINCT FROM OLD.business_id
    OR (NEW.user_id IS DISTINCT FROM OLD.user_id AND NOT COALESCE(is_login_link, false))
    OR (NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id AND NOT COALESCE(is_login_link, false))
    OR (NEW.email IS DISTINCT FROM OLD.email AND NOT COALESCE(email_matches_login, false))
    OR NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_owner IS DISTINCT FROM OLD.is_owner
    OR NEW.is_super_admin IS DISTINCT FROM OLD.is_super_admin
  ) THEN
    RAISE EXCEPTION 'These account fields can only be changed by Zenno support.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$function$;

/** Once a login's email is confirmed, link admin rows that were created for that email before the login existed. */
CREATE OR REPLACE FUNCTION private.link_admin_rows_to_login()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  BEGIN
    UPDATE public.admin_users
       SET user_id = NEW.id, auth_user_id = NEW.id
     WHERE lower(email) = lower(NEW.email)
       AND user_id IS NULL AND auth_user_id IS NULL;
  EXCEPTION WHEN OTHERS THEN
    -- Never block a sign-in; the email fallback in get_admin_business_id still finds the shop.
    RAISE WARNING 'admin row link skipped for user %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$function$;
REVOKE ALL ON FUNCTION private.link_admin_rows_to_login() FROM PUBLIC;

DROP TRIGGER IF EXISTS link_admin_rows_to_login ON auth.users;
CREATE TRIGGER link_admin_rows_to_login
  AFTER INSERT OR UPDATE OF email_confirmed_at ON auth.users
  FOR EACH ROW
  WHEN (NEW.email_confirmed_at IS NOT NULL AND NEW.email IS NOT NULL)
  EXECUTE FUNCTION private.link_admin_rows_to_login();

-- 6. Create a client with its customer record ----------------------------------------------------
/** Unchanged signature and behaviour; the new shop now also gets its profile and customer number. */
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

  PERFORM private.ensure_client_profile(v_business_id);
  RETURN v_business_id;
END;
$$;
REVOKE ALL ON FUNCTION public.agency_create_client(uuid, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_create_client(uuid, text, text, text) TO authenticated;

/** New client shop plus its full customer record in one transaction. Returns { business_id, profile }. */
CREATE OR REPLACE FUNCTION public.agency_create_customer(
  p_agency_id uuid,
  p_name text,
  p_plan text,
  p_language text,
  p_profile jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid;
BEGIN
  v_business_id := public.agency_create_client(p_agency_id, p_name, p_plan, p_language);
  RETURN jsonb_build_object(
    'business_id', v_business_id,
    'profile', public.agency_save_client_profile(v_business_id, coalesce(p_profile, '{}'::jsonb))
  );
END;
$$;
REVOKE ALL ON FUNCTION public.agency_create_customer(uuid, text, text, text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_create_customer(uuid, text, text, text, jsonb) TO authenticated;

-- 7. Overview with back-office data ------------------------------------------------------------------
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
          ow.email AS owner_email,
          ow.full_name AS owner_name,
          (ow.id IS NOT NULL AND coalesce(ow.auth_user_id, ow.user_id) IS NOT NULL) AS owner_has_login,
          (SELECT count(*) FROM public.services sv WHERE sv.business_id = b.id) AS services_count,
          (SELECT count(*) FROM public.specialists sp WHERE sp.business_id = b.id) AS specialists_count,
          EXISTS (SELECT 1 FROM public.working_hours wh WHERE wh.business_id = b.id) AS has_hours,
          (coalesce(b.logo_url, '') ~ '^https?://' OR coalesce(b.custom_logo_url, '') ~ '^https?://') AS has_logo,
          bk.bookings_total, bk.bookings_30d, bk.last_booking_at, bk.online_bookings,
          coalesce(ca.monthly_allowance, 1000) AS ai_monthly_allowance,
          CASE WHEN ca.period_month = v_month THEN ca.used_in_period ELSE 0 END AS ai_used_this_month,
          private.client_profile_json(p) AS profile,
          (SELECT coalesce(jsonb_object_agg(ba.app_key, ba.enabled), '{}'::jsonb)
             FROM public.business_apps ba WHERE ba.business_id = b.id) AS app_switches
        FROM public.businesses b
        LEFT JOIN public.ai_credit_accounts ca ON ca.business_id = b.id
        LEFT JOIN public.agency_client_profiles p ON p.business_id = b.id
        LEFT JOIN LATERAL (
          SELECT au.id, au.email, au.full_name, au.auth_user_id, au.user_id
          FROM public.admin_users au
          WHERE au.business_id = b.id AND au.role = 'owner'
          ORDER BY au.is_active DESC, au.created_at LIMIT 1
        ) ow ON true
        LEFT JOIN LATERAL (
          SELECT count(*) AS bookings_total,
                 count(*) FILTER (WHERE x.created_at >= now() - interval '30 days') AS bookings_30d,
                 count(*) FILTER (WHERE x.channel IS NOT NULL AND x.channel <> 'admin') AS online_bookings,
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

-- 8. Backfill: a profile and a number for every existing agency client, oldest shop first ----------
DO $$
DECLARE
  v_shop record;
BEGIN
  FOR v_shop IN
    SELECT b.id FROM public.businesses b
    WHERE b.agency_id IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM public.agency_client_profiles p WHERE p.business_id = b.id)
    ORDER BY b.agency_id, b.created_at, b.id
  LOOP
    PERFORM private.ensure_client_profile(v_shop.id);
  END LOOP;
END;
$$;

NOTIFY pgrst, 'reload schema';

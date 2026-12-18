/*
  Agency selling (2026-12-18): agencies earn through their own Stripe account.

  Structure copied from proven open-source tools:
    - Twenty CRM "opportunity": name, amount, close date, stage, probability.
    - Invoice Ninja quotes: draft -> sent -> accepted / declined / expired, a public
      link the customer opens to accept, accepted quotes turn into billing.
    - Stripe Connect (Standard accounts, hosted onboarding): the agency connects its
      own Stripe account without anyone pasting keys; on acceptance a Stripe customer
      plus subscription (monthly lines) / invoice (one-time lines) is created on the
      agency's connected account (edge function agency-quote).

  1. Roles: agency_members.role gains 'sales' (marketing / sales team, test accounts).
     private.is_agency_member(agency) without roles now means owner or staff, so every
     existing check keeps sales out by default (client shops, invoices, settings,
     branding). Selling RPCs ask explicitly for owner, staff or sales.
     private.agency_can_open() (running client shops, incl. their money settings) is
     owner/staff only.
  2. Team invites: the owner invites a login by email with role staff or sales;
     get_my_agencies() turns a pending invite into a membership once that email has
     signed in (confirmed). claim_agency_login_email also accepts invited emails.
  3. Stripe Connect fields on agencies; only service code may change them.
  4. agency_deals (pipeline) and agency_quotes (Angebote). RLS on, no table grants:
     all access through SECURITY DEFINER RPCs below.
*/

-- 1. Roles -----------------------------------------------------------------------------
ALTER TABLE public.agency_members DROP CONSTRAINT IF EXISTS agency_members_role_check;
ALTER TABLE public.agency_members ADD CONSTRAINT agency_members_role_check
  CHECK (role IN ('owner', 'staff', 'sales'));

/** Is the caller an active member of this agency? Without roles: owner or staff (sales only where asked for). */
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
      AND m.role = ANY (coalesce(p_roles, ARRAY['owner', 'staff']))
  );
$$;

/** May the caller run this shop as its agency? Owner or staff of an agency that isn't stopped (never sales). */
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
      AND m.role IN ('owner', 'staff')
  );
$$;

-- 2. Team invites ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agency_member_invites (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  email text NOT NULL CHECK (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254 AND email = lower(email)),
  full_name text CHECK (full_name IS NULL OR length(btrim(full_name)) BETWEEN 2 AND 120),
  role text NOT NULL CHECK (role IN ('staff', 'sales')),
  invited_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, email)
);
ALTER TABLE public.agency_member_invites ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agency_member_invites FROM PUBLIC, anon, authenticated;

/** The caller's agencies; first turns pending invites for the caller's confirmed email into memberships. */
CREATE OR REPLACE FUNCTION public.get_my_agencies()
RETURNS TABLE (id uuid, name text, slug text, role text, status text, logo_url text, primary_color text)
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_email text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;
  SELECT lower(u.email) INTO v_email FROM auth.users u
  WHERE u.id = v_uid AND u.email_confirmed_at IS NOT NULL;

  IF v_email IS NOT NULL AND EXISTS (SELECT 1 FROM public.agency_member_invites i WHERE i.email = v_email) THEN
    INSERT INTO public.agency_members AS am (agency_id, auth_user_id, email, role)
    SELECT i.agency_id, v_uid, v_email, i.role
    FROM public.agency_member_invites i
    WHERE i.email = v_email
    ON CONFLICT (agency_id, auth_user_id) DO UPDATE
      SET is_active = true,
          role = CASE WHEN am.role = 'owner' THEN 'owner' ELSE EXCLUDED.role END;
    DELETE FROM public.agency_member_invites i WHERE i.email = v_email;
  END IF;

  RETURN QUERY
  SELECT a.id, a.name, a.slug, m.role, a.status, a.logo_url, a.primary_color
  FROM public.agency_members m
  JOIN public.agencies a ON a.id = m.agency_id
  WHERE m.auth_user_id = v_uid AND m.is_active
  ORDER BY a.name;
END;
$$;
REVOKE ALL ON FUNCTION public.get_my_agencies() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_my_agencies() TO authenticated;

/** Login emails on the agency address: its team, invited team, and its client shops' admins (once a minute). */
CREATE OR REPLACE FUNCTION public.claim_agency_login_email(p_agency_id uuid, p_email text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_claimed text;
BEGIN
  IF v_email = '' OR p_agency_id IS NULL THEN
    RETURN false;
  END IF;
  IF NOT (
    EXISTS (
      SELECT 1 FROM public.agency_members m
      WHERE m.agency_id = p_agency_id AND m.is_active AND lower(m.email) = v_email
    )
    OR EXISTS (
      SELECT 1 FROM public.agency_member_invites i
      WHERE i.agency_id = p_agency_id AND i.email = v_email
    )
    OR EXISTS (
      SELECT 1 FROM public.admin_users au
      JOIN public.businesses b ON b.id = au.business_id
      WHERE b.agency_id = p_agency_id AND lower(au.email) = v_email
    )
  ) THEN
    RETURN false;
  END IF;

  INSERT INTO public.login_email_throttle AS t (email, sent_at)
  VALUES (v_email, now())
  ON CONFLICT (email) DO UPDATE SET sent_at = now()
    WHERE t.sent_at < now() - interval '1 minute'
  RETURNING t.email INTO v_claimed;
  RETURN v_claimed IS NOT NULL;
END;
$$;
REVOKE ALL ON FUNCTION public.claim_agency_login_email(uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_agency_login_email(uuid, text) TO service_role;

/** Team list for the owner: members and pending invites. */
CREATE OR REPLACE FUNCTION public.agency_list_team(p_agency_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_agency_member(p_agency_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'members', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', m.id, 'email', m.email, 'role', m.role, 'is_self', m.auth_user_id = auth.uid())
        ORDER BY (m.role = 'owner') DESC, m.email)
      FROM public.agency_members m WHERE m.agency_id = p_agency_id AND m.is_active
    ), '[]'::jsonb),
    'invites', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', i.id, 'email', i.email, 'role', i.role, 'full_name', i.full_name, 'created_at', i.created_at)
        ORDER BY i.created_at DESC)
      FROM public.agency_member_invites i WHERE i.agency_id = p_agency_id
    ), '[]'::jsonb)
  );
END;
$$;

/** Owner invites a team login (staff or sales). An existing member just gets the new role. */
CREATE OR REPLACE FUNCTION public.agency_invite_member(p_agency_id uuid, p_email text, p_role text, p_full_name text DEFAULT NULL)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_name text := nullif(btrim(coalesce(p_full_name, '')), '');
BEGIN
  IF NOT private.is_agency_member(p_agency_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_role NOT IN ('staff', 'sales') THEN
    RAISE EXCEPTION 'Unknown role.' USING ERRCODE = '22023';
  END IF;
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 254 THEN
    RAISE EXCEPTION 'Email address is not valid.' USING ERRCODE = '22023';
  END IF;
  IF v_name IS NOT NULL AND length(v_name) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'Name must be 2 to 120 characters.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.admin_users au WHERE lower(au.email) = v_email) THEN
    RAISE EXCEPTION 'This email already runs a studio. Use a separate email for the team login.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM public.agency_members m WHERE m.agency_id = p_agency_id AND lower(m.email) = v_email AND m.role = 'owner') THEN
    RAISE EXCEPTION 'This is the owner login.' USING ERRCODE = '22023';
  END IF;

  IF EXISTS (SELECT 1 FROM public.agency_members m WHERE m.agency_id = p_agency_id AND lower(m.email) = v_email) THEN
    UPDATE public.agency_members SET role = p_role, is_active = true
    WHERE agency_id = p_agency_id AND lower(email) = v_email;
    RETURN;
  END IF;

  INSERT INTO public.agency_member_invites AS inv (agency_id, email, full_name, role, invited_by)
  VALUES (p_agency_id, v_email, v_name, p_role, auth.uid())
  ON CONFLICT (agency_id, email) DO UPDATE SET role = EXCLUDED.role, full_name = coalesce(EXCLUDED.full_name, inv.full_name);
END;
$$;

/** Owner removes a team login or a pending invite (never the owner). */
CREATE OR REPLACE FUNCTION public.agency_remove_member(p_agency_id uuid, p_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_agency_member(p_agency_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.agency_member_invites WHERE id = p_id AND agency_id = p_agency_id;
  IF FOUND THEN
    RETURN;
  END IF;
  UPDATE public.agency_members SET is_active = false
  WHERE id = p_id AND agency_id = p_agency_id AND role <> 'owner';
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Team login not found.' USING ERRCODE = '22023';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.agency_list_team(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.agency_invite_member(uuid, text, text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.agency_remove_member(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_list_team(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_invite_member(uuid, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_remove_member(uuid, uuid) TO authenticated;

-- 3. Stripe Connect on the agency ----------------------------------------------------------
ALTER TABLE public.agencies
  ADD COLUMN IF NOT EXISTS stripe_connect_account_id text,
  ADD COLUMN IF NOT EXISTS stripe_connect_charges_enabled boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_connect_details_submitted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS stripe_connect_updated_at timestamptz;

/** Connect fields change only through service code (agency-stripe-connect), never through the API. */
CREATE OR REPLACE FUNCTION private.agencies_connect_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF private.is_api_user_statement() AND (
    NEW.stripe_connect_account_id IS DISTINCT FROM OLD.stripe_connect_account_id
    OR NEW.stripe_connect_charges_enabled IS DISTINCT FROM OLD.stripe_connect_charges_enabled
    OR NEW.stripe_connect_details_submitted IS DISTINCT FROM OLD.stripe_connect_details_submitted
    OR NEW.stripe_connect_updated_at IS DISTINCT FROM OLD.stripe_connect_updated_at
  ) THEN
    RAISE EXCEPTION 'Stripe connection fields are managed by the system.' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.agencies_connect_guard() FROM PUBLIC;
DROP TRIGGER IF EXISTS agencies_connect_guard ON public.agencies;
CREATE TRIGGER agencies_connect_guard BEFORE UPDATE ON public.agencies
  FOR EACH ROW EXECUTE FUNCTION private.agencies_connect_guard();

-- 4. Deals and quotes ------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agency_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  company_name text NOT NULL CHECK (length(btrim(company_name)) BETWEEN 2 AND 120),
  contact_name text CHECK (contact_name IS NULL OR length(contact_name) <= 120),
  contact_email text CHECK (contact_email IS NULL OR (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(contact_email) <= 254)),
  contact_phone text CHECK (contact_phone IS NULL OR contact_phone ~ '^[0-9+()/ .-]{5,30}$'),
  stage text NOT NULL DEFAULT 'lead' CHECK (stage IN ('lead', 'talking', 'proposal', 'negotiation', 'won', 'lost')),
  value_cents bigint NOT NULL DEFAULT 0 CHECK (value_cents BETWEEN 0 AND 10000000000),
  expected_close date,
  notes text CHECK (notes IS NULL OR length(notes) <= 2000),
  won_at timestamptz,
  lost_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS agency_deals_agency_idx ON public.agency_deals (agency_id, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.agency_quote_counters (
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  year integer NOT NULL CHECK (year BETWEEN 2000 AND 2999),
  last_number integer NOT NULL DEFAULT 0 CHECK (last_number >= 0),
  PRIMARY KEY (agency_id, year)
);

CREATE TABLE IF NOT EXISTS public.agency_quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  deal_id uuid NOT NULL REFERENCES public.agency_deals(id) ON DELETE CASCADE,
  quote_number text NOT NULL CHECK (length(quote_number) BETWEEN 3 AND 40),
  public_token uuid NOT NULL DEFAULT gen_random_uuid() UNIQUE,
  language text NOT NULL DEFAULT 'de' CHECK (language IN ('de', 'en', 'th')),
  recipient jsonb NOT NULL CHECK (jsonb_typeof(recipient) = 'object'),
  intro text CHECK (intro IS NULL OR length(intro) <= 2000),
  items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) BETWEEN 1 AND 30),
  vat_bps integer NOT NULL CHECK (vat_bps BETWEEN 0 AND 2500),
  is_small_business boolean NOT NULL DEFAULT false,
  one_time_net_cents bigint NOT NULL CHECK (one_time_net_cents >= 0),
  monthly_net_cents bigint NOT NULL CHECK (monthly_net_cents >= 0),
  currency text NOT NULL DEFAULT 'EUR' CHECK (currency ~ '^[A-Z]{3}$'),
  valid_until date NOT NULL,
  seller jsonb,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'accepted', 'declined')),
  sent_at timestamptz,
  sent_to text,
  viewed_at timestamptz,
  accepted_at timestamptz,
  accepted_by_name text CHECK (accepted_by_name IS NULL OR length(accepted_by_name) <= 120),
  declined_at timestamptz,
  stripe_customer_id text,
  stripe_subscription_id text,
  stripe_invoice_id text,
  stripe_invoice_url text,
  stripe_error text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, quote_number)
);
CREATE INDEX IF NOT EXISTS agency_quotes_deal_idx ON public.agency_quotes (deal_id, created_at DESC);
CREATE INDEX IF NOT EXISTS agency_quotes_agency_idx ON public.agency_quotes (agency_id, created_at DESC);

ALTER TABLE public.agency_deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_quote_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_quotes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agency_deals FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.agency_quote_counters FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.agency_quotes FROM PUBLIC, anon, authenticated;

/** A sent quote is a promise: its content stays as sent (only status and Stripe fields change). */
CREATE OR REPLACE FUNCTION private.agency_quotes_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_mutable text[] := ARRAY['status', 'sent_at', 'sent_to', 'viewed_at', 'accepted_at', 'accepted_by_name', 'declined_at',
    'stripe_customer_id', 'stripe_subscription_id', 'stripe_invoice_id', 'stripe_invoice_url', 'stripe_error', 'updated_at', 'seller'];
BEGIN
  IF OLD.status <> 'draft' AND (to_jsonb(NEW) - v_mutable) IS DISTINCT FROM (to_jsonb(OLD) - v_mutable) THEN
    RAISE EXCEPTION 'A sent quote cannot be changed. Make a new quote instead.' USING ERRCODE = '42501';
  END IF;
  IF OLD.status <> 'draft' AND NEW.seller IS DISTINCT FROM OLD.seller THEN
    RAISE EXCEPTION 'A sent quote cannot be changed.' USING ERRCODE = '42501';
  END IF;
  IF OLD.status IN ('accepted', 'declined') AND NEW.status <> OLD.status THEN
    RAISE EXCEPTION 'This quote is already decided.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.agency_quotes_guard() FROM PUBLIC;
DROP TRIGGER IF EXISTS agency_quotes_guard ON public.agency_quotes;
CREATE TRIGGER agency_quotes_guard BEFORE UPDATE ON public.agency_quotes
  FOR EACH ROW EXECUTE FUNCTION private.agency_quotes_guard();

-- 5. Helpers -----------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.can_sell(p_agency_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.is_agency_member(p_agency_id, ARRAY['owner', 'staff', 'sales']);
$$;
REVOKE ALL ON FUNCTION private.can_sell(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.can_sell(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION private.next_quote_number(p_agency_id uuid)
RETURNS text
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_year integer := extract(year FROM private.berlin_today())::integer;
  v_number integer;
BEGIN
  INSERT INTO public.agency_quote_counters AS c (agency_id, year, last_number)
  VALUES (p_agency_id, v_year, 1)
  ON CONFLICT (agency_id, year) DO UPDATE SET last_number = c.last_number + 1
  RETURNING c.last_number INTO v_number;
  RETURN 'AN-' || v_year || '-' || CASE WHEN v_number >= 10000 THEN v_number::text ELSE lpad(v_number::text, 4, '0') END;
END;
$$;
REVOKE ALL ON FUNCTION private.next_quote_number(uuid) FROM PUBLIC;

/** Validated line items: [{label, kind one_time|monthly, quantity 1..1000, unit_cents 0..10M}]. */
CREATE OR REPLACE FUNCTION private.clean_quote_items(p_items jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_item jsonb;
  v_out jsonb := '[]'::jsonb;
  v_label text;
  v_kind text;
  v_qty integer;
  v_unit bigint;
BEGIN
  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) NOT BETWEEN 1 AND 30 THEN
    RAISE EXCEPTION 'A quote needs 1 to 30 lines.' USING ERRCODE = '22023';
  END IF;
  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items) LOOP
    v_label := btrim(coalesce(v_item->>'label', ''));
    v_kind := v_item->>'kind';
    BEGIN
      v_qty := (v_item->>'quantity')::integer;
      v_unit := (v_item->>'unit_cents')::bigint;
    EXCEPTION WHEN others THEN
      RAISE EXCEPTION 'Quantity and price must be numbers.' USING ERRCODE = '22023';
    END;
    IF length(v_label) NOT BETWEEN 1 AND 120 THEN
      RAISE EXCEPTION 'Every line needs a name (up to 120 characters).' USING ERRCODE = '22023';
    END IF;
    IF v_kind NOT IN ('one_time', 'monthly') THEN
      RAISE EXCEPTION 'Every line is one-time or monthly.' USING ERRCODE = '22023';
    END IF;
    IF v_qty IS NULL OR v_qty NOT BETWEEN 1 AND 1000 OR v_unit IS NULL OR v_unit NOT BETWEEN 0 AND 10000000 THEN
      RAISE EXCEPTION 'Quantity 1 to 1000, price 0 to 100,000.' USING ERRCODE = '22023';
    END IF;
    v_out := v_out || jsonb_build_array(jsonb_build_object('label', v_label, 'kind', v_kind, 'quantity', v_qty, 'unit_cents', v_unit));
  END LOOP;
  RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION private.clean_quote_recipient(p_recipient jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_company text := btrim(coalesce(p_recipient->>'company_name', ''));
  v_email text := lower(btrim(coalesce(p_recipient->>'email', '')));
  v_name text := nullif(btrim(coalesce(p_recipient->>'contact_name', '')), '');
  v_street text := nullif(btrim(coalesce(p_recipient->>'street', '')), '');
  v_zip text := nullif(btrim(coalesce(p_recipient->>'zip', '')), '');
  v_city text := nullif(btrim(coalesce(p_recipient->>'city', '')), '');
BEGIN
  IF length(v_company) NOT BETWEEN 2 AND 120 THEN
    RAISE EXCEPTION 'Company name must be 2 to 120 characters.' USING ERRCODE = '22023';
  END IF;
  IF v_email <> '' AND (v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' OR length(v_email) > 254) THEN
    RAISE EXCEPTION 'Email address is not valid.' USING ERRCODE = '22023';
  END IF;
  IF coalesce(length(v_name), 0) > 120 OR coalesce(length(v_street), 0) > 120 OR coalesce(length(v_zip), 0) > 12 OR coalesce(length(v_city), 0) > 80 THEN
    RAISE EXCEPTION 'An address field is too long.' USING ERRCODE = '22023';
  END IF;
  RETURN jsonb_strip_nulls(jsonb_build_object('company_name', v_company, 'contact_name', v_name,
    'email', nullif(v_email, ''), 'street', v_street, 'zip', v_zip, 'city', v_city));
END;
$$;

/** Value of a deal from a quote: one-time + 12 monthly payments (net). */
CREATE OR REPLACE FUNCTION private.quote_year_value(p_one_time bigint, p_monthly bigint)
RETURNS bigint
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT p_one_time + 12 * p_monthly;
$$;

/** Seller block printed on quotes: invoice details when the agency has them, else its name. */
CREATE OR REPLACE FUNCTION private.agency_seller_snapshot(p_agency_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT coalesce(
    (SELECT jsonb_strip_nulls(jsonb_build_object('name', s.legal_name, 'street', s.street, 'zip', s.zip, 'city', s.city,
       'tax_number', s.tax_number, 'vat_id', s.vat_id, 'email', s.email, 'phone', s.phone))
     FROM public.agency_invoice_settings s WHERE s.agency_id = p_agency_id),
    (SELECT jsonb_strip_nulls(jsonb_build_object('name', a.name, 'email', a.support_email)) FROM public.agencies a WHERE a.id = p_agency_id)
  );
$$;
REVOKE ALL ON FUNCTION private.agency_seller_snapshot(uuid) FROM PUBLIC;

/** A quote row as the portal sees it (status "expired" is derived: sent and past valid_until). */
CREATE OR REPLACE FUNCTION private.quote_json(q public.agency_quotes)
RETURNS jsonb
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (to_jsonb(q) - 'public_token') || jsonb_build_object(
    'display_status', CASE WHEN q.status = 'sent' AND q.valid_until < private.berlin_today() THEN 'expired' ELSE q.status END,
    'public_token', CASE WHEN q.status = 'draft' THEN NULL ELSE q.public_token END);
$$;

-- 6. Portal RPCs ----------------------------------------------------------------------------------
/** Everything the selling area shows: deals, quotes, known clients, tax defaults and the Stripe state. */
CREATE OR REPLACE FUNCTION public.agency_sales_overview(p_agency_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.can_sell(p_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'deals', coalesce((SELECT jsonb_agg(to_jsonb(d) ORDER BY d.updated_at DESC) FROM public.agency_deals d WHERE d.agency_id = p_agency_id), '[]'::jsonb),
    'quotes', coalesce((SELECT jsonb_agg(private.quote_json(q) ORDER BY q.created_at DESC) FROM public.agency_quotes q WHERE q.agency_id = p_agency_id), '[]'::jsonb),
    'clients', coalesce((
      SELECT jsonb_agg(jsonb_build_object('id', b.id, 'name', b.name,
        'contact_name', p.owner_name, 'email', p.email, 'street', p.street, 'zip', p.zip, 'city', p.city) ORDER BY b.name)
      FROM public.businesses b LEFT JOIN public.agency_client_profiles p ON p.business_id = b.id
      WHERE b.agency_id = p_agency_id
    ), '[]'::jsonb),
    'tax', coalesce(
      (SELECT jsonb_build_object('vat_bps', s.vat_rate_bps, 'is_small_business', s.is_small_business, 'has_settings', true)
       FROM public.agency_invoice_settings s WHERE s.agency_id = p_agency_id),
      jsonb_build_object('vat_bps', 1900, 'is_small_business', false, 'has_settings', false)),
    'seller', private.agency_seller_snapshot(p_agency_id),
    'stripe', (SELECT jsonb_build_object('connected', a.stripe_connect_account_id IS NOT NULL,
        'charges_enabled', a.stripe_connect_charges_enabled, 'details_submitted', a.stripe_connect_details_submitted)
      FROM public.agencies a WHERE a.id = p_agency_id)
  );
END;
$$;

/** Create or update a deal (pipeline card). */
CREATE OR REPLACE FUNCTION public.agency_save_deal(p_agency_id uuid, p_deal_id uuid, p_deal jsonb)
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_stage text := coalesce(p_deal->>'stage', 'lead');
  v_value bigint;
  v_business uuid := nullif(p_deal->>'business_id', '')::uuid;
  v_close date := nullif(p_deal->>'expected_close', '')::date;
  v_id uuid;
BEGIN
  IF NOT private.can_sell(p_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  BEGIN
    v_value := coalesce(nullif(p_deal->>'value_cents', '')::bigint, 0);
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'Value must be a number.' USING ERRCODE = '22023';
  END;
  IF v_business IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = v_business AND b.agency_id = p_agency_id) THEN
    RAISE EXCEPTION 'Unknown customer.' USING ERRCODE = '22023';
  END IF;

  IF p_deal_id IS NULL THEN
    INSERT INTO public.agency_deals (agency_id, business_id, company_name, contact_name, contact_email, contact_phone, stage,
      value_cents, expected_close, notes, won_at, lost_at, created_by)
    VALUES (p_agency_id, v_business, btrim(coalesce(p_deal->>'company_name', '')), nullif(btrim(coalesce(p_deal->>'contact_name', '')), ''),
      nullif(lower(btrim(coalesce(p_deal->>'contact_email', ''))), ''), nullif(btrim(coalesce(p_deal->>'contact_phone', '')), ''),
      v_stage, v_value, v_close, nullif(btrim(coalesce(p_deal->>'notes', '')), ''),
      CASE WHEN v_stage = 'won' THEN now() END, CASE WHEN v_stage = 'lost' THEN now() END, auth.uid())
    RETURNING id INTO v_id;
    RETURN v_id;
  END IF;

  UPDATE public.agency_deals d SET
    business_id = v_business,
    company_name = btrim(coalesce(p_deal->>'company_name', '')),
    contact_name = nullif(btrim(coalesce(p_deal->>'contact_name', '')), ''),
    contact_email = nullif(lower(btrim(coalesce(p_deal->>'contact_email', ''))), ''),
    contact_phone = nullif(btrim(coalesce(p_deal->>'contact_phone', '')), ''),
    stage = v_stage,
    value_cents = v_value,
    expected_close = v_close,
    notes = nullif(btrim(coalesce(p_deal->>'notes', '')), ''),
    won_at = CASE WHEN v_stage = 'won' THEN coalesce(d.won_at, now()) END,
    lost_at = CASE WHEN v_stage = 'lost' THEN coalesce(d.lost_at, now()) END,
    updated_at = now()
  WHERE d.id = p_deal_id AND d.agency_id = p_agency_id
  RETURNING d.id INTO v_id;
  IF v_id IS NULL THEN
    RAISE EXCEPTION 'Deal not found.' USING ERRCODE = '22023';
  END IF;
  RETURN v_id;
END;
$$;

/** Delete a deal (and its quotes) while nothing about it is accepted. */
CREATE OR REPLACE FUNCTION public.agency_delete_deal(p_agency_id uuid, p_deal_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.can_sell(p_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (SELECT 1 FROM public.agency_quotes q WHERE q.deal_id = p_deal_id AND q.status = 'accepted') THEN
    RAISE EXCEPTION 'This deal has an accepted quote and is kept.' USING ERRCODE = '22023';
  END IF;
  DELETE FROM public.agency_deals WHERE id = p_deal_id AND agency_id = p_agency_id;
END;
$$;

/**
 * Create or update a draft quote. Without a deal, a new deal is opened for the recipient.
 * Tax follows the agency's invoice details (19 % until they exist). Returns the quote.
 */
CREATE OR REPLACE FUNCTION public.agency_save_quote(p_agency_id uuid, p_quote_id uuid, p_quote jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_items jsonb := private.clean_quote_items(p_quote->'items');
  v_recipient jsonb := private.clean_quote_recipient(p_quote->'recipient');
  v_language text := coalesce(p_quote->>'language', 'de');
  v_intro text := nullif(btrim(coalesce(p_quote->>'intro', '')), '');
  v_valid date := nullif(p_quote->>'valid_until', '')::date;
  v_deal uuid := nullif(p_quote->>'deal_id', '')::uuid;
  v_business uuid := nullif(p_quote->>'business_id', '')::uuid;
  v_vat integer;
  v_small boolean;
  v_one_time bigint;
  v_monthly bigint;
  v_row public.agency_quotes;
BEGIN
  IF NOT private.can_sell(p_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF v_language NOT IN ('de', 'en', 'th') THEN
    RAISE EXCEPTION 'Unknown language.' USING ERRCODE = '22023';
  END IF;
  IF v_valid IS NULL OR v_valid < private.berlin_today() OR v_valid > private.berlin_today() + 365 THEN
    RAISE EXCEPTION 'Valid until must be between today and one year from now.' USING ERRCODE = '22023';
  END IF;
  IF v_intro IS NOT NULL AND length(v_intro) > 2000 THEN
    RAISE EXCEPTION 'The introduction is too long.' USING ERRCODE = '22023';
  END IF;
  IF v_business IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.businesses b WHERE b.id = v_business AND b.agency_id = p_agency_id) THEN
    RAISE EXCEPTION 'Unknown customer.' USING ERRCODE = '22023';
  END IF;
  IF v_deal IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public.agency_deals d WHERE d.id = v_deal AND d.agency_id = p_agency_id) THEN
    RAISE EXCEPTION 'Deal not found.' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(s.vat_rate_bps, 1900), coalesce(s.is_small_business, false) INTO v_vat, v_small
  FROM (SELECT 1) one LEFT JOIN public.agency_invoice_settings s ON s.agency_id = p_agency_id;
  SELECT coalesce(sum((i->>'quantity')::bigint * (i->>'unit_cents')::bigint) FILTER (WHERE i->>'kind' = 'one_time'), 0),
         coalesce(sum((i->>'quantity')::bigint * (i->>'unit_cents')::bigint) FILTER (WHERE i->>'kind' = 'monthly'), 0)
    INTO v_one_time, v_monthly
  FROM jsonb_array_elements(v_items) i;

  IF v_deal IS NULL THEN
    INSERT INTO public.agency_deals (agency_id, business_id, company_name, contact_name, contact_email, stage, value_cents, created_by)
    VALUES (p_agency_id, v_business, v_recipient->>'company_name', v_recipient->>'contact_name', v_recipient->>'email',
      'proposal', private.quote_year_value(v_one_time, v_monthly), auth.uid())
    RETURNING id INTO v_deal;
  ELSE
    UPDATE public.agency_deals SET value_cents = private.quote_year_value(v_one_time, v_monthly),
      business_id = coalesce(v_business, business_id), updated_at = now()
    WHERE id = v_deal AND stage NOT IN ('won', 'lost');
  END IF;

  IF p_quote_id IS NULL THEN
    INSERT INTO public.agency_quotes (agency_id, deal_id, quote_number, language, recipient, intro, items, vat_bps,
      is_small_business, one_time_net_cents, monthly_net_cents, valid_until, created_by)
    VALUES (p_agency_id, v_deal, private.next_quote_number(p_agency_id), v_language, v_recipient, v_intro, v_items,
      CASE WHEN v_small THEN 0 ELSE v_vat END, v_small, v_one_time, v_monthly, v_valid, auth.uid())
    RETURNING * INTO v_row;
  ELSE
    UPDATE public.agency_quotes q SET language = v_language, recipient = v_recipient, intro = v_intro, items = v_items,
      vat_bps = CASE WHEN v_small THEN 0 ELSE v_vat END, is_small_business = v_small,
      one_time_net_cents = v_one_time, monthly_net_cents = v_monthly, valid_until = v_valid, updated_at = now()
    WHERE q.id = p_quote_id AND q.agency_id = p_agency_id AND q.status = 'draft'
    RETURNING * INTO v_row;
    IF v_row.id IS NULL THEN
      RAISE EXCEPTION 'Only a draft quote can be changed.' USING ERRCODE = '22023';
    END IF;
  END IF;
  RETURN private.quote_json(v_row);
END;
$$;

/** Delete a draft quote. */
CREATE OR REPLACE FUNCTION public.agency_delete_quote(p_quote_id uuid)
RETURNS void
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_agency uuid;
BEGIN
  SELECT agency_id INTO v_agency FROM public.agency_quotes WHERE id = p_quote_id AND status = 'draft';
  IF v_agency IS NULL OR NOT private.can_sell(v_agency) THEN
    RAISE EXCEPTION 'Only a draft quote can be deleted.' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.agency_quotes WHERE id = p_quote_id;
END;
$$;

/** The agency records "declined" (e.g. after a phone call). */
CREATE OR REPLACE FUNCTION public.agency_decline_quote(p_quote_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.agency_quotes;
BEGIN
  SELECT * INTO v_row FROM public.agency_quotes WHERE id = p_quote_id;
  IF v_row.id IS NULL OR NOT private.can_sell(v_row.agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN private.decide_quote(v_row.id, 'declined', NULL);
END;
$$;

-- 7. Service-side (edge function agency-quote) ---------------------------------------------------
/** Marks a quote accepted or declined and moves its deal (won / lost). Returns the quote. */
CREATE OR REPLACE FUNCTION private.decide_quote(p_quote_id uuid, p_status text, p_name text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.agency_quotes;
BEGIN
  IF p_status NOT IN ('accepted', 'declined') THEN
    RAISE EXCEPTION 'Unknown decision.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_row FROM public.agency_quotes WHERE id = p_quote_id FOR UPDATE;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'quote_not_found' USING ERRCODE = '22023';
  END IF;
  IF v_row.status = p_status THEN
    RETURN private.quote_json(v_row);
  END IF;
  IF v_row.status <> 'sent' THEN
    RAISE EXCEPTION 'quote_not_open' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'accepted' AND v_row.valid_until < private.berlin_today() THEN
    RAISE EXCEPTION 'quote_expired' USING ERRCODE = '22023';
  END IF;

  UPDATE public.agency_quotes SET status = p_status,
    accepted_at = CASE WHEN p_status = 'accepted' THEN now() END,
    accepted_by_name = CASE WHEN p_status = 'accepted' THEN left(nullif(btrim(coalesce(p_name, '')), ''), 120) END,
    declined_at = CASE WHEN p_status = 'declined' THEN now() END,
    updated_at = now()
  WHERE id = p_quote_id RETURNING * INTO v_row;

  UPDATE public.agency_deals SET
    stage = CASE WHEN p_status = 'accepted' THEN 'won' ELSE 'lost' END,
    won_at = CASE WHEN p_status = 'accepted' THEN now() END,
    lost_at = CASE WHEN p_status = 'declined' THEN now() END,
    value_cents = CASE WHEN p_status = 'accepted' THEN private.quote_year_value(v_row.one_time_net_cents, v_row.monthly_net_cents) ELSE value_cents END,
    updated_at = now()
  WHERE id = v_row.deal_id
    -- a declined version doesn't lose a deal that has another open or accepted quote
    AND (p_status = 'accepted' OR NOT EXISTS (
      SELECT 1 FROM public.agency_quotes o WHERE o.deal_id = v_row.deal_id AND o.id <> v_row.id AND o.status IN ('sent', 'accepted')));
  RETURN private.quote_json(v_row);
END;
$$;
REVOKE ALL ON FUNCTION private.decide_quote(uuid, text, text) FROM PUBLIC;

/** Everything agency-quote needs for one quote; checks the caller (member id) or the public token. */
CREATE OR REPLACE FUNCTION public.agency_quote_job(p_quote_id uuid, p_token uuid, p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.agency_quotes;
  v_agency public.agencies;
BEGIN
  IF p_token IS NOT NULL THEN
    SELECT * INTO v_row FROM public.agency_quotes WHERE public_token = p_token AND status <> 'draft';
  ELSE
    SELECT * INTO v_row FROM public.agency_quotes WHERE id = p_quote_id;
  END IF;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'quote_not_found' USING ERRCODE = '22023';
  END IF;
  IF p_token IS NULL AND NOT EXISTS (
    SELECT 1 FROM public.agency_members m WHERE m.agency_id = v_row.agency_id AND m.auth_user_id = p_user_id
      AND m.is_active AND m.role IN ('owner', 'staff', 'sales')
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO v_agency FROM public.agencies WHERE id = v_row.agency_id;
  RETURN jsonb_build_object(
    'quote', private.quote_json(v_row) || jsonb_build_object('public_token', v_row.public_token),
    'seller', coalesce(v_row.seller, private.agency_seller_snapshot(v_row.agency_id)),
    'agency', jsonb_build_object('id', v_agency.id, 'name', v_agency.name, 'sender_name', v_agency.sender_name,
      'logo_url', v_agency.logo_url, 'primary_color', v_agency.primary_color, 'support_email', v_agency.support_email,
      'app_domain', CASE WHEN v_agency.app_domain_verified_at IS NOT NULL THEN v_agency.app_domain END,
      'stripe_account', v_agency.stripe_connect_account_id, 'stripe_ready', v_agency.stripe_connect_charges_enabled,
      'payment_term_days', coalesce((SELECT s.payment_term_days FROM public.agency_invoice_settings s WHERE s.agency_id = v_agency.id), 14))
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.agency_record_quote_sent(p_quote_id uuid, p_to text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.agency_quotes;
BEGIN
  UPDATE public.agency_quotes SET
    seller = coalesce(seller, private.agency_seller_snapshot(agency_id)),
    status = CASE WHEN status = 'draft' THEN 'sent' ELSE status END,
    sent_at = now(), sent_to = p_to, updated_at = now()
  WHERE id = p_quote_id AND status IN ('draft', 'sent')
  RETURNING * INTO v_row;
  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'quote_not_open' USING ERRCODE = '22023';
  END IF;
  UPDATE public.agency_deals SET stage = 'proposal', updated_at = now()
  WHERE id = v_row.deal_id AND stage IN ('lead', 'talking');
  RETURN private.quote_json(v_row);
END;
$$;

/** Freeze the seller block before the PDF is drawn for sending. */
CREATE OR REPLACE FUNCTION public.agency_freeze_quote_seller(p_quote_id uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.agency_quotes SET seller = private.agency_seller_snapshot(agency_id)
  WHERE id = p_quote_id AND status = 'draft';
$$;

CREATE OR REPLACE FUNCTION public.agency_decide_quote(p_quote_id uuid, p_status text, p_name text)
RETURNS jsonb
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT private.decide_quote(p_quote_id, p_status, p_name);
$$;

CREATE OR REPLACE FUNCTION public.agency_record_quote_stripe(p_quote_id uuid, p_stripe jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.agency_quotes;
BEGIN
  UPDATE public.agency_quotes SET
    stripe_customer_id = coalesce(p_stripe->>'customer_id', stripe_customer_id),
    stripe_subscription_id = coalesce(p_stripe->>'subscription_id', stripe_subscription_id),
    stripe_invoice_id = coalesce(p_stripe->>'invoice_id', stripe_invoice_id),
    stripe_invoice_url = coalesce(p_stripe->>'invoice_url', stripe_invoice_url),
    stripe_error = left(p_stripe->>'error', 500),
    updated_at = now()
  WHERE id = p_quote_id
  RETURNING * INTO v_row;
  RETURN private.quote_json(v_row);
END;
$$;

CREATE OR REPLACE FUNCTION public.agency_record_quote_viewed(p_token uuid)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.agency_quotes SET viewed_at = now() WHERE public_token = p_token AND viewed_at IS NULL AND status <> 'draft';
$$;

CREATE OR REPLACE FUNCTION public.agency_set_stripe_connect(p_agency_id uuid, p_state jsonb)
RETURNS void
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.agencies SET
    stripe_connect_account_id = coalesce(p_state->>'account_id', stripe_connect_account_id),
    stripe_connect_charges_enabled = coalesce((p_state->>'charges_enabled')::boolean, stripe_connect_charges_enabled),
    stripe_connect_details_submitted = coalesce((p_state->>'details_submitted')::boolean, stripe_connect_details_submitted),
    stripe_connect_updated_at = now()
  WHERE id = p_agency_id;
$$;

-- 8. Grants ----------------------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.agency_sales_overview(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.agency_save_deal(uuid, uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.agency_delete_deal(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.agency_save_quote(uuid, uuid, jsonb) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.agency_delete_quote(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.agency_decline_quote(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_sales_overview(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_save_deal(uuid, uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_delete_deal(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_save_quote(uuid, uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_delete_quote(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.agency_decline_quote(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.agency_quote_job(uuid, uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.agency_record_quote_sent(uuid, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.agency_freeze_quote_seller(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.agency_decide_quote(uuid, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.agency_record_quote_stripe(uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.agency_record_quote_viewed(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.agency_set_stripe_connect(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_quote_job(uuid, uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.agency_record_quote_sent(uuid, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.agency_freeze_quote_seller(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.agency_decide_quote(uuid, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.agency_record_quote_stripe(uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.agency_record_quote_viewed(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.agency_set_stripe_connect(uuid, jsonb) TO service_role;

NOTIFY pgrst, 'reload schema';

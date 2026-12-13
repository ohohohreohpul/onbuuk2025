/*
  Agency back office, phase 2: automatic billing with E-Rechnungen (2026-12-13).

  An agency (e.g. Rerd Solutions GbR) invoices its studio customers every month
  without a developer: it enters its invoice details once, and every customer
  with a monthly fee gets an invoice on its billing day. The portal shows, sends
  (from the agency's own mailbox) and tracks them; PDF + ZUGFeRD XML are drawn
  in the browser from the snapshot stored here.

  1. agency_invoice_settings: the seller (legal name, address, tax ids, bank,
     Kleinunternehmer, VAT rate, payment term, number prefix). A row only exists
     when it is complete, so "row exists" = "ready to bill". Owner only.
  2. agency_invoice_counters: gapless running number per agency and year
     (RE-2026-0001, ...). The counter moves in the same transaction as the
     invoice insert, so a failed insert never burns a number.
  3. agency_invoices: immutable snapshot (lines, totals, seller, buyer). Only
     the status fields change (draft -> sent -> paid, or cancelled; cancelled is
     final and keeps its number). No deletes. RLS on, no table grants.
  4. Billing rule (private.create_due_invoices): an active customer with a
     monthly fee > 0 is due once this month's billing day has come, the period
     (billing day .. day before next month's billing day) started on/after the
     customer record was created, and no invoice exists for that period yet.
     The setup fee goes on the customer's first (not cancelled) invoice.
     Runs daily via pg_cron and from the portal's "bill now" button.
  5. RPCs for the portal (SECURITY DEFINER, search_path '', private.is_agency_member)
     (issuing, status, sending and the daily run: 20261213160100_agency_billing_invoices.sql)
     and two service-role-only RPCs for the send-agency-invoice edge function.
*/

-- 1. Tables -------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.agency_invoice_settings (
  agency_id uuid PRIMARY KEY REFERENCES public.agencies(id) ON DELETE CASCADE,
  legal_name text NOT NULL CHECK (length(btrim(legal_name)) BETWEEN 2 AND 120),
  street text NOT NULL CHECK (length(btrim(street)) BETWEEN 2 AND 120),
  zip text NOT NULL CHECK (zip ~ '^[0-9]{5}$'),
  city text NOT NULL CHECK (length(btrim(city)) BETWEEN 2 AND 80),
  tax_number text CHECK (tax_number IS NULL OR tax_number ~ '^[0-9][0-9 /]{6,18}[0-9]$'),
  vat_id text CHECK (vat_id IS NULL OR vat_id ~ '^[A-Z]{2}[0-9A-Z]{2,13}$'),
  email text CHECK (email IS NULL OR (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' AND length(email) <= 254)),
  phone text CHECK (phone IS NULL OR phone ~ '^[0-9+()/ .-]{5,30}$'),
  iban text NOT NULL CHECK (iban ~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$'),
  bic text CHECK (bic IS NULL OR bic ~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$'),
  bank_name text CHECK (bank_name IS NULL OR length(bank_name) <= 80),
  is_small_business boolean NOT NULL DEFAULT false,
  vat_rate_bps integer NOT NULL DEFAULT 1900 CHECK (vat_rate_bps BETWEEN 0 AND 2500),
  payment_term_days integer NOT NULL DEFAULT 14 CHECK (payment_term_days BETWEEN 0 AND 90),
  number_prefix text NOT NULL DEFAULT 'RE' CHECK (number_prefix ~ '^[A-Z0-9]{1,10}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  -- §14 UStG: the seller's Steuernummer or USt-IdNr must be on every invoice.
  CHECK (tax_number IS NOT NULL OR vat_id IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS public.agency_invoice_counters (
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE CASCADE,
  year integer NOT NULL CHECK (year BETWEEN 2000 AND 2999),
  last_number integer NOT NULL DEFAULT 0 CHECK (last_number >= 0),
  PRIMARY KEY (agency_id, year)
);

CREATE TABLE IF NOT EXISTS public.agency_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  -- Issued invoices are kept (GoBD): an agency with invoices can't be deleted,
  -- a deleted shop keeps its invoices (the buyer snapshot has all data).
  agency_id uuid NOT NULL REFERENCES public.agencies(id) ON DELETE RESTRICT,
  business_id uuid REFERENCES public.businesses(id) ON DELETE SET NULL,
  invoice_number text NOT NULL CHECK (length(invoice_number) BETWEEN 3 AND 40),
  issued_at timestamptz NOT NULL DEFAULT now(),
  issue_date date NOT NULL,
  period_start date NOT NULL,
  period_end date NOT NULL CHECK (period_end >= period_start),
  due_date date NOT NULL CHECK (due_date >= issue_date),
  items jsonb NOT NULL CHECK (jsonb_typeof(items) = 'array' AND jsonb_array_length(items) > 0),
  includes_setup boolean NOT NULL DEFAULT false,
  vat_bps integer NOT NULL CHECK (vat_bps BETWEEN 0 AND 2500),
  is_small_business boolean NOT NULL,
  net_cents bigint NOT NULL CHECK (net_cents >= 0),
  vat_cents bigint NOT NULL CHECK (vat_cents >= 0),
  gross_cents bigint NOT NULL CHECK (gross_cents = net_cents + vat_cents),
  currency text NOT NULL DEFAULT 'EUR' CHECK (currency ~ '^[A-Z]{3}$'),
  seller jsonb NOT NULL CHECK (jsonb_typeof(seller) = 'object'),
  buyer jsonb NOT NULL CHECK (jsonb_typeof(buyer) = 'object'),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'paid', 'cancelled')),
  sent_at timestamptz,
  sent_to text,
  paid_at timestamptz,
  cancelled_at timestamptz,
  replaces_invoice_id uuid REFERENCES public.agency_invoices(id) ON DELETE RESTRICT,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (agency_id, invoice_number)
);
CREATE INDEX IF NOT EXISTS agency_invoices_agency_idx ON public.agency_invoices (agency_id, issued_at DESC);
-- One live invoice per customer and period; a cancelled one may be replaced.
CREATE UNIQUE INDEX IF NOT EXISTS agency_invoices_period_idx
  ON public.agency_invoices (business_id, period_start) WHERE status <> 'cancelled';

ALTER TABLE public.agency_invoice_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_invoice_counters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.agency_invoices ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agency_invoice_settings FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.agency_invoice_counters FROM PUBLIC, anon, authenticated;
REVOKE ALL ON public.agency_invoices FROM PUBLIC, anon, authenticated;

-- 2. Immutability ---------------------------------------------------------------------
/** Only status, its timestamps and (on shop deletion) business_id -> NULL may change; no deletes. */
CREATE OR REPLACE FUNCTION private.agency_invoices_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
DECLARE
  v_mutable text[] := ARRAY['status', 'sent_at', 'sent_to', 'paid_at', 'cancelled_at', 'business_id'];
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Invoices cannot be deleted. Cancel the invoice instead; its number stays.' USING ERRCODE = '42501';
  END IF;
  IF (to_jsonb(NEW) - v_mutable) IS DISTINCT FROM (to_jsonb(OLD) - v_mutable)
     OR (NEW.business_id IS DISTINCT FROM OLD.business_id AND NEW.business_id IS NOT NULL) THEN
    RAISE EXCEPTION 'An issued invoice cannot be changed. Cancel it and issue a new one.' USING ERRCODE = '42501';
  END IF;
  IF OLD.status = 'cancelled' AND NEW.status <> 'cancelled' THEN
    RAISE EXCEPTION 'A cancelled invoice stays cancelled.' USING ERRCODE = '22023';
  END IF;
  IF NEW.status = 'draft' AND OLD.status <> 'draft' THEN
    RAISE EXCEPTION 'An invoice cannot go back to draft.' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION private.agency_invoices_guard() FROM PUBLIC;

DROP TRIGGER IF EXISTS agency_invoices_guard ON public.agency_invoices;
CREATE TRIGGER agency_invoices_guard
  BEFORE UPDATE OR DELETE ON public.agency_invoices
  FOR EACH ROW EXECUTE FUNCTION private.agency_invoices_guard();

-- 3. Helpers ----------------------------------------------------------------------------
/** ISO 13616 check (mod 97); DE IBANs must have 22 characters. Same rule as isValidIban in the app. */
CREATE OR REPLACE FUNCTION private.is_valid_iban(p_iban text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_rearranged text;
  v_char text;
  v_digits text;
  v_rest integer := 0;
  i integer;
  j integer;
BEGIN
  IF p_iban IS NULL OR p_iban !~ '^[A-Z]{2}[0-9]{2}[A-Z0-9]{11,30}$' THEN
    RETURN false;
  END IF;
  IF left(p_iban, 2) = 'DE' AND length(p_iban) <> 22 THEN
    RETURN false;
  END IF;
  v_rearranged := substr(p_iban, 5) || left(p_iban, 4);
  FOR i IN 1..length(v_rearranged) LOOP
    v_char := substr(v_rearranged, i, 1);
    v_digits := CASE WHEN v_char ~ '[A-Z]' THEN (ascii(v_char) - 55)::text ELSE v_char END;
    FOR j IN 1..length(v_digits) LOOP
      v_rest := (v_rest * 10 + substr(v_digits, j, 1)::integer) % 97;
    END LOOP;
  END LOOP;
  RETURN v_rest = 1;
END;
$$;

/** Today's date in Germany (invoice dates and billing days follow German time). */
CREATE OR REPLACE FUNCTION private.berlin_today()
RETURNS date
LANGUAGE sql
STABLE
SET search_path = ''
AS $$
  SELECT (now() AT TIME ZONE 'Europe/Berlin')::date;
$$;

/** Next invoice number of an agency in a year (atomic; rolled back with a failed insert, so gapless). */
CREATE OR REPLACE FUNCTION private.next_invoice_number(p_agency_id uuid, p_year integer)
RETURNS integer
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
  INSERT INTO public.agency_invoice_counters AS c (agency_id, year, last_number)
  VALUES (p_agency_id, p_year, 1)
  ON CONFLICT (agency_id, year) DO UPDATE SET last_number = c.last_number + 1
  RETURNING c.last_number;
$$;

/** RE-2026-0001; numbers above 9999 keep all digits (same rule as formatInvoiceNumber in the app). */
CREATE OR REPLACE FUNCTION private.format_invoice_number(p_prefix text, p_year integer, p_number integer)
RETURNS text
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT p_prefix || '-' || p_year || '-' || CASE WHEN p_number >= 10000 THEN p_number::text ELSE lpad(p_number::text, 4, '0') END;
$$;

/** First day of the billing period that starts in the month of p_day (billing day 1-28 always exists). */
CREATE OR REPLACE FUNCTION private.billing_period_start(p_day date, p_billing_day integer)
RETURNS date
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT make_date(extract(year FROM p_day)::integer, extract(month FROM p_day)::integer, p_billing_day);
$$;

REVOKE ALL ON FUNCTION private.is_valid_iban(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.berlin_today() FROM PUBLIC;
REVOKE ALL ON FUNCTION private.next_invoice_number(uuid, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.format_invoice_number(text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION private.billing_period_start(date, integer) FROM PUBLIC;

-- 4. Invoice details (seller) --------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.agency_get_invoice_settings(p_agency_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_agency_member(p_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN (SELECT to_jsonb(s) - 'agency_id' FROM public.agency_invoice_settings s WHERE s.agency_id = p_agency_id);
END;
$$;
REVOKE ALL ON FUNCTION public.agency_get_invoice_settings(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_get_invoice_settings(uuid) TO authenticated;

/** Saves the seller details (owner only). Everything is checked here; the form mirrors these rules. */
CREATE OR REPLACE FUNCTION public.agency_save_invoice_settings(p_agency_id uuid, p_settings jsonb)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_name text;
  v_street text;
  v_zip text;
  v_city text;
  v_tax text;
  v_vat text;
  v_email text;
  v_phone text;
  v_iban text;
  v_bic text;
  v_small text := lower(coalesce(p_settings ->> 'is_small_business', 'false'));
  v_rate text := coalesce(p_settings ->> 'vat_rate_bps', '1900');
  v_term text := coalesce(p_settings ->> 'payment_term_days', '14');
  v_prefix text := upper(btrim(coalesce(p_settings ->> 'number_prefix', 'RE')));
  v_saved public.agency_invoice_settings;
BEGIN
  IF NOT private.is_agency_member(p_agency_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Only the agency owner can change the invoice details.' USING ERRCODE = '42501';
  END IF;
  IF p_settings IS NULL OR jsonb_typeof(p_settings) <> 'object' THEN
    RAISE EXCEPTION 'Invoice details are missing.' USING ERRCODE = '22023';
  END IF;

  v_name := private.profile_text(p_settings, 'legal_name', 120, 'Legal name');
  v_street := private.profile_text(p_settings, 'street', 120, 'Street');
  v_zip := private.profile_text(p_settings, 'zip', 5, 'Postcode');
  v_city := private.profile_text(p_settings, 'city', 80, 'City');
  IF v_name IS NULL OR length(v_name) < 2 OR v_street IS NULL OR v_city IS NULL THEN
    RAISE EXCEPTION 'Legal name, street and city are required.' USING ERRCODE = '22023';
  END IF;
  IF v_zip IS NULL OR v_zip !~ '^[0-9]{5}$' THEN
    RAISE EXCEPTION 'Postcode must have 5 digits.' USING ERRCODE = '22023';
  END IF;

  v_tax := private.profile_text(p_settings, 'tax_number', 30, 'Tax number');
  IF v_tax IS NOT NULL AND v_tax !~ '^[0-9][0-9 /]{6,18}[0-9]$' THEN
    RAISE EXCEPTION 'Tax number is not valid (e.g. 12/345/67890).' USING ERRCODE = '22023';
  END IF;
  v_vat := nullif(upper(regexp_replace(coalesce(p_settings ->> 'vat_id', ''), '[\s.-]', '', 'g')), '');
  IF v_vat IS NOT NULL AND v_vat !~ '^[A-Z]{2}[0-9A-Z]{2,13}$' THEN
    RAISE EXCEPTION 'VAT ID is not valid (e.g. DE123456789).' USING ERRCODE = '22023';
  END IF;
  IF v_tax IS NULL AND v_vat IS NULL THEN
    RAISE EXCEPTION 'Enter your tax number or your VAT ID.' USING ERRCODE = '22023';
  END IF;

  v_email := lower(private.profile_text(p_settings, 'email', 254, 'Email'));
  IF v_email IS NOT NULL AND v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Email address is not valid.' USING ERRCODE = '22023';
  END IF;
  v_phone := private.profile_text(p_settings, 'phone', 30, 'Phone');
  IF v_phone IS NOT NULL AND v_phone !~ '^[0-9+()/ .-]{5,30}$' THEN
    RAISE EXCEPTION 'Phone number is not valid.' USING ERRCODE = '22023';
  END IF;

  v_iban := upper(regexp_replace(coalesce(p_settings ->> 'iban', ''), '\s', '', 'g'));
  IF NOT private.is_valid_iban(v_iban) THEN
    RAISE EXCEPTION 'IBAN is not valid.' USING ERRCODE = '22023';
  END IF;
  v_bic := nullif(upper(regexp_replace(coalesce(p_settings ->> 'bic', ''), '\s', '', 'g')), '');
  IF v_bic IS NOT NULL AND v_bic !~ '^[A-Z]{6}[A-Z0-9]{2}([A-Z0-9]{3})?$' THEN
    RAISE EXCEPTION 'BIC is not valid (8 or 11 characters).' USING ERRCODE = '22023';
  END IF;

  IF v_small NOT IN ('true', 'false') THEN
    RAISE EXCEPTION 'Kleinunternehmer must be yes or no.' USING ERRCODE = '22023';
  END IF;
  IF v_rate !~ '^[0-9]{1,4}$' OR v_rate::integer > 2500 THEN
    RAISE EXCEPTION 'VAT rate must be between 0 and 25 %%.' USING ERRCODE = '22023';
  END IF;
  IF v_term !~ '^[0-9]{1,2}$' OR v_term::integer > 90 THEN
    RAISE EXCEPTION 'Payment term must be between 0 and 90 days.' USING ERRCODE = '22023';
  END IF;
  IF v_prefix !~ '^[A-Z0-9]{1,10}$' THEN
    RAISE EXCEPTION 'Number prefix: 1 to 10 letters or digits, e.g. RE.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.agency_invoice_settings AS s (
    agency_id, legal_name, street, zip, city, tax_number, vat_id, email, phone, iban, bic, bank_name,
    is_small_business, vat_rate_bps, payment_term_days, number_prefix
  ) VALUES (
    p_agency_id, v_name, v_street, v_zip, v_city, v_tax, v_vat, v_email, v_phone, v_iban, v_bic,
    private.profile_text(p_settings, 'bank_name', 80, 'Bank'),
    v_small = 'true', v_rate::integer, v_term::integer, v_prefix
  )
  ON CONFLICT (agency_id) DO UPDATE SET
    legal_name = EXCLUDED.legal_name, street = EXCLUDED.street, zip = EXCLUDED.zip, city = EXCLUDED.city,
    tax_number = EXCLUDED.tax_number, vat_id = EXCLUDED.vat_id, email = EXCLUDED.email, phone = EXCLUDED.phone,
    iban = EXCLUDED.iban, bic = EXCLUDED.bic, bank_name = EXCLUDED.bank_name,
    is_small_business = EXCLUDED.is_small_business, vat_rate_bps = EXCLUDED.vat_rate_bps,
    payment_term_days = EXCLUDED.payment_term_days, number_prefix = EXCLUDED.number_prefix,
    updated_at = now()
  RETURNING * INTO v_saved;

  RETURN to_jsonb(v_saved) - 'agency_id';
END;
$$;
REVOKE ALL ON FUNCTION public.agency_save_invoice_settings(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_save_invoice_settings(uuid, jsonb) TO authenticated;

NOTIFY pgrst, 'reload schema';

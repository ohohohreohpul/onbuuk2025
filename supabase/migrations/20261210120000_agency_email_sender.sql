/*
  Agency email sender (white label, 2026-12-10).

  With white label everything comes from the agency's brand, email included.
  An agency stores one sender (its own mailbox via SMTP, or Resend), and it is used for:
    - login emails (magic link, password reset) on the agency's own address
      (edge function send-login-email),
    - booking emails of its client shops that have no sender of their own
      (edge functions send-customer-email / process-notifications).

  Secrets are write-only: the browser saves them through agency_save_email_sender
  and only ever reads back "a password is stored". Sending functions use the
  service role.

  login_email_throttle: send-login-email sends at most one login email per
  address per minute (Supabase Auth's own limit does not apply to it).
*/

CREATE TABLE IF NOT EXISTS public.agency_email_settings (
  agency_id uuid PRIMARY KEY REFERENCES public.agencies(id) ON DELETE CASCADE,
  provider text NOT NULL DEFAULT 'smtp' CHECK (provider IN ('smtp', 'resend')),
  smtp_host text CHECK (smtp_host IS NULL OR smtp_host ~ '^[A-Za-z0-9.-]+$'),
  smtp_port integer NOT NULL DEFAULT 465 CHECK (smtp_port BETWEEN 1 AND 65535),
  smtp_username text,
  smtp_password text,
  api_key text,
  from_email text NOT NULL CHECK (from_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  has_secret boolean GENERATED ALWAYS AS (COALESCE(smtp_password, '') <> '' OR COALESCE(api_key, '') <> '') STORED,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.agency_email_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.agency_email_settings FROM anon, authenticated;

CREATE TABLE IF NOT EXISTS public.login_email_throttle (
  email text PRIMARY KEY,
  sent_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.login_email_throttle ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.login_email_throttle FROM anon, authenticated;

/** What the portal shows: the sender without its secret. Any active member may read it. */
CREATE OR REPLACE FUNCTION public.agency_get_email_sender(p_agency_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_agency_member(p_agency_id) THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN (
    SELECT jsonb_build_object(
      'provider', s.provider,
      'smtp_host', s.smtp_host,
      'smtp_port', s.smtp_port,
      'smtp_username', s.smtp_username,
      'from_email', s.from_email,
      'has_secret', s.has_secret
    )
    FROM public.agency_email_settings s
    WHERE s.agency_id = p_agency_id
  );
END;
$$;

/**
 * Saves the sender (owner only). A NULL or empty secret keeps the stored one,
 * so the owner can change the address without typing the password again.
 */
CREATE OR REPLACE FUNCTION public.agency_save_email_sender(
  p_agency_id uuid,
  p_provider text,
  p_from_email text,
  p_smtp_host text DEFAULT NULL,
  p_smtp_port integer DEFAULT 465,
  p_smtp_username text DEFAULT NULL,
  p_secret text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_secret text := NULLIF(btrim(coalesce(p_secret, '')), '');
BEGIN
  IF NOT private.is_agency_member(p_agency_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Only the agency owner can change the email sender.' USING ERRCODE = '42501';
  END IF;
  IF p_provider NOT IN ('smtp', 'resend') THEN
    RAISE EXCEPTION 'Unknown email provider.' USING ERRCODE = '22023';
  END IF;
  IF p_provider = 'smtp' AND (NULLIF(btrim(coalesce(p_smtp_host, '')), '') IS NULL OR NULLIF(btrim(coalesce(p_smtp_username, '')), '') IS NULL) THEN
    RAISE EXCEPTION 'SMTP needs a server and a user name.' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.agency_email_settings AS s (
    agency_id, provider, smtp_host, smtp_port, smtp_username, smtp_password, api_key, from_email
  ) VALUES (
    p_agency_id, p_provider,
    CASE WHEN p_provider = 'smtp' THEN lower(btrim(p_smtp_host)) END,
    coalesce(p_smtp_port, 465),
    CASE WHEN p_provider = 'smtp' THEN btrim(p_smtp_username) END,
    CASE WHEN p_provider = 'smtp' THEN v_secret END,
    CASE WHEN p_provider = 'resend' THEN v_secret END,
    lower(btrim(p_from_email))
  )
  ON CONFLICT (agency_id) DO UPDATE SET
    provider = EXCLUDED.provider,
    smtp_host = EXCLUDED.smtp_host,
    smtp_port = EXCLUDED.smtp_port,
    smtp_username = EXCLUDED.smtp_username,
    -- Keep the stored secret unless a new one was typed (and drop it when switching provider).
    smtp_password = CASE WHEN EXCLUDED.provider <> 'smtp' THEN NULL ELSE coalesce(EXCLUDED.smtp_password, CASE WHEN s.provider = 'smtp' THEN s.smtp_password END) END,
    api_key = CASE WHEN EXCLUDED.provider <> 'resend' THEN NULL ELSE coalesce(EXCLUDED.api_key, CASE WHEN s.provider = 'resend' THEN s.api_key END) END,
    from_email = EXCLUDED.from_email,
    updated_at = now();
END;
$$;

REVOKE ALL ON FUNCTION public.agency_get_email_sender(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_get_email_sender(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.agency_save_email_sender(uuid, text, text, text, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_save_email_sender(uuid, text, text, text, integer, text, text) TO authenticated;

/* The booking success page promises an email when the shop or its agency sends them. */
CREATE OR REPLACE FUNCTION public.shop_sends_booking_emails(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (SELECT 1 FROM public.email_settings es WHERE es.business_id = p_business_id)
      OR EXISTS (
        SELECT 1
        FROM public.businesses b
        JOIN public.agency_email_settings a ON a.agency_id = b.agency_id
        WHERE b.id = p_business_id AND a.has_secret
      );
$$;

REVOKE ALL ON FUNCTION public.shop_sends_booking_emails(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shop_sends_booking_emails(uuid) TO anon, authenticated;

/*
  May send-login-email mail a login link for this agency to this address right now?
  Only for the agency's own team or the admins of its client shops (so the agency's
  mailbox never mails strangers), at most once a minute per address.
  Service role only.
*/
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

NOTIFY pgrst, 'reload schema';

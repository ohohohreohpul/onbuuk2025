-- Account deletion requests (App Store rule 5.1.1(v), GDPR Art. 17).
-- A signed-in user asks for deletion from the app or the web; the team completes it within
-- 30 days. Booking and invoice records a shop must keep by law (German tax retention) are
-- kept for that period; the login and personal data are removed.
CREATE TABLE IF NOT EXISTS public.account_deletion_requests (
  user_id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL,
  reason text,
  requested_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

-- Only the functions below touch it; super admins read it with the service role.
ALTER TABLE public.account_deletion_requests ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.account_deletion_requests FROM anon, authenticated;

-- Asks once; asking again keeps the first date. Returns when it was asked.
CREATE OR REPLACE FUNCTION public.request_account_deletion(p_reason text DEFAULT NULL)
RETURNS timestamptz LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_email text;
  v_at timestamptz;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;
  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_user;
  INSERT INTO public.account_deletion_requests (user_id, email, reason)
  VALUES (v_user, coalesce(v_email, ''), left(nullif(trim(p_reason), ''), 1000))
  ON CONFLICT (user_id) DO NOTHING;
  SELECT r.requested_at INTO v_at FROM public.account_deletion_requests r WHERE r.user_id = v_user;
  RETURN v_at;
END;
$$;

-- When the signed-in user asked for deletion, or null.
CREATE OR REPLACE FUNCTION public.account_deletion_requested_at()
RETURNS timestamptz LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$ SELECT r.requested_at FROM public.account_deletion_requests r WHERE r.user_id = auth.uid(); $$;

REVOKE ALL ON FUNCTION public.request_account_deletion(text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.account_deletion_requested_at() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_account_deletion(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.account_deletion_requested_at() TO authenticated;

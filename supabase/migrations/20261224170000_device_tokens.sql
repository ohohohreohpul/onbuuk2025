-- iPhone push tokens for "new booking" notifications (docs/ios-app.md).
-- The app saves its token after login and removes it on logout. process-notifications
-- sends to the tokens of a shop's admins (matched by email, like the owner emails).
CREATE TABLE IF NOT EXISTS public.device_tokens (
  token text PRIMARY KEY CHECK (token ~ '^[0-9a-f]{32,200}$'),
  user_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  email text NOT NULL,
  app_id text NOT NULL CHECK (app_id ~ '^[A-Za-z0-9.\-]{3,155}$'),
  platform text NOT NULL DEFAULT 'ios' CHECK (platform = 'ios'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS device_tokens_email_idx ON public.device_tokens (lower(email));

ALTER TABLE public.device_tokens ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.device_tokens FROM anon, authenticated;

-- A token moves to whoever signed in last on that phone.
CREATE OR REPLACE FUNCTION public.register_device_token(p_token text, p_app_id text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
DECLARE
  v_user uuid := auth.uid();
  v_email text;
BEGIN
  IF v_user IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;
  SELECT u.email INTO v_email FROM auth.users u WHERE u.id = v_user;
  INSERT INTO public.device_tokens (token, user_id, email, app_id)
  VALUES (lower(p_token), v_user, coalesce(v_email, ''), p_app_id)
  ON CONFLICT (token) DO UPDATE
    SET user_id = excluded.user_id, email = excluded.email, app_id = excluded.app_id, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.unregister_device_token(p_token text)
RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path TO ''
AS $$ DELETE FROM public.device_tokens WHERE token = lower(p_token) AND user_id = auth.uid(); $$;

REVOKE ALL ON FUNCTION public.register_device_token(text, text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unregister_device_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.register_device_token(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.unregister_device_token(text) TO authenticated;

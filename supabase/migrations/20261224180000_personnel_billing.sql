-- Personal (staff app) is paid: 10 € net/month including 3 active people, +5 € net per extra person.
-- Shops run by an agency or on a custom plan are covered by their agency / contract (no Stripe here).
-- Everyone else needs the Personal subscription (Stripe, kind = zenno_personnel) before adding people.

ALTER TABLE public.businesses
  ADD COLUMN IF NOT EXISTS personnel_subscription_id text,
  ADD COLUMN IF NOT EXISTS personnel_status text;

/** Who pays for Personal: 'agency', 'custom', 'subscription', or NULL (not unlocked). */
CREATE OR REPLACE FUNCTION private.personnel_covered_by(p_business_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT CASE
    WHEN b.agency_id IS NOT NULL THEN 'agency'
    WHEN b.plan_type = 'custom' THEN 'custom'
    WHEN b.personnel_status IN ('active', 'trialing', 'past_due') THEN 'subscription'
  END
  FROM public.businesses b WHERE b.id = p_business_id;
$$;

/** Adding or bringing back a person needs Personal to be unlocked. */
CREATE OR REPLACE FUNCTION private.team_employee_needs_plan()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.archived_at IS NULL
     AND (TG_OP = 'INSERT' OR OLD.archived_at IS NOT NULL)
     AND private.personnel_covered_by(NEW.business_id) IS NULL THEN
    RAISE EXCEPTION 'Personnel plan needed' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS team_employees_needs_plan ON public.team_employees;
CREATE TRIGGER team_employees_needs_plan
  BEFORE INSERT OR UPDATE OF archived_at ON public.team_employees
  FOR EACH ROW EXECUTE FUNCTION private.team_employee_needs_plan();

/** What the Personal app shows about its price: who pays, how many active people, the prices. */
CREATE OR REPLACE FUNCTION public.team_billing()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_manager_business_id();
BEGIN
  RETURN jsonb_build_object(
    'covered_by', private.personnel_covered_by(v_business_id),
    'status', (SELECT b.personnel_status FROM public.businesses b WHERE b.id = v_business_id),
    'active_count', (SELECT count(*) FROM public.team_employees e WHERE e.business_id = v_business_id AND e.archived_at IS NULL),
    'included', 3,
    'base_cents', 1000,
    'extra_cents', 500
  );
END;
$$;

REVOKE ALL ON FUNCTION public.team_billing() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_billing() TO authenticated;

NOTIFY pgrst, 'reload schema';

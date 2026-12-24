-- Personal v3: PIN clock on a shop tablet, delete for entries made by mistake,
-- make a person bookable in the calendar.

-- PIN per person (hashed) with a lock after too many wrong tries ----------------------
ALTER TABLE public.team_employees
  ADD COLUMN IF NOT EXISTS pin_hash text,
  ADD COLUMN IF NOT EXISTS pin_failed int NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS pin_locked_until timestamptz;

-- Code that ends the tablet clock screen (hashed), one per shop
CREATE TABLE IF NOT EXISTS public.team_kiosk_settings (
  business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  exit_code_hash text NOT NULL,
  failed int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.team_kiosk_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_kiosk_settings FROM anon, authenticated;

-- Never send PIN data to the browser
CREATE OR REPLACE FUNCTION private.team_employee_json(p_employee public.team_employees, p_month date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT to_jsonb(p_employee) - 'business_id' - 'pin_hash' - 'pin_failed' - 'pin_locked_until' || jsonb_build_object(
    'has_pin', p_employee.pin_hash IS NOT NULL,
    'login_email', (SELECT au.email FROM public.admin_users au WHERE au.id = p_employee.admin_user_id),
    'open_entry', (
      SELECT jsonb_build_object('id', t.id, 'started_at', t.started_at)
      FROM public.team_time_entries t
      WHERE t.employee_id = p_employee.id AND t.ended_at IS NULL AND t.voided_at IS NULL
    ),
    'month_minutes', COALESCE((
      SELECT sum(private.team_entry_minutes(t))
      FROM public.team_time_entries t
      WHERE t.employee_id = p_employee.id
        AND t.work_date >= p_month AND t.work_date < (p_month + interval '1 month')::date
    ), 0),
    'month_signed', private.team_is_signed(p_employee.id, p_month),
    'document_count', (SELECT count(*) FROM public.team_documents d WHERE d.employee_id = p_employee.id)
  );
$$;

CREATE OR REPLACE FUNCTION private.team_valid_pin(p_pin text)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path = ''
AS $$ SELECT p_pin ~ '^[0-9]{4}$' $$;

/** Manager sets (or with NULL removes) a person's 4-digit PIN. PINs must differ within a shop. */
CREATE OR REPLACE FUNCTION public.team_set_pin(p_employee_id uuid, p_pin text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_employee_id, true);
BEGIN
  IF p_pin IS NULL THEN
    UPDATE public.team_employees SET pin_hash = NULL, pin_failed = 0, pin_locked_until = NULL, updated_at = now()
    WHERE id = p_employee_id;
    RETURN;
  END IF;
  IF NOT private.team_valid_pin(p_pin) THEN RAISE EXCEPTION 'PIN invalid' USING ERRCODE = '22023'; END IF;
  IF EXISTS (
    SELECT 1 FROM public.team_employees e
    WHERE e.business_id = v_business_id AND e.id <> p_employee_id AND e.pin_hash IS NOT NULL
      AND e.pin_hash = extensions.crypt(p_pin, e.pin_hash)
  ) THEN
    RAISE EXCEPTION 'PIN taken' USING ERRCODE = '22023';
  END IF;
  UPDATE public.team_employees
  SET pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf')), pin_failed = 0, pin_locked_until = NULL, updated_at = now()
  WHERE id = p_employee_id;
END;
$$;

/** Tablet clock: people of the shop (no archived), with clock state. Tablet is logged in as a manager. */
CREATE OR REPLACE FUNCTION public.team_kiosk_people()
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
    'has_exit_code', EXISTS (SELECT 1 FROM public.team_kiosk_settings k WHERE k.business_id = v_business_id),
    'people', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'id', e.id,
        'name', e.full_name,
        'has_pin', e.pin_hash IS NOT NULL,
        'started_at', (SELECT t.started_at FROM public.team_time_entries t
                       WHERE t.employee_id = e.id AND t.ended_at IS NULL AND t.voided_at IS NULL)
      ) ORDER BY lower(e.full_name))
      FROM public.team_employees e
      WHERE e.business_id = v_business_id AND e.archived_at IS NULL
    ), '[]'::jsonb)
  );
END;
$$;

/** Tablet clock: clock a person in or out after checking their PIN (5 wrong tries lock for 15 min). */
CREATE OR REPLACE FUNCTION public.team_kiosk_clock(p_employee_id uuid, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_employee_id, true);
  v_employee public.team_employees;
BEGIN
  SELECT * INTO v_employee FROM public.team_employees WHERE id = p_employee_id FOR UPDATE;
  IF v_employee.pin_hash IS NULL THEN RAISE EXCEPTION 'No PIN' USING ERRCODE = '22023'; END IF;
  IF v_employee.pin_locked_until IS NOT NULL AND v_employee.pin_locked_until > now() THEN
    RAISE EXCEPTION 'PIN locked' USING ERRCODE = '22023';
  END IF;
  IF p_pin IS NULL OR v_employee.pin_hash <> extensions.crypt(p_pin, v_employee.pin_hash) THEN
    UPDATE public.team_employees
    SET pin_failed = CASE WHEN pin_failed + 1 >= 5 THEN 0 ELSE pin_failed + 1 END,
        pin_locked_until = CASE WHEN pin_failed + 1 >= 5 THEN now() + interval '15 minutes' ELSE pin_locked_until END
    WHERE id = p_employee_id;
    -- Return instead of raising so the failed-try count is kept.
    RETURN jsonb_build_object('state', 'wrong_pin');
  END IF;
  UPDATE public.team_employees SET pin_failed = 0, pin_locked_until = NULL WHERE id = p_employee_id;
  RETURN public.team_clock(p_employee_id) || jsonb_build_object('name', v_employee.full_name);
END;
$$;

/** Code that ends the tablet clock screen. Set once by a manager; can be changed by a manager. */
CREATE OR REPLACE FUNCTION public.team_set_kiosk_code(p_code text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_manager_business_id();
BEGIN
  IF p_code IS NULL OR p_code !~ '^[0-9]{4,8}$' THEN RAISE EXCEPTION 'PIN invalid' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.team_kiosk_settings (business_id, exit_code_hash)
  VALUES (v_business_id, extensions.crypt(p_code, extensions.gen_salt('bf')))
  ON CONFLICT (business_id) DO UPDATE
    SET exit_code_hash = EXCLUDED.exit_code_hash, failed = 0, locked_until = NULL, updated_at = now();
END;
$$;

CREATE OR REPLACE FUNCTION public.team_check_kiosk_code(p_code text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_manager_business_id();
  v_row public.team_kiosk_settings;
BEGIN
  SELECT * INTO v_row FROM public.team_kiosk_settings WHERE business_id = v_business_id FOR UPDATE;
  IF v_row.business_id IS NULL THEN RETURN true; END IF;
  IF v_row.locked_until IS NOT NULL AND v_row.locked_until > now() THEN
    RAISE EXCEPTION 'PIN locked' USING ERRCODE = '22023';
  END IF;
  IF p_code IS NOT NULL AND v_row.exit_code_hash = extensions.crypt(p_code, v_row.exit_code_hash) THEN
    UPDATE public.team_kiosk_settings SET failed = 0, locked_until = NULL WHERE business_id = v_business_id;
    RETURN true;
  END IF;
  UPDATE public.team_kiosk_settings
  SET failed = CASE WHEN failed + 1 >= 5 THEN 0 ELSE failed + 1 END,
      locked_until = CASE WHEN failed + 1 >= 5 THEN now() + interval '15 minutes' ELSE locked_until END
  WHERE business_id = v_business_id;
  RETURN false;
END;
$$;

/**
 * Delete a person entered by mistake, with everything of theirs. Only while nothing must be kept:
 * no working time recorded more than 24 hours ago, no signed month, no document older than 24 hours.
 * Returns the storage paths of their files so the app removes them too.
 */
CREATE OR REPLACE FUNCTION public.team_delete_employee(p_id uuid)
RETURNS text[]
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_id, true);
  v_paths text[];
BEGIN
  IF EXISTS (SELECT 1 FROM public.team_time_entries t WHERE t.employee_id = p_id AND t.created_at < now() - interval '24 hours')
     OR EXISTS (SELECT 1 FROM public.team_month_signoffs s WHERE s.employee_id = p_id)
     OR EXISTS (SELECT 1 FROM public.team_documents d WHERE d.employee_id = p_id AND d.uploaded_at < now() - interval '24 hours')
  THEN
    RAISE EXCEPTION 'Records must be kept' USING ERRCODE = '22023';
  END IF;
  SELECT COALESCE(array_agg(d.file_path), '{}') INTO v_paths FROM public.team_documents d WHERE d.employee_id = p_id;
  DELETE FROM public.team_time_changes c USING public.team_time_entries t WHERE c.entry_id = t.id AND t.employee_id = p_id;
  DELETE FROM public.team_time_entries WHERE employee_id = p_id;
  DELETE FROM public.team_documents WHERE employee_id = p_id;
  DELETE FROM public.team_employees WHERE id = p_id AND business_id = v_business_id;
  RETURN v_paths;
END;
$$;

/** Make a person bookable: create a calendar staff entry with their name and link it. */
CREATE OR REPLACE FUNCTION public.team_make_bookable(p_employee_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_employee_id, true);
  v_employee public.team_employees;
  v_specialist uuid;
BEGIN
  SELECT * INTO v_employee FROM public.team_employees WHERE id = p_employee_id FOR UPDATE;
  IF v_employee.specialist_id IS NOT NULL THEN RETURN v_employee.specialist_id; END IF;
  INSERT INTO public.specialists (business_id, name, is_active)
  VALUES (v_business_id, v_employee.full_name, true)
  RETURNING id INTO v_specialist;
  UPDATE public.team_employees SET specialist_id = v_specialist, updated_at = now() WHERE id = p_employee_id;
  RETURN v_specialist;
END;
$$;

REVOKE ALL ON FUNCTION public.team_set_pin(uuid, text), public.team_kiosk_people(), public.team_kiosk_clock(uuid, text),
  public.team_set_kiosk_code(text), public.team_check_kiosk_code(text), public.team_delete_employee(uuid),
  public.team_make_bookable(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_set_pin(uuid, text), public.team_kiosk_people(), public.team_kiosk_clock(uuid, text),
  public.team_set_kiosk_code(text), public.team_check_kiosk_code(text), public.team_delete_employee(uuid),
  public.team_make_bookable(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';

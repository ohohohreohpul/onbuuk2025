-- Salon clock: after the PIN a person chooses Kommen / Pause / Pause beenden / Gehen.
-- A running break is stored on the open entry and added to break_minutes when it ends.

ALTER TABLE public.team_time_entries ADD COLUMN IF NOT EXISTS break_started_at timestamptz;

/** Ends a running break on an open entry: its minutes are added (rounded up, max 600 in total). */
CREATE OR REPLACE FUNCTION private.team_end_break(p_entry_id uuid)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  UPDATE public.team_time_entries
  SET break_minutes = LEAST(600, break_minutes + GREATEST(1, ceil(extract(epoch FROM now() - break_started_at) / 60)::integer)),
      break_started_at = NULL,
      updated_at = now()
  WHERE id = p_entry_id AND break_started_at IS NOT NULL;
$$;

/** Clock in, or out if already in (a running break is ended first). Managers for anyone, an employee for themselves. */
CREATE OR REPLACE FUNCTION public.team_clock(p_employee_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_employee_id, false);
  v_open public.team_time_entries;
  v_today date := private.team_local_date(v_business_id, now());
BEGIN
  IF EXISTS (SELECT 1 FROM public.team_employees e WHERE e.id = p_employee_id AND e.archived_at IS NOT NULL) THEN
    RAISE EXCEPTION 'Employee archived' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO v_open FROM public.team_time_entries t
  WHERE t.employee_id = p_employee_id AND t.ended_at IS NULL AND t.voided_at IS NULL
  FOR UPDATE;

  IF v_open.id IS NOT NULL THEN
    IF now() - v_open.started_at > interval '16 hours' THEN
      -- Forgot to clock out: a manager must enter the real end time.
      RAISE EXCEPTION 'Open too long' USING ERRCODE = '22023';
    END IF;
    PERFORM private.team_end_break(v_open.id);
    UPDATE public.team_time_entries SET ended_at = now(), updated_at = now() WHERE id = v_open.id;
    RETURN jsonb_build_object('state', 'out', 'entry_id', v_open.id);
  END IF;

  IF private.team_is_signed(p_employee_id, v_today) THEN
    RAISE EXCEPTION 'Month signed' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.team_time_entries (business_id, employee_id, work_date, started_at, source)
  VALUES (v_business_id, p_employee_id, v_today, now(), 'clock')
  RETURNING * INTO v_open;
  RETURN jsonb_build_object('state', 'in', 'entry_id', v_open.id, 'started_at', v_open.started_at);
END;
$$;

/** PIN check with the lock (5 wrong tries = 15 minutes). Caller must be a manager of the shop. */
CREATE OR REPLACE FUNCTION private.team_kiosk_pin_ok(p_employee_id uuid, p_pin text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_employee public.team_employees;
BEGIN
  SELECT * INTO v_employee FROM public.team_employees WHERE id = p_employee_id FOR UPDATE;
  IF v_employee.pin_hash IS NULL THEN RAISE EXCEPTION 'No PIN' USING ERRCODE = '22023'; END IF;
  IF v_employee.pin_locked_until IS NOT NULL AND v_employee.pin_locked_until > now() THEN
    RAISE EXCEPTION 'PIN locked' USING ERRCODE = '22023';
  END IF;
  IF p_pin IS NOT NULL AND v_employee.pin_hash = extensions.crypt(p_pin, v_employee.pin_hash) THEN
    UPDATE public.team_employees SET pin_failed = 0, pin_locked_until = NULL WHERE id = p_employee_id;
    RETURN true;
  END IF;
  UPDATE public.team_employees
  SET pin_failed = CASE WHEN pin_failed + 1 >= 5 THEN 0 ELSE pin_failed + 1 END,
      pin_locked_until = CASE WHEN pin_failed + 1 >= 5 THEN now() + interval '15 minutes' ELSE pin_locked_until END
  WHERE id = p_employee_id;
  RETURN false;
END;
$$;

CREATE OR REPLACE FUNCTION private.team_kiosk_state(p_employee_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'name', e.full_name,
    'state', CASE WHEN t.id IS NULL THEN 'out' WHEN t.break_started_at IS NOT NULL THEN 'break' ELSE 'in' END,
    'started_at', t.started_at,
    'break_started_at', t.break_started_at,
    'break_minutes', COALESCE(t.break_minutes, 0)
  )
  FROM public.team_employees e
  LEFT JOIN public.team_time_entries t
    ON t.employee_id = e.id AND t.ended_at IS NULL AND t.voided_at IS NULL
  WHERE e.id = p_employee_id;
$$;

/** After the PIN: where the person stands (out / in / break), or wrong_pin. */
CREATE OR REPLACE FUNCTION public.team_kiosk_status(p_employee_id uuid, p_pin text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.team_employee_access(p_employee_id, true);
  IF NOT private.team_kiosk_pin_ok(p_employee_id, p_pin) THEN RETURN jsonb_build_object('state', 'wrong_pin'); END IF;
  RETURN private.team_kiosk_state(p_employee_id);
END;
$$;

/** One action on the salon clock: in, break_start, break_end, out. The PIN is checked again. */
CREATE OR REPLACE FUNCTION public.team_kiosk_action(p_employee_id uuid, p_pin text, p_action text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_open public.team_time_entries;
BEGIN
  PERFORM private.team_employee_access(p_employee_id, true);
  IF NOT private.team_kiosk_pin_ok(p_employee_id, p_pin) THEN RETURN jsonb_build_object('state', 'wrong_pin'); END IF;

  SELECT * INTO v_open FROM public.team_time_entries t
  WHERE t.employee_id = p_employee_id AND t.ended_at IS NULL AND t.voided_at IS NULL
  FOR UPDATE;

  IF p_action = 'in' THEN
    IF v_open.id IS NULL THEN PERFORM public.team_clock(p_employee_id); END IF;
  ELSIF p_action = 'out' THEN
    IF v_open.id IS NOT NULL THEN PERFORM public.team_clock(p_employee_id); END IF;
  ELSIF p_action = 'break_start' THEN
    IF v_open.id IS NULL THEN RAISE EXCEPTION 'Not clocked in' USING ERRCODE = '22023'; END IF;
    UPDATE public.team_time_entries SET break_started_at = COALESCE(break_started_at, now()), updated_at = now() WHERE id = v_open.id;
  ELSIF p_action = 'break_end' THEN
    IF v_open.id IS NOT NULL THEN PERFORM private.team_end_break(v_open.id); END IF;
  ELSE
    RAISE EXCEPTION 'Unknown action' USING ERRCODE = '22023';
  END IF;
  RETURN private.team_kiosk_state(p_employee_id) || jsonb_build_object('action', p_action);
END;
$$;

/** The clock list also shows who is on a break. */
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
        'started_at', t.started_at,
        'break_started_at', t.break_started_at
      ) ORDER BY lower(e.full_name))
      FROM public.team_employees e
      LEFT JOIN public.team_time_entries t
        ON t.employee_id = e.id AND t.ended_at IS NULL AND t.voided_at IS NULL
      WHERE e.business_id = v_business_id AND e.archived_at IS NULL
    ), '[]'::jsonb)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.team_kiosk_status(uuid, text), public.team_kiosk_action(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_kiosk_status(uuid, text), public.team_kiosk_action(uuid, text, text) TO authenticated;

NOTIFY pgrst, 'reload schema';

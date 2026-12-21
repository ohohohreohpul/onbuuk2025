/*
  Team app (2026-12-21): the shop's employee records.

  Why: since 2026-01-01 hair and cosmetic businesses are in the SchwarzArbG §2a list
  (Sofortmeldung, ID duty, working-time records under MiLoG §17: start, end, duration,
  kept 2 years), and every employer must record working time (BAG 1 ABR 22/21).

  - team_employees: one row per employee (not deleted: archived), with a small checklist
    (contract, Sofortmeldung, ID notice, privacy notice) as { key: 'YYYY-MM-DD' }.
  - team_time_entries: clock in/out or entered by a manager. Never deleted: wrong entries
    are voided with a reason. Every manual change is logged in team_time_changes.
  - team_month_signoffs: a signed month is frozen (no new or changed entries).
  - team_documents + private storage bucket 'team-documents' (<business>/<employee>/<file>).

  Access (all through the RPCs below; the tables have no grants):
  - Managers = the open shop's owner/admin logins, or its agency (owner/staff).
  - An employee whose login is linked (admin_user_id) sees and clocks only themselves.
*/

-- Tables ------------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.team_employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 1 AND 120),
  email text CHECK (email IS NULL OR char_length(email) <= 254),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 40),
  job_title text CHECK (job_title IS NULL OR char_length(job_title) <= 80),
  employment_type text NOT NULL DEFAULT 'parttime'
    CHECK (employment_type IN ('fulltime', 'parttime', 'minijob', 'trainee', 'other')),
  weekly_hours numeric(4, 1) CHECK (weekly_hours IS NULL OR weekly_hours BETWEEN 0 AND 60),
  start_date date,
  end_date date,
  admin_user_id uuid REFERENCES public.admin_users(id) ON DELETE SET NULL,
  checklist jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(checklist) = 'object' AND pg_column_size(checklist) < 2000),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 4000),
  archived_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date)
);
CREATE INDEX IF NOT EXISTS team_employees_business ON public.team_employees (business_id);
CREATE UNIQUE INDEX IF NOT EXISTS team_employees_one_login
  ON public.team_employees (business_id, admin_user_id) WHERE admin_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.team_time_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.team_employees(id) ON DELETE RESTRICT,
  work_date date NOT NULL,
  started_at timestamptz NOT NULL,
  ended_at timestamptz,
  break_minutes integer NOT NULL DEFAULT 0 CHECK (break_minutes BETWEEN 0 AND 600),
  source text NOT NULL CHECK (source IN ('clock', 'manual')),
  note text CHECK (note IS NULL OR char_length(note) <= 500),
  voided_at timestamptz,
  void_reason text CHECK (void_reason IS NULL OR char_length(void_reason) <= 300),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid DEFAULT auth.uid(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ended_at IS NULL OR (ended_at > started_at AND ended_at - started_at <= interval '16 hours'))
);
CREATE INDEX IF NOT EXISTS team_time_entries_employee_day ON public.team_time_entries (employee_id, work_date);
CREATE UNIQUE INDEX IF NOT EXISTS team_time_entries_one_open
  ON public.team_time_entries (employee_id) WHERE ended_at IS NULL AND voided_at IS NULL;

CREATE TABLE IF NOT EXISTS public.team_time_changes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  entry_id uuid NOT NULL REFERENCES public.team_time_entries(id) ON DELETE CASCADE,
  action text NOT NULL CHECK (action IN ('created', 'changed', 'voided')),
  reason text CHECK (reason IS NULL OR char_length(reason) <= 300),
  before jsonb,
  after jsonb,
  changed_at timestamptz NOT NULL DEFAULT now(),
  changed_by uuid DEFAULT auth.uid()
);
CREATE INDEX IF NOT EXISTS team_time_changes_entry ON public.team_time_changes (entry_id);

CREATE TABLE IF NOT EXISTS public.team_month_signoffs (
  employee_id uuid NOT NULL REFERENCES public.team_employees(id) ON DELETE RESTRICT,
  month date NOT NULL CHECK (extract(day FROM month) = 1),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  total_minutes integer NOT NULL CHECK (total_minutes >= 0),
  signed_at timestamptz NOT NULL DEFAULT now(),
  signed_by uuid DEFAULT auth.uid(),
  PRIMARY KEY (employee_id, month)
);

CREATE TABLE IF NOT EXISTS public.team_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.team_employees(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (kind IN ('contract', 'conditions', 'id', 'certificate', 'payroll', 'other')),
  file_path text NOT NULL UNIQUE CHECK (char_length(file_path) <= 400),
  file_name text NOT NULL CHECK (char_length(btrim(file_name)) BETWEEN 1 AND 200),
  size_bytes integer NOT NULL CHECK (size_bytes BETWEEN 1 AND 10485760),
  keep_until date,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  uploaded_by uuid DEFAULT auth.uid()
);
CREATE INDEX IF NOT EXISTS team_documents_employee ON public.team_documents (employee_id);

ALTER TABLE public.team_employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_time_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_time_changes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_month_signoffs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_documents ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.team_employees, public.team_time_entries, public.team_time_changes,
  public.team_month_signoffs, public.team_documents FROM anon, authenticated;

-- Who may do what ---------------------------------------------------------------------

/** Is this login a manager (owner/admin) of the shop, or its agency? */
CREATE OR REPLACE FUNCTION private.team_is_manager(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL AND p_business_id IS NOT NULL AND (
    EXISTS (
      SELECT 1 FROM public.admin_users au
      WHERE au.business_id = p_business_id
        AND COALESCE(au.is_active, true)
        AND (au.auth_user_id = auth.uid() OR au.user_id = auth.uid())
        AND (COALESCE(au.is_owner, false) OR au.role IN ('owner', 'admin', 'super_admin'))
    )
    OR private.agency_can_open(p_business_id)
  );
$$;

/** The open shop if this login manages it; raises otherwise. */
CREATE OR REPLACE FUNCTION private.team_manager_business_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := public.get_admin_business_id();
BEGIN
  IF NOT private.team_is_manager(v_business_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN v_business_id;
END;
$$;

/** The employee record linked to this login in the open shop (NULL if none). */
CREATE OR REPLACE FUNCTION private.team_self_employee_id()
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT e.id
  FROM public.team_employees e
  JOIN public.admin_users au ON au.id = e.admin_user_id
  WHERE e.business_id = public.get_admin_business_id()
    AND e.archived_at IS NULL
    AND COALESCE(au.is_active, true)
    AND (au.auth_user_id = auth.uid() OR au.user_id = auth.uid())
  LIMIT 1;
$$;

/** The employee's shop if this login manages it, or is that employee; raises otherwise. */
CREATE OR REPLACE FUNCTION private.team_employee_access(p_employee_id uuid, p_manager_only boolean)
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid;
BEGIN
  SELECT e.business_id INTO v_business_id FROM public.team_employees e WHERE e.id = p_employee_id;
  IF v_business_id IS NOT NULL AND v_business_id = public.get_admin_business_id() THEN
    IF private.team_is_manager(v_business_id) THEN RETURN v_business_id; END IF;
    IF NOT p_manager_only AND p_employee_id = private.team_self_employee_id() THEN RETURN v_business_id; END IF;
  END IF;
  RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
END;
$$;

-- Helpers -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private.team_local_date(p_business_id uuid, p_at timestamptz)
RETURNS date
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (p_at AT TIME ZONE private.business_timezone(p_business_id))::date;
$$;

CREATE OR REPLACE FUNCTION private.team_entry_minutes(p_entry public.team_time_entries)
RETURNS integer
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT CASE
    WHEN p_entry.voided_at IS NOT NULL OR p_entry.ended_at IS NULL THEN 0
    ELSE GREATEST(0, (extract(epoch FROM p_entry.ended_at - p_entry.started_at) / 60)::integer - p_entry.break_minutes)
  END;
$$;

CREATE OR REPLACE FUNCTION private.team_is_signed(p_employee_id uuid, p_day date)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.team_month_signoffs s
    WHERE s.employee_id = p_employee_id AND s.month = date_trunc('month', p_day)::date
  );
$$;

/** Only known checklist keys, each a date. */
CREATE OR REPLACE FUNCTION private.team_clean_checklist(p_checklist jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $$
DECLARE
  v_key text;
  v_value text;
  v_out jsonb := '{}'::jsonb;
BEGIN
  IF p_checklist IS NULL OR jsonb_typeof(p_checklist) <> 'object' THEN RETURN v_out; END IF;
  FOR v_key, v_value IN SELECT key, value FROM jsonb_each_text(p_checklist) LOOP
    IF v_key = ANY (ARRAY['contract', 'sofortmeldung', 'id_notice', 'privacy'])
       AND v_value ~ '^\d{4}-\d{2}-\d{2}$' THEN
      v_out := v_out || jsonb_build_object(v_key, v_value::date);
    END IF;
  END LOOP;
  RETURN v_out;
END;
$$;

CREATE OR REPLACE FUNCTION private.team_employee_json(p_employee public.team_employees, p_month date)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT to_jsonb(p_employee) - 'business_id' || jsonb_build_object(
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

-- Overview and employees --------------------------------------------------------------

/**
 * Everything the Team app home needs for a month.
 * Managers get all employees and the shop's logins (to link one); an employee only themselves.
 */
CREATE OR REPLACE FUNCTION public.team_overview(p_month date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := public.get_admin_business_id();
  v_month date := date_trunc('month', COALESCE(p_month, current_date))::date;
  v_is_manager boolean;
  v_self uuid;
BEGIN
  IF v_business_id IS NULL THEN RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501'; END IF;
  v_is_manager := private.team_is_manager(v_business_id);
  v_self := private.team_self_employee_id();
  IF NOT v_is_manager AND v_self IS NULL THEN
    RETURN jsonb_build_object('is_manager', false, 'self_id', NULL, 'employees', '[]'::jsonb, 'logins', '[]'::jsonb, 'month', v_month);
  END IF;

  RETURN jsonb_build_object(
    'is_manager', v_is_manager,
    'self_id', v_self,
    'month', v_month,
    'today', private.team_local_date(v_business_id, now()),
    'employees', COALESCE((
      SELECT jsonb_agg(private.team_employee_json(e, v_month) ORDER BY e.archived_at IS NOT NULL, lower(e.full_name))
      FROM public.team_employees e
      WHERE e.business_id = v_business_id AND (v_is_manager OR e.id = v_self)
    ), '[]'::jsonb),
    'logins', CASE WHEN v_is_manager THEN COALESCE((
      SELECT jsonb_agg(jsonb_build_object('id', au.id, 'email', au.email, 'full_name', au.full_name) ORDER BY lower(au.email))
      FROM public.admin_users au
      WHERE au.business_id = v_business_id AND COALESCE(au.is_active, true)
    ), '[]'::jsonb) ELSE '[]'::jsonb END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.team_save_employee(p_id uuid, p_data jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_manager_business_id();
  v_login uuid := NULLIF(p_data->>'admin_user_id', '')::uuid;
  v_row public.team_employees;
BEGIN
  IF v_login IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.admin_users au WHERE au.id = v_login AND au.business_id = v_business_id
  ) THEN
    RAISE EXCEPTION 'Login not in this shop' USING ERRCODE = '22023';
  END IF;

  IF p_id IS NULL THEN
    INSERT INTO public.team_employees (business_id, full_name) VALUES (v_business_id, btrim(p_data->>'full_name'))
    RETURNING * INTO v_row;
  ELSE
    SELECT * INTO v_row FROM public.team_employees WHERE id = p_id AND business_id = v_business_id FOR UPDATE;
    IF v_row.id IS NULL THEN RAISE EXCEPTION 'Employee not found' USING ERRCODE = 'P0002'; END IF;
  END IF;

  UPDATE public.team_employees SET
    full_name = btrim(p_data->>'full_name'),
    email = NULLIF(lower(btrim(p_data->>'email')), ''),
    phone = NULLIF(btrim(p_data->>'phone'), ''),
    job_title = NULLIF(btrim(p_data->>'job_title'), ''),
    employment_type = COALESCE(NULLIF(p_data->>'employment_type', ''), 'parttime'),
    weekly_hours = NULLIF(p_data->>'weekly_hours', '')::numeric,
    start_date = NULLIF(p_data->>'start_date', '')::date,
    end_date = NULLIF(p_data->>'end_date', '')::date,
    admin_user_id = v_login,
    checklist = private.team_clean_checklist(p_data->'checklist'),
    notes = NULLIF(btrim(p_data->>'notes'), ''),
    updated_at = now()
  WHERE id = v_row.id
  RETURNING * INTO v_row;

  RETURN private.team_employee_json(v_row, date_trunc('month', private.team_local_date(v_business_id, now()))::date);
END;
$$;

/** Employees are never deleted (records must be kept): archive or bring back. */
CREATE OR REPLACE FUNCTION public.team_archive_employee(p_id uuid, p_archive boolean)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_manager_business_id();
BEGIN
  IF p_archive AND EXISTS (
    SELECT 1 FROM public.team_time_entries t WHERE t.employee_id = p_id AND t.ended_at IS NULL AND t.voided_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Still clocked in' USING ERRCODE = '22023';
  END IF;
  UPDATE public.team_employees
  SET archived_at = CASE WHEN p_archive THEN now() END, updated_at = now()
  WHERE id = p_id AND business_id = v_business_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Employee not found' USING ERRCODE = 'P0002'; END IF;
END;
$$;

-- Working time ------------------------------------------------------------------------

/** Clock in, or out if already in. Managers for anyone, an employee for themselves. */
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

/** One month of an employee: entries (voided ones included), their change log, sign-off. */
CREATE OR REPLACE FUNCTION public.team_month(p_employee_id uuid, p_month date)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_employee_id, false);
  v_month date := date_trunc('month', p_month)::date;
BEGIN
  RETURN jsonb_build_object(
    'month', v_month,
    'entries', COALESCE((
      SELECT jsonb_agg(
        to_jsonb(t) - 'business_id' - 'created_by' || jsonb_build_object('minutes', private.team_entry_minutes(t))
        ORDER BY t.started_at)
      FROM public.team_time_entries t
      WHERE t.employee_id = p_employee_id
        AND t.work_date >= v_month AND t.work_date < (v_month + interval '1 month')::date
    ), '[]'::jsonb),
    'changes', COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'entry_id', c.entry_id, 'action', c.action, 'reason', c.reason,
        'before', c.before, 'after', c.after, 'changed_at', c.changed_at,
        'changed_by', (SELECT u.email FROM auth.users u WHERE u.id = c.changed_by)
      ) ORDER BY c.changed_at)
      FROM public.team_time_changes c
      JOIN public.team_time_entries t ON t.id = c.entry_id
      WHERE t.employee_id = p_employee_id
        AND t.work_date >= v_month AND t.work_date < (v_month + interval '1 month')::date
    ), '[]'::jsonb),
    'signoff', (
      SELECT jsonb_build_object('signed_at', s.signed_at, 'total_minutes', s.total_minutes,
        'signed_by', (SELECT u.email FROM auth.users u WHERE u.id = s.signed_by))
      FROM public.team_month_signoffs s WHERE s.employee_id = p_employee_id AND s.month = v_month
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION private.team_entry_snapshot(p_entry public.team_time_entries)
RETURNS jsonb
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT jsonb_build_object('started_at', p_entry.started_at, 'ended_at', p_entry.ended_at,
    'break_minutes', p_entry.break_minutes, 'note', p_entry.note);
$$;

/** Add or correct an entry (managers). Corrections need a reason and are logged. */
CREATE OR REPLACE FUNCTION public.team_save_entry(
  p_entry_id uuid, p_employee_id uuid, p_started_at timestamptz, p_ended_at timestamptz,
  p_break_minutes integer, p_note text, p_reason text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_employee_id, true);
  v_day date := private.team_local_date(v_business_id, p_started_at);
  v_old public.team_time_entries;
  v_new public.team_time_entries;
  v_reason text := NULLIF(btrim(p_reason), '');
BEGIN
  IF p_started_at IS NULL OR p_ended_at IS NULL THEN
    RAISE EXCEPTION 'Start and end needed' USING ERRCODE = '22023';
  END IF;
  IF p_ended_at > now() + interval '5 minutes' THEN
    RAISE EXCEPTION 'End in the future' USING ERRCODE = '22023';
  END IF;
  IF private.team_is_signed(p_employee_id, v_day) THEN
    RAISE EXCEPTION 'Month signed' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.team_time_entries t
    WHERE t.employee_id = p_employee_id AND t.voided_at IS NULL AND t.id IS DISTINCT FROM p_entry_id
      AND tstzrange(t.started_at, COALESCE(t.ended_at, now())) && tstzrange(p_started_at, p_ended_at)
  ) THEN
    RAISE EXCEPTION 'Overlaps another entry' USING ERRCODE = '22023';
  END IF;

  IF p_entry_id IS NULL THEN
    INSERT INTO public.team_time_entries (business_id, employee_id, work_date, started_at, ended_at, break_minutes, source, note)
    VALUES (v_business_id, p_employee_id, v_day, p_started_at, p_ended_at, COALESCE(p_break_minutes, 0), 'manual', NULLIF(btrim(p_note), ''))
    RETURNING * INTO v_new;
    INSERT INTO public.team_time_changes (business_id, entry_id, action, reason, after)
    VALUES (v_business_id, v_new.id, 'created', v_reason, private.team_entry_snapshot(v_new));
    RETURN v_new.id;
  END IF;

  SELECT * INTO v_old FROM public.team_time_entries
  WHERE id = p_entry_id AND employee_id = p_employee_id AND voided_at IS NULL FOR UPDATE;
  IF v_old.id IS NULL THEN RAISE EXCEPTION 'Entry not found' USING ERRCODE = 'P0002'; END IF;
  IF v_reason IS NULL OR char_length(v_reason) < 3 THEN
    RAISE EXCEPTION 'Reason needed' USING ERRCODE = '22023';
  END IF;
  IF private.team_is_signed(p_employee_id, v_old.work_date) THEN
    RAISE EXCEPTION 'Month signed' USING ERRCODE = '22023';
  END IF;

  UPDATE public.team_time_entries SET
    work_date = v_day, started_at = p_started_at, ended_at = p_ended_at,
    break_minutes = COALESCE(p_break_minutes, 0), note = NULLIF(btrim(p_note), ''), updated_at = now()
  WHERE id = p_entry_id
  RETURNING * INTO v_new;
  INSERT INTO public.team_time_changes (business_id, entry_id, action, reason, before, after)
  VALUES (v_business_id, p_entry_id, 'changed', v_reason, private.team_entry_snapshot(v_old), private.team_entry_snapshot(v_new));
  RETURN p_entry_id;
END;
$$;

/** Entries are never deleted: a wrong one is voided with a reason (still visible, not counted). */
CREATE OR REPLACE FUNCTION public.team_void_entry(p_entry_id uuid, p_reason text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_entry public.team_time_entries;
  v_business_id uuid;
  v_reason text := NULLIF(btrim(p_reason), '');
BEGIN
  SELECT * INTO v_entry FROM public.team_time_entries WHERE id = p_entry_id FOR UPDATE;
  IF v_entry.id IS NULL THEN RAISE EXCEPTION 'Entry not found' USING ERRCODE = 'P0002'; END IF;
  v_business_id := private.team_employee_access(v_entry.employee_id, true);
  IF v_entry.voided_at IS NOT NULL THEN RETURN; END IF;
  IF v_reason IS NULL OR char_length(v_reason) < 3 THEN
    RAISE EXCEPTION 'Reason needed' USING ERRCODE = '22023';
  END IF;
  IF private.team_is_signed(v_entry.employee_id, v_entry.work_date) THEN
    RAISE EXCEPTION 'Month signed' USING ERRCODE = '22023';
  END IF;
  UPDATE public.team_time_entries SET voided_at = now(), void_reason = v_reason, updated_at = now() WHERE id = p_entry_id;
  INSERT INTO public.team_time_changes (business_id, entry_id, action, reason, before)
  VALUES (v_business_id, p_entry_id, 'voided', v_reason, private.team_entry_snapshot(v_entry));
END;
$$;

/** The manager signs a finished month off: its entries can no longer change. */
CREATE OR REPLACE FUNCTION public.team_sign_month(p_employee_id uuid, p_month date)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_employee_id, true);
  v_month date := date_trunc('month', p_month)::date;
  v_total integer;
BEGIN
  IF v_month > date_trunc('month', private.team_local_date(v_business_id, now()))::date THEN
    RAISE EXCEPTION 'Month not started' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.team_time_entries t
    WHERE t.employee_id = p_employee_id AND t.ended_at IS NULL AND t.voided_at IS NULL
      AND t.work_date >= v_month AND t.work_date < (v_month + interval '1 month')::date
  ) THEN
    RAISE EXCEPTION 'Still clocked in' USING ERRCODE = '22023';
  END IF;
  SELECT COALESCE(sum(private.team_entry_minutes(t)), 0) INTO v_total
  FROM public.team_time_entries t
  WHERE t.employee_id = p_employee_id
    AND t.work_date >= v_month AND t.work_date < (v_month + interval '1 month')::date;

  INSERT INTO public.team_month_signoffs (employee_id, month, business_id, total_minutes)
  VALUES (p_employee_id, v_month, v_business_id, v_total)
  ON CONFLICT (employee_id, month) DO NOTHING;
  RETURN public.team_month(p_employee_id, v_month);
END;
$$;

-- Documents ---------------------------------------------------------------------------

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('team-documents', 'team-documents', false, 10485760,
  ARRAY['application/pdf', 'image/jpeg', 'image/png', 'image/webp'])
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

/** May this login reach the file at this storage path (<business>/<employee>/<file>)? */
CREATE OR REPLACE FUNCTION private.team_can_use_file(p_name text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT (storage.foldername(p_name))[1] = public.get_admin_business_id()::text
     AND private.team_is_manager(public.get_admin_business_id());
$$;

DROP POLICY IF EXISTS "Team managers read their files" ON storage.objects;
CREATE POLICY "Team managers read their files" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'team-documents' AND private.team_can_use_file(name));
DROP POLICY IF EXISTS "Team managers upload files" ON storage.objects;
CREATE POLICY "Team managers upload files" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'team-documents' AND private.team_can_use_file(name));
DROP POLICY IF EXISTS "Team managers delete files" ON storage.objects;
CREATE POLICY "Team managers delete files" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'team-documents' AND private.team_can_use_file(name));

CREATE OR REPLACE FUNCTION public.team_documents(p_employee_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM private.team_employee_access(p_employee_id, true);
  RETURN COALESCE((
    SELECT jsonb_agg(to_jsonb(d) - 'business_id' - 'uploaded_by' ORDER BY d.uploaded_at DESC)
    FROM public.team_documents d WHERE d.employee_id = p_employee_id
  ), '[]'::jsonb);
END;
$$;

/** Registers a file the manager just uploaded to <business>/<employee>/... */
CREATE OR REPLACE FUNCTION public.team_add_document(
  p_employee_id uuid, p_kind text, p_path text, p_file_name text, p_size integer, p_keep_until date
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_employee_access(p_employee_id, true);
  v_row public.team_documents;
BEGIN
  IF p_path IS NULL OR p_path NOT LIKE v_business_id::text || '/' || p_employee_id::text || '/%' OR p_path LIKE '%..%' THEN
    RAISE EXCEPTION 'Bad path' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.team_documents (business_id, employee_id, kind, file_path, file_name, size_bytes, keep_until)
  VALUES (v_business_id, p_employee_id, p_kind, p_path, btrim(p_file_name), p_size, p_keep_until)
  RETURNING * INTO v_row;
  RETURN to_jsonb(v_row) - 'business_id' - 'uploaded_by';
END;
$$;

/** Removes the record and returns the storage path (the app deletes the file). */
CREATE OR REPLACE FUNCTION public.team_delete_document(p_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.team_documents;
BEGIN
  SELECT * INTO v_row FROM public.team_documents WHERE id = p_id;
  IF v_row.id IS NULL THEN RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002'; END IF;
  PERFORM private.team_employee_access(v_row.employee_id, true);
  DELETE FROM public.team_documents WHERE id = p_id;
  RETURN v_row.file_path;
END;
$$;

-- Grants ------------------------------------------------------------------------------

REVOKE ALL ON FUNCTION private.team_is_manager(uuid), private.team_manager_business_id(),
  private.team_self_employee_id(), private.team_employee_access(uuid, boolean),
  private.team_local_date(uuid, timestamptz), private.team_entry_minutes(public.team_time_entries),
  private.team_is_signed(uuid, date), private.team_clean_checklist(jsonb),
  private.team_employee_json(public.team_employees, date), private.team_entry_snapshot(public.team_time_entries),
  private.team_can_use_file(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.team_can_use_file(text) TO authenticated;

REVOKE ALL ON FUNCTION public.team_overview(date), public.team_save_employee(uuid, jsonb),
  public.team_archive_employee(uuid, boolean), public.team_clock(uuid), public.team_month(uuid, date),
  public.team_save_entry(uuid, uuid, timestamptz, timestamptz, integer, text, text),
  public.team_void_entry(uuid, text), public.team_sign_month(uuid, date),
  public.team_documents(uuid), public.team_add_document(uuid, text, text, text, integer, date),
  public.team_delete_document(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_overview(date), public.team_save_employee(uuid, jsonb),
  public.team_archive_employee(uuid, boolean), public.team_clock(uuid), public.team_month(uuid, date),
  public.team_save_entry(uuid, uuid, timestamptz, timestamptz, integer, text, text),
  public.team_void_entry(uuid, text), public.team_sign_month(uuid, date),
  public.team_documents(uuid), public.team_add_document(uuid, text, text, text, integer, date),
  public.team_delete_document(uuid) TO authenticated;

NOTIFY pgrst, 'reload schema';

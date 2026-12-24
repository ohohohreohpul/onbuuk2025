-- Salon clock person screen: also show worked time today and this month (running entry counted live).
CREATE OR REPLACE FUNCTION private.team_kiosk_state(p_employee_id uuid)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH e AS (SELECT * FROM public.team_employees WHERE id = p_employee_id),
  today AS (SELECT private.team_local_date(e.business_id, now()) AS d FROM e),
  open AS (
    SELECT t.* FROM public.team_time_entries t
    WHERE t.employee_id = p_employee_id AND t.ended_at IS NULL AND t.voided_at IS NULL
  ),
  -- running entry: time so far minus finished breaks minus the break running now
  running AS (
    SELECT GREATEST(0, (extract(epoch FROM now() - o.started_at) / 60)::integer - o.break_minutes
      - COALESCE((extract(epoch FROM now() - o.break_started_at) / 60)::integer, 0)) AS m, o.work_date
    FROM open o
  )
  SELECT jsonb_build_object(
    'name', e.full_name,
    'state', CASE WHEN o.id IS NULL THEN 'out' WHEN o.break_started_at IS NOT NULL THEN 'break' ELSE 'in' END,
    'started_at', o.started_at,
    'break_started_at', o.break_started_at,
    'break_minutes', COALESCE((
      SELECT sum(t.break_minutes) FROM public.team_time_entries t, today
      WHERE t.employee_id = p_employee_id AND t.voided_at IS NULL AND t.work_date = today.d
    ), 0),
    'today_minutes', COALESCE((
      SELECT sum(private.team_entry_minutes(t)) FROM public.team_time_entries t, today
      WHERE t.employee_id = p_employee_id AND t.work_date = today.d
    ), 0) + COALESCE((SELECT r.m FROM running r, today WHERE r.work_date = today.d), 0),
    'month_minutes', COALESCE((
      SELECT sum(private.team_entry_minutes(t)) FROM public.team_time_entries t, today
      WHERE t.employee_id = p_employee_id AND t.work_date >= date_trunc('month', today.d)::date
    ), 0) + COALESCE((SELECT r.m FROM running r), 0)
  )
  FROM e LEFT JOIN open o ON true;
$$;

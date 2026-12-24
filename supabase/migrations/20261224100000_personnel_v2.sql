/*
  Personal app v2 (2026-12-24).

  1. Staff from the booking app: team_employees.specialist_id links a person to the
     booking specialist, so a shop never types its people twice.
     team_booking_staff() lists the shop's active specialists not yet in Personal;
     team_import_specialists() adds them.
  2. New document kind 'id_notice' (signed § 2a SchwarzArbG notice, scanned copy).
  3. Documents are kept: a manager may delete a file only within 24 hours of uploading it
     (wrong file) or once the person is archived and the "keep until" date has passed.
     The § 2a notice must be kept while the person works; time records 2 years (§ 17 MiLoG).
*/

ALTER TABLE public.team_employees
  ADD COLUMN IF NOT EXISTS specialist_id uuid REFERENCES public.specialists(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS team_employees_specialist ON public.team_employees (specialist_id) WHERE specialist_id IS NOT NULL;

ALTER TABLE public.team_documents DROP CONSTRAINT IF EXISTS team_documents_kind_check;
ALTER TABLE public.team_documents ADD CONSTRAINT team_documents_kind_check
  CHECK (kind IN ('contract', 'conditions', 'id_notice', 'id', 'certificate', 'payroll', 'other'));

/** Active booking specialists of the open shop that are not in Personal yet. */
CREATE OR REPLACE FUNCTION public.team_booking_staff()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_manager_business_id();
BEGIN
  RETURN coalesce((
    SELECT jsonb_agg(jsonb_build_object('id', s.id, 'name', s.name) ORDER BY s.name)
    FROM public.specialists s
    WHERE s.business_id = v_business_id
      AND coalesce(s.is_active, true)
      AND btrim(coalesce(s.name, '')) <> ''
      AND NOT EXISTS (
        SELECT 1 FROM public.team_employees e
        WHERE e.business_id = v_business_id
          AND (e.specialist_id = s.id OR lower(btrim(e.full_name)) = lower(btrim(s.name)))
      )
  ), '[]'::jsonb);
END;
$$;

/** Adds the chosen booking specialists to Personal (name only; details follow in the popup). */
CREATE OR REPLACE FUNCTION public.team_import_specialists(p_ids uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.team_manager_business_id();
  v_count integer;
BEGIN
  IF p_ids IS NULL OR cardinality(p_ids) = 0 OR cardinality(p_ids) > 100 THEN
    RAISE EXCEPTION 'Choose 1 to 100 people' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.team_employees (business_id, full_name, specialist_id)
  SELECT v_business_id, left(btrim(s.name), 120), s.id
  FROM public.specialists s
  WHERE s.id = ANY (p_ids)
    AND s.business_id = v_business_id
    AND btrim(coalesce(s.name, '')) <> ''
    AND NOT EXISTS (SELECT 1 FROM public.team_employees e WHERE e.specialist_id = s.id)
  ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

/** Removes the record and returns the storage path (the app deletes the file). Kept documents refuse. */
CREATE OR REPLACE FUNCTION public.team_delete_document(p_id uuid)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_row public.team_documents;
  v_archived timestamptz;
BEGIN
  SELECT * INTO v_row FROM public.team_documents WHERE id = p_id;
  IF v_row.id IS NULL THEN RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002'; END IF;
  PERFORM private.team_employee_access(v_row.employee_id, true);
  SELECT e.archived_at INTO v_archived FROM public.team_employees e WHERE e.id = v_row.employee_id;
  IF NOT (
    v_row.uploaded_at > now() - interval '24 hours'
    OR (v_archived IS NOT NULL AND (v_row.keep_until IS NULL OR v_row.keep_until < current_date))
  ) THEN
    RAISE EXCEPTION 'Document must be kept' USING ERRCODE = '42501';
  END IF;
  DELETE FROM public.team_documents WHERE id = p_id;
  RETURN v_row.file_path;
END;
$$;

/** A stored file may only be removed after its record is gone (team_delete_document checked the rules). */
DROP POLICY IF EXISTS "Team managers delete files" ON storage.objects;
CREATE POLICY "Team managers delete files" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'team-documents' AND private.team_can_use_file(name)
    AND NOT EXISTS (SELECT 1 FROM public.team_documents d WHERE d.file_path = name)
  );

REVOKE ALL ON FUNCTION public.team_booking_staff(), public.team_import_specialists(uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_booking_staff(), public.team_import_specialists(uuid[]) TO authenticated;

NOTIFY pgrst, 'reload schema';

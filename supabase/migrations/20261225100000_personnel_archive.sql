-- Personal becomes a document archive per person, filed by year (2026, 2025, ...).
-- No link to the booking calendar: the staff in the calendar and the people here stay apart.
-- Time records already in the database are kept untouched (retention), they are just no longer shown.

ALTER TABLE public.team_documents
  ADD COLUMN IF NOT EXISTS doc_year smallint CHECK (doc_year IS NULL OR doc_year BETWEEN 1950 AND 2100);
UPDATE public.team_documents SET doc_year = extract(year FROM uploaded_at)::smallint WHERE doc_year IS NULL;
ALTER TABLE public.team_documents ALTER COLUMN doc_year SET NOT NULL;

-- Cut every link between Personal and the calendar staff.
UPDATE public.team_employees SET specialist_id = NULL WHERE specialist_id IS NOT NULL;

DROP FUNCTION IF EXISTS public.team_add_document(uuid, text, text, text, integer, date);

/** Registers a file the manager just uploaded to <business>/<employee>/..., filed under a year. */
CREATE OR REPLACE FUNCTION public.team_add_document(
  p_employee_id uuid, p_kind text, p_path text, p_file_name text, p_size integer, p_keep_until date, p_year integer DEFAULT NULL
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
  INSERT INTO public.team_documents (business_id, employee_id, kind, file_path, file_name, size_bytes, keep_until, doc_year)
  VALUES (v_business_id, p_employee_id, p_kind, p_path, btrim(p_file_name), p_size, p_keep_until,
          COALESCE(p_year, extract(year FROM now())::integer)::smallint)
  RETURNING * INTO v_row;
  RETURN to_jsonb(v_row) - 'business_id' - 'uploaded_by';
END;
$$;

/** Files a document under another year (e.g. a 2025 contract uploaded in 2026). */
CREATE OR REPLACE FUNCTION public.team_set_document_year(p_id uuid, p_year integer)
RETURNS jsonb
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
  UPDATE public.team_documents SET doc_year = p_year::smallint WHERE id = p_id RETURNING * INTO v_row;
  RETURN to_jsonb(v_row) - 'business_id' - 'uploaded_by';
END;
$$;

REVOKE ALL ON FUNCTION public.team_add_document(uuid, text, text, text, integer, date, integer), public.team_set_document_year(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.team_add_document(uuid, text, text, text, integer, date, integer), public.team_set_document_year(uuid, integer) TO authenticated;

NOTIFY pgrst, 'reload schema';

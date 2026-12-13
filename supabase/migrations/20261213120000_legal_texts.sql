/*
  Rechtstexte app (2026-12-13).

  Shops fill a short form (legal_profiles.answers) and get German legal texts generated
  from conservative templates in the app (src/lib/legal). Every saved text is a new,
  never-changed row in legal_documents (version 1, 2, 3 ...), so the history stays.
  At most one version per shop and kind is published: that one is shown on the shop's
  public booking page (footer links) and under its public address /rechtliches/<kind>.

  Access:
  - The shop's admins (and agency staff working in the shop via x-zenno-business, which
    get_admin_business_id() honours) read and write their own profile, read all versions.
  - Everyone may read published texts (they are public by nature); drafts stay private.
  - Versions are written and published only through the RPCs below (owner/admin rights).
*/

CREATE TABLE IF NOT EXISTS public.legal_profiles (
  business_id uuid PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
  answers jsonb NOT NULL DEFAULT '{}'::jsonb
    CHECK (jsonb_typeof(answers) = 'object' AND pg_column_size(answers) < 20000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid DEFAULT auth.uid()
);

CREATE TABLE IF NOT EXISTS public.legal_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id uuid NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('impressum', 'datenschutz', 'agb', 'widerruf')),
  version integer NOT NULL CHECK (version > 0),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 100000),
  source text NOT NULL DEFAULT 'template' CHECK (source IN ('template', 'edited')),
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid DEFAULT auth.uid(),
  UNIQUE (business_id, kind, version)
);

CREATE UNIQUE INDEX IF NOT EXISTS legal_documents_one_published
  ON public.legal_documents (business_id, kind) WHERE is_published;

ALTER TABLE public.legal_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins manage their shop's legal profile" ON public.legal_profiles;
CREATE POLICY "Admins manage their shop's legal profile" ON public.legal_profiles
  FOR ALL TO authenticated
  USING (business_id = public.get_admin_business_id())
  WITH CHECK (business_id = public.get_admin_business_id());

DROP POLICY IF EXISTS "Admins read their shop's legal texts" ON public.legal_documents;
CREATE POLICY "Admins read their shop's legal texts" ON public.legal_documents
  FOR SELECT TO authenticated
  USING (business_id = public.get_admin_business_id());

DROP POLICY IF EXISTS "Everyone reads published legal texts" ON public.legal_documents;
CREATE POLICY "Everyone reads published legal texts" ON public.legal_documents
  FOR SELECT TO anon, authenticated
  USING (is_published);

REVOKE ALL ON public.legal_profiles FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON public.legal_profiles TO authenticated;

REVOKE ALL ON public.legal_documents FROM anon, authenticated;
-- Visitors only need the public columns (no author ids).
GRANT SELECT (business_id, kind, version, body, is_published, published_at) ON public.legal_documents TO anon;
GRANT SELECT ON public.legal_documents TO authenticated;

/** The open shop, if this login may run it (owner/admin or its agency); raises otherwise. */
CREATE OR REPLACE FUNCTION private.legal_admin_business_id()
RETURNS uuid
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := public.get_admin_business_id();
BEGIN
  IF v_business_id IS NULL OR NOT private.is_business_admin(v_business_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN v_business_id;
END;
$$;
REVOKE ALL ON FUNCTION private.legal_admin_business_id() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.legal_admin_business_id() TO authenticated;

/** Unpublishes the shop's current version of a kind (the public page then shows nothing). */
CREATE OR REPLACE FUNCTION public.unpublish_legal_document(p_kind text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.legal_admin_business_id();
BEGIN
  UPDATE public.legal_documents
  SET is_published = false
  WHERE business_id = v_business_id AND kind = p_kind AND is_published;
END;
$$;

/** Publishes one existing version of a kind (and unpublishes the one before). */
CREATE OR REPLACE FUNCTION public.publish_legal_document(p_kind text, p_version integer)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.legal_admin_business_id();
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.legal_documents d
    WHERE d.business_id = v_business_id AND d.kind = p_kind AND d.version = p_version
  ) THEN
    RAISE EXCEPTION 'Version not found' USING ERRCODE = '22023';
  END IF;

  UPDATE public.legal_documents
  SET is_published = false
  WHERE business_id = v_business_id AND kind = p_kind AND is_published AND version <> p_version;

  UPDATE public.legal_documents
  SET is_published = true, published_at = now()
  WHERE business_id = v_business_id AND kind = p_kind AND version = p_version;
END;
$$;

/**
 * Saves a text as the next version of its kind; with p_publish it goes live at once.
 * Returns the new version number.
 */
CREATE OR REPLACE FUNCTION public.save_legal_document(p_kind text, p_body text, p_source text, p_publish boolean)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_business_id uuid := private.legal_admin_business_id();
  v_version integer;
BEGIN
  IF p_kind IS NULL OR p_kind NOT IN ('impressum', 'datenschutz', 'agb', 'widerruf') THEN
    RAISE EXCEPTION 'Unknown legal text' USING ERRCODE = '22023';
  END IF;
  IF p_body IS NULL OR char_length(btrim(p_body)) = 0 OR char_length(p_body) > 100000 THEN
    RAISE EXCEPTION 'Text is empty or too long' USING ERRCODE = '22023';
  END IF;

  -- One writer at a time per shop and kind, so version numbers never collide.
  PERFORM pg_advisory_xact_lock(hashtext(v_business_id::text || ':' || p_kind));

  SELECT coalesce(max(d.version), 0) + 1 INTO v_version
  FROM public.legal_documents d
  WHERE d.business_id = v_business_id AND d.kind = p_kind;

  INSERT INTO public.legal_documents (business_id, kind, version, body, source)
  VALUES (v_business_id, p_kind, v_version, p_body,
          CASE WHEN p_source = 'edited' THEN 'edited' ELSE 'template' END);

  IF coalesce(p_publish, false) THEN
    PERFORM public.publish_legal_document(p_kind, v_version);
  END IF;

  RETURN v_version;
END;
$$;

REVOKE ALL ON FUNCTION public.save_legal_document(text, text, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_legal_document(text, text, text, boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.publish_legal_document(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.publish_legal_document(text, integer) TO authenticated;
REVOKE ALL ON FUNCTION public.unpublish_legal_document(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.unpublish_legal_document(text) TO authenticated;

NOTIFY pgrst, 'reload schema';

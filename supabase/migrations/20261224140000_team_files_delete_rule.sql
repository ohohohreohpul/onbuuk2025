-- The delete rule for team-documents read team_documents directly, which logged-in users
-- may not select (everything goes through functions), so every delete failed.
-- Check it with a definer helper instead.
CREATE OR REPLACE FUNCTION private.team_file_is_registered(p_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$ SELECT EXISTS (SELECT 1 FROM public.team_documents d WHERE d.file_path = p_name); $$;

REVOKE ALL ON FUNCTION private.team_file_is_registered(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION private.team_file_is_registered(text) TO authenticated;

DROP POLICY IF EXISTS "Team managers delete files" ON storage.objects;
CREATE POLICY "Team managers delete files" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'team-documents'
         AND private.team_can_use_file(name)
         AND NOT private.team_file_is_registered(name));

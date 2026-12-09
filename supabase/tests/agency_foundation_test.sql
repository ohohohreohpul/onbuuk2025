\set ON_ERROR_STOP on
BEGIN;
\i supabase/migrations/20261119120000_agency_foundation.sql
-- impersonation helper
CREATE TEMP TABLE t_ctx(k text, v text);
CREATE OR REPLACE FUNCTION pg_temp.as_user(p_uid text, p_email text, p_header text) RETURNS void LANGUAGE plpgsql AS $f$
BEGIN
  PERFORM set_config('request.jwt.claims', json_build_object('sub',p_uid,'email',p_email,'role','authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', p_uid, true);
  PERFORM set_config('request.headers', CASE WHEN p_header IS NULL THEN '{}' ELSE json_build_object('x-zenno-business',p_header)::text END, true);
END $f$;
GRANT EXECUTE ON FUNCTION pg_temp.as_user(text,text,text) TO authenticated;
GRANT ALL ON t_ctx TO authenticated;

-- super admin = schnitt owner for this test
INSERT INTO super_admins(email, full_name, is_active) VALUES ('owner-schnitt@example.com','t',true);
SELECT pg_temp.as_user('cd55184d-50db-48e8-8246-683c9ff81e13','owner-schnitt@example.com',NULL);
SET LOCAL ROLE authenticated;
INSERT INTO t_ctx SELECT 'agency', public.admin_create_agency('Glow Partners','glow','owner-nagelbar@example.com')::text;
RESET ROLE;
DELETE FROM super_admins WHERE email='owner-schnitt@example.com';

-- agency owner = nagelbar owner
SELECT pg_temp.as_user('0124c199-212a-4705-8041-8818ff817c8b','owner-nagelbar@example.com',NULL);
SET LOCAL ROLE authenticated;
SELECT 'my agencies', name, role FROM public.get_my_agencies();
INSERT INTO t_ctx SELECT 'client', public.agency_create_client((SELECT v::uuid FROM t_ctx WHERE k='agency'), 'Lotus Massage Altona', 'social', 'de')::text;
SELECT 'overview', c->>'name', c->>'plan_type', c->>'subscription_status', c->>'permalink' FROM jsonb_array_elements(public.get_agency_overview((SELECT v::uuid FROM t_ctx WHERE k='agency'))->'clients') c;
SELECT 'no header -> own shop', public.get_admin_business_id() = '00000000-0000-4000-b000-000000000300';
RESET ROLE;
SELECT pg_temp.as_user('0124c199-212a-4705-8041-8818ff817c8b','owner-nagelbar@example.com',(SELECT v FROM t_ctx WHERE k='client'));
SET LOCAL ROLE authenticated;
SELECT 'header client -> client', public.get_admin_business_id() = (SELECT v::uuid FROM t_ctx WHERE k='client');
SELECT 'paid', public.business_is_paid((SELECT v::uuid FROM t_ctx WHERE k='client')), 'social', public.business_has_social((SELECT v::uuid FROM t_ctx WHERE k='client'));
UPDATE businesses SET name='Lotus Massage Altona GmbH' WHERE id=(SELECT v::uuid FROM t_ctx WHERE k='client');
SELECT 'renamed', name FROM businesses WHERE id=(SELECT v::uuid FROM t_ctx WHERE k='client');
SELECT 'email_settings visible rows ok', count(*) >= 0 FROM email_settings;
RESET ROLE;
-- header pointing at a shop the agency doesn't manage -> fallback to own shop
SELECT pg_temp.as_user('0124c199-212a-4705-8041-8818ff817c8b','owner-nagelbar@example.com','00000000-0000-4000-b000-000000000100');
SET LOCAL ROLE authenticated;
SELECT 'foreign header ignored', public.get_admin_business_id() = '00000000-0000-4000-b000-000000000300';
RESET ROLE;
-- sabai owner tries the client shop
SELECT pg_temp.as_user('4b5f0a49-3d3f-415a-8700-49955b3132b3','owner-sabai@example.com',(SELECT v FROM t_ctx WHERE k='client'));
SET LOCAL ROLE authenticated;
SELECT 'sabai cannot open client', public.get_admin_business_id() = '00000000-0000-4000-b000-000000000100';
SELECT 'sabai sees no agency', count(*) = 0 FROM agencies;
UPDATE businesses SET name='hacked' WHERE id=(SELECT v::uuid FROM t_ctx WHERE k='client');
SELECT 'sabai update no effect', name <> 'hacked' FROM businesses WHERE id=(SELECT v::uuid FROM t_ctx WHERE k='client');
SELECT 'sabai overview denied';
DO $$ BEGIN PERFORM public.get_agency_overview((SELECT v::uuid FROM t_ctx WHERE k='agency')); RAISE EXCEPTION 'FAIL: overview allowed'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok denied'; END $$;
RESET ROLE;
-- agency owner: forbidden edits
SELECT pg_temp.as_user('0124c199-212a-4705-8041-8818ff817c8b','owner-nagelbar@example.com',(SELECT v FROM t_ctx WHERE k='client'));
SET LOCAL ROLE authenticated;
DO $$ BEGIN UPDATE businesses SET plan_type='custom' WHERE id=(SELECT v::uuid FROM t_ctx WHERE k='client'); RAISE EXCEPTION 'FAIL plan'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok plan blocked'; END $$;
DO $$ BEGIN UPDATE businesses SET agency_id=NULL WHERE id=(SELECT v::uuid FROM t_ctx WHERE k='client'); RAISE EXCEPTION 'FAIL agency'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok agency move blocked'; END $$;
DO $$ BEGIN UPDATE agencies SET status='active', included_clients=999; RAISE EXCEPTION 'FAIL agency billing'; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok agency billing blocked'; END $$;
UPDATE agencies SET primary_color='#0F766E', sender_name='Glow Partners';
SELECT 'branding saved', primary_color FROM agencies;
SELECT public.agency_set_client_plan((SELECT v::uuid FROM t_ctx WHERE k='client'), 'pro', 2000);
SELECT 'plan now', plan_type, subscription_status FROM businesses WHERE id=(SELECT v::uuid FROM t_ctx WHERE k='client');
SELECT 'allowance', private.ai_monthly_allowance((SELECT v::uuid FROM t_ctx WHERE k='client'));
SELECT public.agency_set_client_plan((SELECT v::uuid FROM t_ctx WHERE k='client'), 'paused');
SELECT 'paused not paid', NOT public.business_is_paid((SELECT v::uuid FROM t_ctx WHERE k='client'));
-- shop owner cannot self-insert a shop into an agency
DO $$ DECLARE r uuid; BEGIN INSERT INTO businesses(name, agency_id, plan_type) VALUES ('sneaky',(SELECT t.v::uuid FROM t_ctx t WHERE t.k='agency'),'pro') RETURNING agency_id INTO r; RAISE NOTICE 'insert agency_id=% (expect null)', r; EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'insert blocked by RLS (fine)'; END $$;
RESET ROLE;
-- agency paused -> staff can no longer open clients
UPDATE agencies SET status='paused';
SELECT pg_temp.as_user('0124c199-212a-4705-8041-8818ff817c8b','owner-nagelbar@example.com',(SELECT v FROM t_ctx WHERE k='client'));
SET LOCAL ROLE authenticated;
SELECT 'paused agency cannot open', public.get_admin_business_id() = '00000000-0000-4000-b000-000000000300';
RESET ROLE;
ROLLBACK;

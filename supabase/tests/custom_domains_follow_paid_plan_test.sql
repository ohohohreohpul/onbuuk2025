-- Run against STAGING only; everything is rolled back.
--   grep -vE "^(BEGIN|COMMIT);$" supabase/migrations/20261130090000_custom_domains_follow_paid_plan.sql > supabase/tests/.migration_under_test.sql
--   psql "$STAGING_DB_URL" -f supabase/tests/custom_domains_follow_paid_plan_test.sql
\set ON_ERROR_STOP on
BEGIN;
CREATE TEMP TABLE t_shop AS
  SELECT id, permalink FROM public.businesses WHERE is_active ORDER BY created_at LIMIT 1;

-- A shop that just paid through Stripe: plan set, flag never turned on.
UPDATE public.businesses SET plan_type = 'pro', subscription_status = 'active', custom_domain_enabled = false
 WHERE id = (SELECT id FROM t_shop);
INSERT INTO public.custom_domains (business_id, domain, status, is_primary)
  SELECT id, 'booking.paid-test-shop.de', 'verified', true FROM t_shop;

SELECT 'before fix (bug, expect f): paid shop domain resolves', count(*) = 1 AS ok FROM public.resolve_tenant('booking.paid-test-shop.de');

\o /dev/null
\i supabase/tests/.migration_under_test.sql
\o

SELECT 'paid shop domain resolves', count(*) = 1 AS ok FROM public.resolve_tenant('booking.paid-test-shop.de');
SELECT 'primary is the custom domain', primary_host = 'booking.paid-test-shop.de' AND is_primary_host AS ok
  FROM public.resolve_tenant('booking.paid-test-shop.de');

UPDATE public.businesses SET subscription_status = 'canceled' WHERE id = (SELECT id FROM t_shop);
SELECT 'unpaid shop domain no longer resolves', count(*) = 0 AS ok FROM public.resolve_tenant('booking.paid-test-shop.de');
SELECT 'unpaid shop falls back to its subdomain', r.primary_host = t.permalink || '.' || split_part(r.primary_host, '.', 2) || '.' || split_part(r.primary_host, '.', 3) AS ok
  FROM t_shop t, public.resolve_tenant(t.permalink || '.' ||
    (SELECT host FROM public.platform_hosts WHERE purpose = 'shop_base' AND is_primary LIMIT 1)) r;
ROLLBACK;

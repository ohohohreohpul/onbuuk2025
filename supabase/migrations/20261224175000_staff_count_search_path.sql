-- update_business_staff_count used unqualified table names without its own search_path, so it
-- failed when called from functions with an empty search_path (e.g. team_make_bookable).
ALTER FUNCTION public.update_business_staff_count() SET search_path = public;

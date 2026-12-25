/*
  Demo studio for Apple App Review and App Store screenshots (RERD app).
  Fictional studio "Studio Mila" under the RERD agency, flagged is_internal_test so it never
  appears in public search. Fictional customers on example.com (reserved, never delivered).

  No emails: owner notifications and reminders are off, and bookings are inserted with
  channel 'import' (which queues nothing when reminders are off), then given a display channel.

  The owner row has no login yet. The login (appreview@rerd.io) is created in the Supabase
  dashboard (Authentication -> Add user, auto-confirm) by a person who chooses the password;
  private.link_admin_rows_to_login() then links it to this owner row.

  Idempotent: does nothing if the studio already exists.
*/
DO $$
DECLARE
  v_agency uuid := (SELECT id FROM public.agencies WHERE slug = 'rerd');
  v_biz uuid := '00000000-0000-4000-a000-0000000a9900';
  v_staff uuid[] := ARRAY['00000000-0000-4000-a000-0000000a9911', '00000000-0000-4000-a000-0000000a9912', '00000000-0000-4000-a000-0000000a9913']::uuid[];
  v_svc uuid[] := ARRAY['00000000-0000-4000-a000-0000000a9921', '00000000-0000-4000-a000-0000000a9922', '00000000-0000-4000-a000-0000000a9923',
                        '00000000-0000-4000-a000-0000000a9924', '00000000-0000-4000-a000-0000000a9925', '00000000-0000-4000-a000-0000000a9926']::uuid[];
  v_dur uuid[] := ARRAY['00000000-0000-4000-a000-0000000a9931', '00000000-0000-4000-a000-0000000a9932', '00000000-0000-4000-a000-0000000a9933',
                        '00000000-0000-4000-a000-0000000a9934', '00000000-0000-4000-a000-0000000a9935', '00000000-0000-4000-a000-0000000a9936']::uuid[];
  v_minutes int[] := ARRAY[60, 30, 75, 60, 45, 60];
  v_price int[] := ARRAY[6900, 3900, 8900, 7900, 5500, 7500];
  v_names text[] := ARRAY['Anna Krüger', 'Lena Hoffmann', 'Sophie Wagner', 'Marie Schulz', 'Laura Becker', 'Julia Neumann',
                          'Hannah Richter', 'Lea Fischer', 'Clara Wolf', 'Emma Schröder', 'Mia Zimmermann', 'Nina Hartmann',
                          'Paula Lange', 'Sarah Krause', 'Katharina Meier', 'Jonas Weber', 'Felix Braun', 'Lukas Schmitt',
                          'David Koch', 'Tim Bauer', 'Max Lehmann', 'Ben Walter', 'Elias Peters', 'Noah König'];
  v_slots time[] := ARRAY['10:00', '11:30', '13:30', '15:00', '16:30']::time[];
  v_channels text[] := ARRAY['referral', 'direct', 'admin', 'search', 'referral', 'social'];
  v_day date;
  v_offset int;
  v_s int;
  v_k int;
  v_n int := 0;
  v_svc_i int;
  v_cust int;
  v_status text;
  v_pay text;
  v_today date := (now() AT TIME ZONE 'Europe/Berlin')::date;
BEGIN
  IF v_agency IS NULL THEN RAISE EXCEPTION 'RERD agency not found'; END IF;
  IF EXISTS (SELECT 1 FROM public.businesses WHERE id = v_biz) THEN
    RAISE NOTICE 'Demo studio already exists'; RETURN;
  END IF;

  PERFORM set_config('zenno.billing_rpc', 'on', true);
  INSERT INTO public.businesses (id, name, permalink, plan_type, subscription_status, plan_required, is_active, language,
                                 profile_completed, agency_id, business_type, vertical, city, is_internal_test,
                                 notify_owner_bookings, send_booking_reminders, booking_confirmation_mode)
  VALUES (v_biz, 'Studio Mila', 'studio-mila-demo', 'social', 'active', false, true, 'de',
          true, v_agency, 'wellness_center', 'wellness', 'Hamburg', true, false, false, 'auto');
  PERFORM set_config('zenno.billing_rpc', 'off', true);
  PERFORM private.ensure_client_profile(v_biz);

  INSERT INTO public.admin_users (email, full_name, role, is_owner, is_active, business_id, ui_language)
  VALUES ('appreview@rerd.io', 'Mila Sommer', 'owner', true, true, v_biz, 'de');

  INSERT INTO public.specialists (id, business_id, name, bio, is_active) VALUES
    (v_staff[1], v_biz, 'Mila', 'Inhaberin, Massage und Gesicht', true),
    (v_staff[2], v_biz, 'Jonas', 'Sportmassage', true),
    (v_staff[3], v_biz, 'Aylin', 'Kosmetik und Wellness', true);

  INSERT INTO public.services (id, business_id, name, description, category, display_order) VALUES
    (v_svc[1], v_biz, 'Klassische Massage', 'Ganzkörpermassage zum Entspannen', 'Massage', 1),
    (v_svc[2], v_biz, 'Rücken & Nacken', 'Gezielte Massage für Rücken und Nacken', 'Massage', 2),
    (v_svc[3], v_biz, 'Hot-Stone-Massage', 'Massage mit warmen Basaltsteinen', 'Massage', 3),
    (v_svc[4], v_biz, 'Gesichtsbehandlung', 'Reinigung, Peeling und Maske', 'Gesicht', 4),
    (v_svc[5], v_biz, 'Fußreflexzonen', 'Reflexzonenmassage der Füße', 'Massage', 5),
    (v_svc[6], v_biz, 'Aromaöl-Massage', 'Sanfte Massage mit ätherischen Ölen', 'Massage', 6);

  FOR v_k IN 1..6 LOOP
    INSERT INTO public.service_durations (id, business_id, service_id, duration_minutes, price_cents)
    VALUES (v_dur[v_k], v_biz, v_svc[v_k], v_minutes[v_k], v_price[v_k]);
  END LOOP;

  INSERT INTO public.specialist_services (specialist_id, service_id, business_id)
  SELECT st, sv, v_biz FROM unnest(v_staff) st CROSS JOIN unnest(v_svc) sv;

  INSERT INTO public.working_hours (business_id, specialist_id, day_of_week, start_time, end_time, is_available)
  SELECT v_biz, st, d, '09:00', '19:00', d BETWEEN 1 AND 6 FROM unnest(v_staff) st CROSS JOIN generate_series(0, 6) d;

  -- Five weeks back, ten days ahead, Monday to Saturday; each staff member gets 1 to 4 of the five slots.
  FOR v_offset IN -35..10 LOOP
    v_day := v_today + v_offset;
    CONTINUE WHEN extract(dow FROM v_day) = 0;
    FOR v_s IN 1..3 LOOP
      FOR v_k IN 1..5 LOOP
        CONTINUE WHEN ((v_offset * 7 + v_s * 3 + v_k * 5) % 9) >= 4 + (v_s % 2);  -- deterministic gaps
        v_n := v_n + 1;
        v_svc_i := 1 + ((v_n * 5 + v_s) % 6);
        v_cust := 1 + ((v_n * 7 + v_offset * 3 + 100) % 24);
        IF v_offset < 0 THEN
          v_status := CASE WHEN v_n % 23 = 0 THEN 'cancelled' WHEN v_offset >= -3 AND v_n % 11 = 0 THEN 'confirmed' ELSE 'completed' END;
          v_pay := CASE WHEN v_status = 'completed' THEN 'completed' ELSE 'pending' END;
        ELSE
          v_status := CASE WHEN v_offset BETWEEN 1 AND 4 AND v_n % 13 = 0 THEN 'pending' ELSE 'confirmed' END;
          v_pay := 'pending';
        END IF;
        INSERT INTO public.bookings (business_id, service_id, duration_id, specialist_id, booking_date, start_time,
                                     customer_name, customer_email, customer_phone, status, payment_status, payment_method,
                                     total_duration_minutes, total_price_cents, final_amount_cents, channel)
        VALUES (v_biz, v_svc[v_svc_i], v_dur[v_svc_i], v_staff[v_s], v_day, v_slots[v_k],
                v_names[v_cust],
                lower(translate(replace(v_names[v_cust], ' ', '.'), 'äöüß', 'aous')) || '@example.com',
                '+49 40 5550' || lpad(v_cust::text, 3, '0'),
                v_status, v_pay, CASE WHEN v_pay = 'completed' THEN 'in_person' END,
                v_minutes[v_svc_i], v_price[v_svc_i], v_price[v_svc_i], 'import');
      END LOOP;
    END LOOP;
  END LOOP;

  -- Display channel for the dashboard's "where bookings come from" (no status change, so no notification).
  UPDATE public.bookings b
     SET channel = v_channels[1 + (abs(hashtext(b.id::text)) % 6)]
   WHERE b.business_id = v_biz;

  RAISE NOTICE 'Demo studio created with % bookings', v_n;
END;
$$;

-- Euro and Berlin time (a new shop starts with USD and UTC).
UPDATE public.site_settings SET value = CASE key WHEN 'currency' THEN 'EUR' ELSE 'Europe/Berlin' END
WHERE business_id = '00000000-0000-4000-a000-0000000a9900' AND key IN ('currency', 'timezone');

-- Realistic statuses. The inserts above run without an admin session, so they all land as pending;
-- this sets them with triggers off, so no confirmation emails are queued.
BEGIN;
SET LOCAL session_replication_role = replica;
WITH t AS (SELECT (now() AT TIME ZONE 'Europe/Berlin')::date d)
UPDATE public.bookings b SET
  status = CASE
    WHEN b.booking_date < t.d AND abs(hashtext(b.id::text)) % 23 = 0 THEN 'cancelled'
    WHEN b.booking_date < t.d AND b.booking_date >= t.d - 3 AND abs(hashtext(b.id::text)) % 9 = 0 THEN 'confirmed'
    WHEN b.booking_date < t.d THEN 'completed'
    WHEN b.booking_date BETWEEN t.d + 1 AND t.d + 4 AND abs(hashtext(b.id::text)) % 10 = 0 THEN 'pending'
    ELSE 'confirmed' END,
  payment_status = CASE WHEN b.booking_date < t.d AND NOT (abs(hashtext(b.id::text)) % 23 = 0)
                         AND NOT (b.booking_date >= t.d - 3 AND abs(hashtext(b.id::text)) % 9 = 0)
                        THEN 'completed' ELSE 'pending' END,
  payment_method = CASE WHEN b.booking_date < t.d AND NOT (abs(hashtext(b.id::text)) % 23 = 0)
                         AND NOT (b.booking_date >= t.d - 3 AND abs(hashtext(b.id::text)) % 9 = 0)
                        THEN 'in_person' ELSE NULL END
FROM t
WHERE b.business_id = '00000000-0000-4000-a000-0000000a9900';
COMMIT;

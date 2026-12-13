/*
  Agency back office, phase 2, part 2 (2026-12-13): issuing, reading, status,
  sending and the daily run for agency invoices. Tables, the immutability guard,
  helpers and the invoice details (seller) RPCs are in 20261213160000_agency_billing.sql.
*/

-- 5. Issuing ------------------------------------------------------------------------------------
/**
  Issues one invoice for a customer and period from the current customer record and
  seller details. Callers check access and whether the period is due.
*/
CREATE OR REPLACE FUNCTION private.issue_agency_invoice(
  p_business_id uuid,
  p_period_start date,
  p_issue_date date,
  p_created_by uuid,
  p_replaces uuid DEFAULT NULL
)
RETURNS public.agency_invoices
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_profile public.agency_client_profiles;
  v_shop_name text;
  v_settings public.agency_invoice_settings;
  v_period_end date := (p_period_start + interval '1 month' - interval '1 day')::date;
  v_period_label text;
  v_with_setup boolean;
  v_items jsonb;
  v_vat_bps integer;
  v_net bigint;
  v_vat bigint;
  v_year integer := extract(year FROM p_issue_date)::integer;
  v_invoice public.agency_invoices;
BEGIN
  SELECT * INTO v_profile FROM public.agency_client_profiles WHERE business_id = p_business_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This customer has no customer record yet.' USING ERRCODE = '22023';
  END IF;
  SELECT b.name INTO v_shop_name FROM public.businesses b
  WHERE b.id = p_business_id AND b.agency_id = v_profile.agency_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'This shop is not managed by the agency.' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_settings FROM public.agency_invoice_settings WHERE agency_id = v_profile.agency_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Please fill in your invoice details first.' USING ERRCODE = 'P0001', HINT = 'invoice_settings_missing';
  END IF;
  IF v_profile.monthly_fee_cents <= 0 THEN
    RAISE EXCEPTION 'This customer has no monthly fee.' USING ERRCODE = '22023';
  END IF;

  v_period_label := to_char(p_period_start, 'DD.MM.YYYY') || ' – ' || to_char(v_period_end, 'DD.MM.YYYY');
  v_items := jsonb_build_array(jsonb_build_object(
    'kind', 'monthly',
    'description', CASE WHEN v_profile.package_name IS NULL
      THEN 'Monatsgebühr ' || v_period_label
      ELSE 'Paket ' || v_profile.package_name || ', Monatsgebühr ' || v_period_label END,
    'quantity', 1,
    'unit_net_cents', v_profile.monthly_fee_cents
  ));
  v_net := v_profile.monthly_fee_cents;

  v_with_setup := v_profile.setup_fee_cents > 0 AND NOT EXISTS (
    SELECT 1 FROM public.agency_invoices i
    WHERE i.business_id = p_business_id AND i.includes_setup AND i.status <> 'cancelled'
  );
  IF v_with_setup THEN
    v_items := v_items || jsonb_build_array(jsonb_build_object(
      'kind', 'setup', 'description', 'Einmalige Einrichtungsgebühr', 'quantity', 1,
      'unit_net_cents', v_profile.setup_fee_cents
    ));
    v_net := v_net + v_profile.setup_fee_cents;
  END IF;

  -- Kleinunternehmer (§ 19 UStG): no VAT. Otherwise VAT on the net total, rounded half up (invoiceTotals in the app).
  v_vat_bps := CASE WHEN v_settings.is_small_business THEN 0 ELSE v_settings.vat_rate_bps END;
  v_vat := round((v_net * v_vat_bps)::numeric / 10000)::bigint;

  INSERT INTO public.agency_invoices (
    agency_id, business_id, invoice_number, issue_date, period_start, period_end, due_date,
    items, includes_setup, vat_bps, is_small_business, net_cents, vat_cents, gross_cents,
    seller, buyer, replaces_invoice_id, created_by
  ) VALUES (
    v_profile.agency_id, p_business_id,
    private.format_invoice_number(v_settings.number_prefix, v_year, private.next_invoice_number(v_profile.agency_id, v_year)),
    p_issue_date, p_period_start, v_period_end, p_issue_date + v_settings.payment_term_days,
    v_items, v_with_setup, v_vat_bps, v_settings.is_small_business, v_net, v_vat, v_net + v_vat,
    jsonb_strip_nulls(jsonb_build_object(
      'name', v_settings.legal_name, 'street', v_settings.street, 'zip', v_settings.zip, 'city', v_settings.city,
      'country', 'DE', 'tax_number', v_settings.tax_number, 'vat_id', v_settings.vat_id,
      'email', v_settings.email, 'phone', v_settings.phone,
      'iban', v_settings.iban, 'bic', v_settings.bic, 'bank_name', v_settings.bank_name
    )),
    jsonb_strip_nulls(jsonb_build_object(
      'company', v_shop_name, 'contact', v_profile.owner_name,
      'street', v_profile.street, 'zip', v_profile.zip, 'city', v_profile.city, 'country', v_profile.country,
      'vat_id', v_profile.vat_id, 'tax_number', v_profile.tax_number, 'email', v_profile.email,
      'customer_number', private.format_customer_number(v_profile.customer_number)
    )),
    p_replaces, p_created_by
  )
  RETURNING * INTO v_invoice;
  RETURN v_invoice;
END;
$$;
REVOKE ALL ON FUNCTION private.issue_agency_invoice(uuid, date, date, uuid, uuid) FROM PUBLIC;

/**
  Creates every invoice that is due for one agency on p_today and returns how many.
  Idempotent: a period with any invoice (also a cancelled one) is skipped. Each customer
  runs in its own subtransaction, so one bad record never blocks the others or burns a number.
*/
CREATE OR REPLACE FUNCTION private.create_due_invoices(p_agency_id uuid, p_today date, p_created_by uuid DEFAULT NULL)
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_customer record;
  v_period_start date;
  v_created integer := 0;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.agency_invoice_settings WHERE agency_id = p_agency_id) THEN
    RETURN 0;
  END IF;

  FOR v_customer IN
    SELECT p.business_id, p.billing_day, (p.created_at AT TIME ZONE 'Europe/Berlin')::date AS since
    FROM public.agency_client_profiles p
    JOIN public.businesses b ON b.id = p.business_id AND b.agency_id = p.agency_id
    WHERE p.agency_id = p_agency_id AND p.status = 'active' AND p.monthly_fee_cents > 0
    ORDER BY p.customer_number
  LOOP
    v_period_start := private.billing_period_start(p_today, v_customer.billing_day);
    CONTINUE WHEN v_period_start > p_today OR v_period_start < v_customer.since;
    CONTINUE WHEN EXISTS (
      SELECT 1 FROM public.agency_invoices i
      WHERE i.business_id = v_customer.business_id AND i.period_start = v_period_start
    );
    BEGIN
      PERFORM private.issue_agency_invoice(v_customer.business_id, v_period_start, p_today, p_created_by);
      v_created := v_created + 1;
    EXCEPTION
      WHEN unique_violation THEN
        NULL; -- a parallel run billed this customer a moment ago
      WHEN OTHERS THEN
        RAISE WARNING 'agency billing skipped shop %: %', v_customer.business_id, SQLERRM;
    END;
  END LOOP;
  RETURN v_created;
END;
$$;
REVOKE ALL ON FUNCTION private.create_due_invoices(uuid, date, uuid) FROM PUBLIC;

/** Daily job: bills every agency that can work and has its invoice details. */
CREATE OR REPLACE FUNCTION private.run_agency_billing()
RETURNS integer
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_agency_id uuid;
  v_total integer := 0;
BEGIN
  FOR v_agency_id IN
    SELECT a.id FROM public.agencies a
    JOIN public.agency_invoice_settings s ON s.agency_id = a.id
    WHERE a.status IN ('active', 'past_due')
  LOOP
    BEGIN
      v_total := v_total + private.create_due_invoices(v_agency_id, private.berlin_today());
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'agency billing failed for agency %: %', v_agency_id, SQLERRM;
    END;
  END LOOP;
  RETURN v_total;
END;
$$;
REVOKE ALL ON FUNCTION private.run_agency_billing() FROM PUBLIC;

/** "Bill now" in the portal: same rule as the daily job, for the caller's agency. Returns { created }. */
CREATE OR REPLACE FUNCTION public.agency_run_billing(p_agency_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_agency_member(p_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.agencies WHERE id = p_agency_id AND status IN ('active', 'past_due')) THEN
    RAISE EXCEPTION 'Your agency plan is not active.' USING ERRCODE = 'P0001';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.agency_invoice_settings WHERE agency_id = p_agency_id) THEN
    RAISE EXCEPTION 'Please fill in your invoice details first.' USING ERRCODE = 'P0001', HINT = 'invoice_settings_missing';
  END IF;
  RETURN jsonb_build_object('created', private.create_due_invoices(p_agency_id, private.berlin_today(), auth.uid()));
END;
$$;
REVOKE ALL ON FUNCTION public.agency_run_billing(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_run_billing(uuid) TO authenticated;

-- 6. Reading and status -----------------------------------------------------------------------
CREATE OR REPLACE FUNCTION private.agency_invoice_json(p_invoice public.agency_invoices)
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT to_jsonb(p_invoice) || jsonb_build_object(
    'business_name', coalesce((SELECT b.name FROM public.businesses b WHERE b.id = p_invoice.business_id), p_invoice.buyer ->> 'company')
  );
$$;
REVOKE ALL ON FUNCTION private.agency_invoice_json(public.agency_invoices) FROM PUBLIC;

/** The agency's invoices, newest first (optionally one customer's). */
CREATE OR REPLACE FUNCTION public.agency_list_invoices(p_agency_id uuid, p_business_id uuid DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NOT private.is_agency_member(p_agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN coalesce((
    SELECT jsonb_agg(private.agency_invoice_json(i) ORDER BY i.issued_at DESC, i.invoice_number DESC)
    FROM (
      SELECT * FROM public.agency_invoices x
      WHERE x.agency_id = p_agency_id AND (p_business_id IS NULL OR x.business_id = p_business_id)
      ORDER BY x.issued_at DESC
      LIMIT 1000
    ) i
  ), '[]'::jsonb);
END;
$$;
REVOKE ALL ON FUNCTION public.agency_list_invoices(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_list_invoices(uuid, uuid) TO authenticated;

/**
  sent (also "not paid after all"), paid or cancelled. Any member records payments;
  only the owner cancels. Cancelled invoices keep their number and stay cancelled.
*/
CREATE OR REPLACE FUNCTION public.agency_set_invoice_status(p_invoice_id uuid, p_status text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_invoice public.agency_invoices;
BEGIN
  SELECT * INTO v_invoice FROM public.agency_invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND OR NOT private.is_agency_member(v_invoice.agency_id) THEN
    RAISE EXCEPTION 'Not allowed' USING ERRCODE = '42501';
  END IF;
  IF p_status IS NULL OR p_status NOT IN ('sent', 'paid', 'cancelled') THEN
    RAISE EXCEPTION 'Status must be sent, paid or cancelled.' USING ERRCODE = '22023';
  END IF;
  IF p_status = 'cancelled' AND NOT private.is_agency_member(v_invoice.agency_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Only the agency owner can cancel invoices.' USING ERRCODE = '42501';
  END IF;
  IF v_invoice.status = 'cancelled' THEN
    RAISE EXCEPTION 'This invoice is cancelled.' USING ERRCODE = '22023';
  END IF;

  UPDATE public.agency_invoices SET
    status = p_status,
    paid_at = CASE WHEN p_status = 'paid' THEN coalesce(paid_at, now()) WHEN p_status = 'sent' THEN NULL ELSE paid_at END,
    sent_at = CASE WHEN p_status = 'sent' THEN coalesce(sent_at, now()) ELSE sent_at END,
    cancelled_at = CASE WHEN p_status = 'cancelled' THEN now() ELSE cancelled_at END
  WHERE id = p_invoice_id
  RETURNING * INTO v_invoice;
  RETURN private.agency_invoice_json(v_invoice);
END;
$$;
REVOKE ALL ON FUNCTION public.agency_set_invoice_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_set_invoice_status(uuid, text) TO authenticated;

/** A new invoice (new number, today's date, current prices) for the period of a cancelled one. Owner only. */
CREATE OR REPLACE FUNCTION public.agency_reissue_invoice(p_invoice_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_old public.agency_invoices;
  v_new public.agency_invoices;
BEGIN
  SELECT * INTO v_old FROM public.agency_invoices WHERE id = p_invoice_id;
  IF NOT FOUND OR NOT private.is_agency_member(v_old.agency_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Only the agency owner can issue a new invoice.' USING ERRCODE = '42501';
  END IF;
  IF v_old.status <> 'cancelled' THEN
    RAISE EXCEPTION 'Cancel the invoice first.' USING ERRCODE = '22023';
  END IF;
  IF v_old.business_id IS NULL THEN
    RAISE EXCEPTION 'This shop no longer exists.' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.agency_invoices i
    WHERE i.business_id = v_old.business_id AND i.period_start = v_old.period_start AND i.status <> 'cancelled'
  ) THEN
    RAISE EXCEPTION 'This period already has a valid invoice.' USING ERRCODE = '23505';
  END IF;
  v_new := private.issue_agency_invoice(v_old.business_id, v_old.period_start, private.berlin_today(), auth.uid(), v_old.id);
  RETURN private.agency_invoice_json(v_new);
END;
$$;
REVOKE ALL ON FUNCTION public.agency_reissue_invoice(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.agency_reissue_invoice(uuid) TO authenticated;

-- 7. Sending (edge function send-agency-invoice, service role only) --------------------------------
/**
  What the email needs, after checking that p_user_id is an active member of the
  invoice's agency. Errors are short codes the function maps to messages.
*/
CREATE OR REPLACE FUNCTION public.agency_invoice_email_job(p_invoice_id uuid, p_user_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_invoice public.agency_invoices;
  v_to text;
  v_language text;
BEGIN
  SELECT * INTO v_invoice FROM public.agency_invoices WHERE id = p_invoice_id;
  IF NOT FOUND OR p_user_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.agency_members m
    WHERE m.agency_id = v_invoice.agency_id AND m.auth_user_id = p_user_id AND m.is_active
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  IF v_invoice.status = 'cancelled' THEN
    RAISE EXCEPTION 'invoice_cancelled' USING ERRCODE = 'P0001';
  END IF;

  -- The current customer record wins (a typo fixed after issuing), else the snapshot.
  SELECT p.email INTO v_to FROM public.agency_client_profiles p WHERE p.business_id = v_invoice.business_id;
  v_to := coalesce(v_to, v_invoice.buyer ->> 'email');
  IF v_to IS NULL THEN
    RAISE EXCEPTION 'no_recipient' USING ERRCODE = 'P0001';
  END IF;
  SELECT b.language INTO v_language FROM public.businesses b WHERE b.id = v_invoice.business_id;

  RETURN (
    SELECT jsonb_build_object(
      'invoice_id', v_invoice.id,
      'invoice_number', v_invoice.invoice_number,
      'agency_id', v_invoice.agency_id,
      'to_email', v_to,
      'language', CASE WHEN v_language IN ('de', 'en', 'th') THEN v_language ELSE 'de' END,
      'seller_name', v_invoice.seller ->> 'name',
      'buyer_name', coalesce(v_invoice.buyer ->> 'contact', v_invoice.buyer ->> 'company'),
      'gross_cents', v_invoice.gross_cents,
      'currency', v_invoice.currency,
      'due_date', v_invoice.due_date,
      'period_start', v_invoice.period_start,
      'period_end', v_invoice.period_end,
      'agency_name', a.name,
      'sender_name', coalesce(a.sender_name, a.name),
      'logo_url', a.logo_url,
      'primary_color', a.primary_color
    )
    FROM public.agencies a WHERE a.id = v_invoice.agency_id
  );
END;
$$;
REVOKE ALL ON FUNCTION public.agency_invoice_email_job(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_invoice_email_job(uuid, uuid) TO service_role;

/** After a successful send: draft -> sent, sent_at = now (a paid invoice stays paid). */
CREATE OR REPLACE FUNCTION public.agency_record_invoice_sent(p_invoice_id uuid, p_user_id uuid, p_to text)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_invoice public.agency_invoices;
BEGIN
  SELECT * INTO v_invoice FROM public.agency_invoices WHERE id = p_invoice_id FOR UPDATE;
  IF NOT FOUND OR p_user_id IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.agency_members m
    WHERE m.agency_id = v_invoice.agency_id AND m.auth_user_id = p_user_id AND m.is_active
  ) THEN
    RAISE EXCEPTION 'not_allowed' USING ERRCODE = '42501';
  END IF;
  IF v_invoice.status = 'cancelled' THEN
    RAISE EXCEPTION 'invoice_cancelled' USING ERRCODE = 'P0001';
  END IF;
  UPDATE public.agency_invoices
  SET status = CASE WHEN status = 'draft' THEN 'sent' ELSE status END,
      sent_at = now(),
      sent_to = left(p_to, 254)
  WHERE id = p_invoice_id
  RETURNING * INTO v_invoice;
  RETURN private.agency_invoice_json(v_invoice);
END;
$$;
REVOKE ALL ON FUNCTION public.agency_record_invoice_sent(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.agency_record_invoice_sent(uuid, uuid, text) TO service_role;

-- 8. Daily run -------------------------------------------------------------------------------------------
-- 05:15 UTC = 06:15 / 07:15 in Germany, after midnight in every German day.
SELECT cron.unschedule(j.jobid) FROM cron.job j WHERE j.jobname = 'agency-billing-daily';
SELECT cron.schedule('agency-billing-daily', '15 5 * * *', $job$ SELECT private.run_agency_billing(); $job$);

NOTIFY pgrst, 'reload schema';

/*
  Voucher decision after a cancelled appointment (2026-12-18).
  - booking_gift_cards.kept_at: the counter decided the voucher stays used.
  - keep_booking_voucher(): records that decision (nothing changes on the voucher).
  - get_booking_vouchers(): the vouchers of one booking and what was decided.
  - return_booking_voucher() now also emails the customer ('voucher_returned').
*/
ALTER TABLE public.booking_gift_cards
  ADD COLUMN IF NOT EXISTS kept_at timestamptz;

ALTER TABLE private.notification_outbox DROP CONSTRAINT IF EXISTS notification_outbox_event_key_check;
ALTER TABLE private.notification_outbox ADD CONSTRAINT notification_outbox_event_key_check
  CHECK (event_key IN ('booking_received', 'booking_confirmation', 'booking_cancelled', 'booking_reminder',
    'booking_rescheduled', 'owner_new_booking', 'owner_booking_cancelled', 'newsletter_confirm', 'voucher_returned'));

CREATE OR REPLACE FUNCTION public.return_booking_voucher(p_transaction_id uuid, p_reason text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_txn record;
  v_card record;
  v_booking record;
  v_refund_id uuid;
  v_balance integer;
  v_visits integer;
  v_row public.bookings;
BEGIN
  IF p_reason IS NULL OR length(btrim(p_reason)) = 0 THEN
    RAISE EXCEPTION 'A reason is required' USING ERRCODE = '22023';
  END IF;

  SELECT t.* INTO v_txn FROM public.gift_card_transactions t WHERE t.id = p_transaction_id FOR UPDATE;
  IF v_txn.id IS NULL THEN
    RAISE EXCEPTION 'Entry not found' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_card FROM public.gift_cards
   WHERE id = v_txn.gift_card_id AND business_id = public.get_admin_business_id()
   FOR UPDATE;
  IF v_card.id IS NULL THEN
    RAISE EXCEPTION 'Entry not found' USING ERRCODE = '42501';
  END IF;
  IF v_txn.transaction_type <> 'redemption' OR v_txn.booking_id IS NULL THEN
    RAISE EXCEPTION 'Only a voucher used for a booking can be returned here' USING ERRCODE = '22023';
  END IF;
  IF v_txn.reversed_by IS NOT NULL THEN
    RAISE EXCEPTION 'This voucher was already returned' USING ERRCODE = '22023';
  END IF;

  SELECT b.id, b.status, COALESCE(b.no_show, false) AS no_show
    INTO v_booking FROM public.bookings b
   WHERE b.id = v_txn.booking_id AND b.business_id = v_card.business_id
   FOR UPDATE;
  IF v_booking.id IS NULL THEN
    RAISE EXCEPTION 'Booking not found' USING ERRCODE = '22023';
  END IF;
  IF v_booking.status = 'completed' AND NOT v_booking.no_show THEN
    RAISE EXCEPTION 'The appointment took place, so the voucher stays used' USING ERRCODE = '22023';
  END IF;

  IF v_card.card_type = 'service_pass' THEN
    v_visits := LEAST(v_card.original_visits, COALESCE(v_card.remaining_visits, 0) + GREATEST(COALESCE(v_txn.visit_count, 0), 1));
    UPDATE public.gift_cards
       SET remaining_visits = v_visits,
           status = CASE WHEN status = 'fully_redeemed' AND v_visits > 0 THEN 'active' ELSE status END,
           updated_at = now()
     WHERE id = v_card.id;
  ELSE
    v_balance := LEAST(v_card.original_value_cents, v_card.current_balance_cents + v_txn.amount_cents);
    UPDATE public.gift_cards
       SET current_balance_cents = v_balance,
           status = CASE WHEN status = 'fully_redeemed' AND v_balance > 0 THEN 'active' ELSE status END,
           updated_at = now()
     WHERE id = v_card.id;
  END IF;

  INSERT INTO public.gift_card_transactions (gift_card_id, booking_id, amount_cents, visit_count, transaction_type, description, created_by)
  VALUES (v_card.id, v_txn.booking_id, v_txn.amount_cents, COALESCE(v_txn.visit_count, 0), 'refund',
          'Zurückgegeben: ' || left(btrim(p_reason), 280), auth.uid()::text)
  RETURNING id INTO v_refund_id;
  UPDATE public.gift_card_transactions SET reversed_by = v_refund_id WHERE id = v_txn.id;

  UPDATE public.booking_gift_cards
     SET returned_at = now()
   WHERE booking_id = v_txn.booking_id AND gift_card_id = v_card.id AND returned_at IS NULL;

  UPDATE public.bookings
     SET gift_card_amount_cents = GREATEST(0, COALESCE(gift_card_amount_cents, 0) - v_txn.amount_cents),
         final_amount_cents = COALESCE(final_amount_cents, 0) + v_txn.amount_cents,
         updated_at = now()
   WHERE id = v_txn.booking_id;

  UPDATE public.booking_payments
     SET voided_at = now(), voided_by = auth.uid()
   WHERE id = (
     SELECT p.id FROM public.booking_payments p
      WHERE p.booking_id = v_txn.booking_id AND p.gift_card_id = v_card.id AND p.voided_at IS NULL
      ORDER BY p.created_at DESC LIMIT 1);

  PERFORM private.settle_booking_payment_status(v_txn.booking_id, true);

  -- Tell the customer. Two vouchers given back within two minutes go out in one email;
  -- a later one sends a fresh email that lists every voucher given back for this booking.
  SELECT * INTO v_row FROM public.bookings WHERE id = v_txn.booking_id;
  IF COALESCE(btrim(v_row.customer_email), '') <> '' AND v_row.booking_date IS NOT NULL AND v_row.start_time IS NOT NULL THEN
    INSERT INTO private.notification_outbox (business_id, booking_id, event_key, booking_date, start_time, send_after)
    VALUES (v_row.business_id, v_row.id, 'voucher_returned', v_row.booking_date, v_row.start_time, now() + interval '2 minutes')
    ON CONFLICT (booking_id, event_key, booking_date, start_time)
    DO UPDATE SET status = 'pending', attempts = 0, locked_at = NULL, send_after = now() + interval '2 minutes'
    WHERE private.notification_outbox.status IN ('sent', 'skipped', 'failed');
  END IF;

  RETURN jsonb_build_object('balanceCents', v_balance, 'remainingVisits', v_visits);
END;
$function$;


CREATE OR REPLACE FUNCTION public.keep_booking_voucher(p_transaction_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_txn record;
BEGIN
  SELECT t.id, t.booking_id, t.gift_card_id, t.transaction_type, t.reversed_by INTO v_txn
    FROM public.gift_card_transactions t
    JOIN public.gift_cards g ON g.id = t.gift_card_id
   WHERE t.id = p_transaction_id AND g.business_id = public.get_admin_business_id();
  IF v_txn.id IS NULL THEN
    RAISE EXCEPTION 'Entry not found' USING ERRCODE = '42501';
  END IF;
  IF v_txn.transaction_type <> 'redemption' OR v_txn.booking_id IS NULL THEN
    RAISE EXCEPTION 'Only a voucher used for a booking can be decided here' USING ERRCODE = '22023';
  END IF;
  IF v_txn.reversed_by IS NOT NULL THEN
    RAISE EXCEPTION 'This voucher was already given back' USING ERRCODE = '22023';
  END IF;
  UPDATE public.booking_gift_cards
     SET kept_at = now()
   WHERE booking_id = v_txn.booking_id AND gift_card_id = v_txn.gift_card_id AND kept_at IS NULL;
END;
$function$;

/** Vouchers used for one booking of the admin's shop, with the decision so far. */
CREATE OR REPLACE FUNCTION public.get_booking_vouchers(p_booking_id uuid)
 RETURNS TABLE(transaction_id uuid, code text, card_type text, amount_cents integer, visit_count integer, returned boolean, kept boolean)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT t.id, g.code, g.card_type, t.amount_cents, COALESCE(t.visit_count, 0),
         t.reversed_by IS NOT NULL,
         EXISTS (SELECT 1 FROM public.booking_gift_cards bg
                  WHERE bg.booking_id = t.booking_id AND bg.gift_card_id = g.id AND bg.kept_at IS NOT NULL)
    FROM public.gift_card_transactions t
    JOIN public.gift_cards g ON g.id = t.gift_card_id
   WHERE t.booking_id = p_booking_id
     AND t.transaction_type = 'redemption'
     AND g.business_id = public.get_admin_business_id()
   ORDER BY t.created_at;
$function$;

REVOKE ALL ON FUNCTION public.keep_booking_voucher(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.keep_booking_voucher(uuid) TO authenticated;
REVOKE ALL ON FUNCTION public.get_booking_vouchers(uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_booking_vouchers(uuid) TO authenticated;

/** Cancelled appointments (not no-shows) whose voucher still waits for a decision. */
CREATE OR REPLACE FUNCTION public.get_open_voucher_decisions()
 RETURNS TABLE(booking_id uuid, booking_date date, amount_cents integer)
 LANGUAGE sql
 STABLE
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  SELECT b.id, b.booking_date, COALESCE(sum(bg.amount_used_cents), 0)::integer
    FROM public.bookings b
    JOIN public.booking_gift_cards bg ON bg.booking_id = b.id
   WHERE b.business_id = public.get_admin_business_id()
     AND b.status = 'cancelled'
     AND NOT COALESCE(b.no_show, false)
     AND bg.returned_at IS NULL
     AND bg.kept_at IS NULL
   GROUP BY b.id, b.booking_date
   ORDER BY b.booking_date;
$function$;

REVOKE ALL ON FUNCTION public.get_open_voucher_decisions() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.get_open_voucher_decisions() TO authenticated;

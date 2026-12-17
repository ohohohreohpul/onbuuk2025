/*
  Voucher used for a booking = reserved until the appointment.
  The counter decides case by case:
  - no-show or appointment done: nothing to do, the voucher stays used.
  - cancelled in time / good reason: return_booking_voucher() gives the value or
    visit back to the voucher (original expiry unchanged). Nothing is deleted: a
    'refund' line is logged with the reason, the redemption is marked reversed,
    the booking owes the amount again and the voucher line in the booking's
    payments is voided (GoBD).
*/
ALTER TABLE public.booking_gift_cards
  ADD COLUMN IF NOT EXISTS returned_at timestamptz;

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

  RETURN jsonb_build_object('balanceCents', v_balance, 'remainingVisits', v_visits);
END;
$function$;

REVOKE ALL ON FUNCTION public.return_booking_voucher(uuid, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.return_booking_voucher(uuid, text) TO authenticated;

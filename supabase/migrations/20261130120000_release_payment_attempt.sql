-- Guests could not cancel an unpaid PayPal/card hold: they may insert bookings but
-- not update them (RLS), so the "cancel" in the payment step silently did nothing.
-- The hold kept the slot and showed as a second booking for up to 6 hours, until
-- private.release_unpaid_booking_holds() ran. This frees exactly one such hold.
--
-- The booking id is a random UUID only the guest's browser knows, and only a
-- still-unpaid, still-pending online hold from the last 6 hours can be released.
BEGIN;

CREATE OR REPLACE FUNCTION public.release_payment_attempt(p_booking_id uuid)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
SET search_path = ''
AS $$
  WITH released AS (
    UPDATE public.bookings b
    SET status = 'cancelled', payment_status = 'abandoned', updated_at = now()
    WHERE b.id = p_booking_id
      AND b.status = 'pending'
      AND b.payment_status = 'pending'
      AND b.payment_method IN ('paypal', 'stripe')
      AND b.created_at > now() - interval '6 hours'
    RETURNING 1
  )
  SELECT EXISTS (SELECT 1 FROM released);
$$;

REVOKE ALL ON FUNCTION public.release_payment_attempt(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.release_payment_attempt(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

COMMIT;

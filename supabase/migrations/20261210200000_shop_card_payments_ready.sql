/*
  Card payments only when the shop can really take them (2026-12-10).

  Card checkout (create-checkout-session) charges through the shop's Stripe
  Connect account and refuses when it is missing or not yet enabled. The public
  pages still showed "Mit Karte bezahlen" (and picked it first) whenever the old
  site setting stripe_enabled was on, so buyers at shops without Stripe Connect
  (Prakun Hamburg) hit a dead button when buying vouchers.

  The booking page and voucher page now ask this function before offering card.
  It exposes one boolean per shop, nothing else.
*/
CREATE OR REPLACE FUNCTION public.shop_card_payments_ready(p_business_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.businesses b
    WHERE b.id = p_business_id
      AND b.stripe_connect_account_id IS NOT NULL
      AND b.stripe_connect_onboarding_complete
      AND b.stripe_connect_charges_enabled
  );
$$;

REVOKE ALL ON FUNCTION public.shop_card_payments_ready(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.shop_card_payments_ready(uuid) TO anon, authenticated;

NOTIFY pgrst, 'reload schema';

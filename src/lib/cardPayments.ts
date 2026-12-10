import { supabase } from './supabase';

/** Card is offered only when the shop switched it on AND its Stripe account can charge. */
export function cardOffered(stripeSwitchedOn: boolean, stripeReady: boolean): boolean {
  return stripeSwitchedOn && stripeReady;
}

/** Can this shop take card payments right now (Stripe Connect finished)? False on any error. */
export async function fetchCardPaymentsReady(businessId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc('shop_card_payments_ready', { p_business_id: businessId });
  if (error) {
    console.error('Could not check card payments:', error);
    return false;
  }
  return data === true;
}

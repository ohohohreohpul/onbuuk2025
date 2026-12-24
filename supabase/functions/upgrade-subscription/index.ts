import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { authorizationErrorResponse, requireActiveAdmin } from "../_shared/adminAuthorization.ts";
import { returnBase, shopCustomer, socialPriceId, stripeClient } from "../_shared/billing/stripeBilling.ts";

// Upgrade to a paid plan: Zenno (49 €/month, STRIPE_ZENNO_MONTHLY_PRICE_ID) or
// Zenno Social (69 €/month, see socialPriceId). New subscribers go
// through Stripe Checkout on the shop's own customer; a shop already paying for
// Zenno moves to Social by swapping the price on its subscription (prorated).
// A shop's first subscription starts with a free trial (card required).

const TRIAL_DAYS = 7;

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Zenno-Business",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const admin = await requireActiveAdmin(req, { roles: ["owner", "admin"] });
    const { coupon_code, plan: requestedPlan } = await req.json().catch(() => ({})) as { coupon_code?: string; plan?: string };
    const plan = requestedPlan === "social" ? "social" : "pro";

    const { data: business } = await supabase.from("businesses")
      .select("plan_type, subscription_status, stripe_subscription_id").eq("id", admin.businessId).single();
    if (business?.plan_type === "custom") return json({ error: "Your shop has a custom plan. Please contact support@zennohq.com." }, 400);
    const isPaying = ["active", "trialing", "past_due"].includes(business?.subscription_status ?? "");
    if (isPaying && business?.plan_type === plan) {
      return json({ error: plan === "social" ? "Your shop is already on the Social plan." : "Your shop is already on the paid plan." }, 400);
    }

    const stripe = stripeClient();
    const priceId = plan === "social" ? await socialPriceId(stripe) : Deno.env.get("STRIPE_ZENNO_MONTHLY_PRICE_ID");
    if (!priceId) return json({ error: "This plan is not set up yet. Please contact support@zennohq.com." }, 503);
    // Already paying for the other plan: change the price on the same subscription.
    if (isPaying && business?.stripe_subscription_id && (business.plan_type === "pro" || business.plan_type === "social")) {
      const subscription = await stripe.subscriptions.retrieve(business.stripe_subscription_id);
      const item = subscription.items.data[0];
      if (!item) throw new Error("subscription has no item");
      await stripe.subscriptions.update(subscription.id, {
        items: [{ id: item.id, price: priceId }],
        proration_behavior: "create_prorations",
        metadata: { ...subscription.metadata, kind: "zenno_plan", business_id: admin.businessId, plan_type: plan },
      });
      const { error } = await supabase.from("businesses").update({ plan_type: plan }).eq("id", admin.businessId).neq("plan_type", "custom");
      if (error) throw new Error(`plan switch not stored: ${error.message}`);
      return json({ switched: true, plan });
    }

    const customer = await shopCustomer(supabase, stripe, admin.businessId);
    const base = returnBase(req);
    const coupon = typeof coupon_code === "string" ? coupon_code.trim().slice(0, 100) : "";
    // Only a shop that never had a subscription gets the trial, so cancelling
    // and starting again does not give a second one. The card is collected
    // either way and charged when the trial ends unless the owner cancels.
    const previous = await stripe.subscriptions.list({ customer, status: "all", limit: 20 });
    const isTrial = !previous.data.some((sub) => sub.metadata?.kind !== "zenno_personnel");
    const metadata = { kind: "zenno_plan", business_id: admin.businessId, plan_type: plan };
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: admin.businessId,
      line_items: [{ price: priceId, quantity: 1 }],
      ...(coupon ? { discounts: [{ coupon }] } : { allow_promotion_codes: true }),
      payment_method_collection: "always",
      metadata,
      subscription_data: { metadata, ...(isTrial ? { trial_period_days: TRIAL_DAYS } : {}) },
      success_url: `${base}/admin?view=settings&tab=subscription&upgrade=success`,
      cancel_url: `${base}/admin?view=settings&tab=subscription&upgrade=cancelled`,
    });
    return json({ url: session.url, trial: isTrial });
  } catch (error) {
    const authResponse = authorizationErrorResponse(error, corsHeaders);
    if (authResponse) return authResponse;
    const message = error instanceof Error ? error.message : String(error);
    console.error("upgrade checkout failed:", message);
    return json({ error: /coupon/i.test(message) ? "Invalid or expired coupon code." : "Checkout could not be started. Please try again." }, 500);
  }
});

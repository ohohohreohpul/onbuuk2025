import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { authorizationErrorResponse, requireActiveAdmin } from "../_shared/adminAuthorization.ts";
import { returnBase, shopCustomer, stripeClient } from "../_shared/billing/stripeBilling.ts";
import {
  PERSONNEL_KIND, personnelPriceId, runningPersonnelSubscription, seatQuantity, vatRateId,
} from "../_shared/billing/personnelBilling.ts";

// Personal billing for a shop that pays Zenno directly.
//   action "checkout": start the Personal subscription (Stripe Checkout).
//   action "sync":     set the subscription's quantity to the number of active people (prorated).
// Shops run by an agency or on a custom plan are not billed here.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Zenno-Business",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");

async function activePeople(businessId: string): Promise<number> {
  const { count, error } = await supabase.from("team_employees").select("id", { count: "exact", head: true })
    .eq("business_id", businessId).is("archived_at", null);
  if (error) throw new Error(`count failed: ${error.message}`);
  return count ?? 0;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const admin = await requireActiveAdmin(req, { roles: ["owner", "admin"] });
    const { action } = await req.json().catch(() => ({})) as { action?: string };
    const { data: business, error } = await supabase.from("businesses")
      .select("agency_id, plan_type, stripe_customer_id").eq("id", admin.businessId).single();
    if (error || !business) throw new Error("business not found");
    if (business.agency_id || business.plan_type === "custom") return json({ covered: true });

    const stripe = stripeClient();

    if (action === "sync") {
      if (!business.stripe_customer_id) return json({ synced: false });
      const subscription = await runningPersonnelSubscription(stripe, business.stripe_customer_id);
      const item = subscription?.items.data[0];
      if (!subscription || !item) return json({ synced: false });
      const quantity = seatQuantity(await activePeople(admin.businessId));
      if (item.quantity !== quantity) {
        await stripe.subscriptions.update(subscription.id, {
          items: [{ id: item.id, quantity }],
          proration_behavior: "create_prorations",
        });
      }
      return json({ synced: true, quantity });
    }

    if (action !== "checkout") return json({ error: "Unknown action" }, 400);
    const customer = await shopCustomer(supabase, stripe, admin.businessId);
    if (await runningPersonnelSubscription(stripe, customer)) return json({ error: "Personal is already unlocked." }, 400);
    const [price, vat] = await Promise.all([personnelPriceId(stripe), vatRateId(stripe)]);
    const metadata = { kind: PERSONNEL_KIND, business_id: admin.businessId };
    const base = returnBase(req);
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer,
      client_reference_id: admin.businessId,
      line_items: [{ price, quantity: seatQuantity(await activePeople(admin.businessId)), tax_rates: [vat] }],
      payment_method_collection: "always",
      metadata,
      subscription_data: { metadata },
      success_url: `${base}/admin?view=personnel&personnel=unlocked`,
      cancel_url: `${base}/admin?view=personnel`,
    });
    return json({ url: session.url });
  } catch (error) {
    const authResponse = authorizationErrorResponse(error, corsHeaders);
    if (authResponse) return authResponse;
    console.error("personnel billing failed:", error instanceof Error ? error.message : String(error));
    return json({ error: "That did not work. Please try again." }, 500);
  }
});

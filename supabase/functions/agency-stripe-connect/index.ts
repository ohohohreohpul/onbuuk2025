import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { StripeError, stripeCall } from "../_shared/agencyStripe.ts";

// The agency connects its own Stripe account (Stripe Connect, Standard, hosted onboarding),
// the same key-free pattern shops use (create-connect-account-link / verify-connect-account).
// POST { action: "link" | "status", agencyId } — agency owner only.
//   link   -> { url } Stripe's onboarding page; creates the connected account on first use.
//   status -> { connected, chargesEnabled, detailsSubmitted } fresh from Stripe, saved on the agency.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AgencyRow {
  id: string;
  name: string;
  support_email: string | null;
  app_domain: string | null;
  app_domain_verified_at: string | null;
  stripe_connect_account_id: string | null;
}

async function ownerOf(req: Request, agencyId: string): Promise<boolean> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) return false;
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return false;
  const { data: member, error: memberError } = await supabase.from("agency_members").select("role")
    .eq("agency_id", agencyId).eq("auth_user_id", data.user.id).eq("is_active", true).maybeSingle();
  if (memberError) throw new Error(`agency_members lookup failed: ${memberError.message}`);
  return member?.role === "owner";
}

/** Back to the portal on the address the owner came from: the agency's own domain or the app. */
function portalUrl(req: Request, agency: AgencyRow): string {
  const origin = req.headers.get("origin") ?? "";
  const ownDomain = agency.app_domain && agency.app_domain_verified_at ? `https://${agency.app_domain}` : null;
  const appUrl = Deno.env.get("APP_URL") ? new URL(Deno.env.get("APP_URL") as string).origin : null;
  const base = origin && (origin === ownDomain || origin === appUrl) ? origin : ownDomain ?? appUrl ?? origin;
  return `${base}/agency`;
}

async function saveState(agencyId: string, account: Record<string, unknown>) {
  const { error } = await supabase.rpc("agency_set_stripe_connect", {
    p_agency_id: agencyId,
    p_state: {
      account_id: account.id,
      charges_enabled: Boolean(account.charges_enabled),
      details_submitted: Boolean(account.details_submitted),
    },
  });
  if (error) throw new Error(`saving the Stripe state failed: ${error.message}`);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const body = await req.json().catch(() => null) as { action?: unknown; agencyId?: unknown } | null;
  const agencyId = typeof body?.agencyId === "string" && UUID.test(body.agencyId) ? body.agencyId : null;
  if (!agencyId || (body?.action !== "link" && body?.action !== "status")) return json({ error: "Unknown request." }, 400);

  try {
    if (!(await ownerOf(req, agencyId))) return json({ error: "Only the agency owner can connect Stripe." }, 403);
    const { data: agency, error } = await supabase.from("agencies")
      .select("id, name, support_email, app_domain, app_domain_verified_at, stripe_connect_account_id")
      .eq("id", agencyId).single();
    if (error || !agency) throw new Error(`agency lookup failed: ${error?.message}`);
    const row = agency as AgencyRow;

    if (body.action === "status") {
      if (!row.stripe_connect_account_id) return json({ connected: false, chargesEnabled: false, detailsSubmitted: false });
      const account = await stripeCall(`accounts/${row.stripe_connect_account_id}`, {}, { method: "GET" });
      await saveState(agencyId, account);
      return json({ connected: true, chargesEnabled: Boolean(account.charges_enabled), detailsSubmitted: Boolean(account.details_submitted) });
    }

    let accountId = row.stripe_connect_account_id;
    if (!accountId) {
      const account = await stripeCall("accounts", {
        type: "standard",
        country: "DE",
        email: row.support_email ?? undefined,
        business_profile: { name: row.name },
        metadata: { agency_id: agencyId },
      }, { idempotencyKey: `agency-connect-${agencyId}` });
      accountId = account.id as string;
      await saveState(agencyId, account);
    }

    const back = portalUrl(req, row);
    const link = await stripeCall("account_links", {
      account: accountId,
      refresh_url: `${back}?stripe=refresh`,
      return_url: `${back}?stripe=return`,
      type: "account_onboarding",
    });
    return json({ url: link.url });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("agency-stripe-connect failed:", message);
    return json({ error: error instanceof StripeError ? `Stripe: ${message}` : "Stripe could not be reached. Please try again." }, 502);
  }
});

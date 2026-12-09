import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.49.1";
import { dnsRecords, InputError, normalizeDomain, project, vercel } from "../_shared/vercelDomains.ts";

// An agency's own app address (white label), e.g. app.glow-partners.de, served by the app's Vercel project.
// POST { action: "add" | "check" | "remove", agencyId, domain }
//   add    -> adds the domain to Vercel and to the agency (not live until verified), returns DNS records
//   check  -> asks Vercel whether DNS is right; a verified domain starts serving the agency's login and portal
//   remove -> removes it from Vercel and from the agency
// Only the agency owner may change it. Secrets: VERCEL_TOKEN, VERCEL_PROJECT_ID, VERCEL_TEAM_ID.

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey, X-Zenno-Business",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

class AccessError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

const supabase = createClient(Deno.env.get("SUPABASE_URL") ?? "", Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "");
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface AgencyRow { id: string; app_domain: string | null; app_domain_verified_at: string | null; status: string }

async function requireAgencyOwner(req: Request, agencyId: unknown): Promise<AgencyRow> {
  const token = req.headers.get("Authorization")?.replace(/^Bearer\s+/i, "").trim();
  if (!token) throw new AccessError("Sign in is required", 401);
  const { data: auth, error: authError } = await supabase.auth.getUser(token);
  if (authError || !auth.user) throw new AccessError("Your session is no longer valid", 401);
  if (typeof agencyId !== "string" || !UUID.test(agencyId)) throw new InputError("Unknown agency.");

  const { data: member, error } = await supabase.from("agency_members").select("role")
    .eq("agency_id", agencyId).eq("auth_user_id", auth.user.id).eq("is_active", true).maybeSingle();
  if (error) throw new Error(`agency_members lookup failed: ${error.message}`);
  if (member?.role !== "owner") throw new AccessError("Only the agency owner can change the domain.", 403);

  const { data: agency, error: agencyError } = await supabase.from("agencies")
    .select("id, app_domain, app_domain_verified_at, status").eq("id", agencyId).single();
  if (agencyError || !agency) throw new Error(`agency lookup failed: ${agencyError?.message}`);
  if (agency.status !== "active") throw new InputError("Your agency plan isn't active.");
  return agency as AgencyRow;
}

async function addDomain(agency: AgencyRow, domain: string) {
  if (agency.app_domain && agency.app_domain !== domain) {
    throw new InputError("Remove the current domain first.");
  }
  const [{ data: shopDomain }, { data: otherAgency }] = await Promise.all([
    supabase.from("custom_domains").select("id").ilike("domain", domain).maybeSingle(),
    supabase.from("agencies").select("id").eq("app_domain", domain).neq("id", agency.id).maybeSingle(),
  ]);
  if (shopDomain || otherAgency) throw new InputError("This domain is already in use.");

  const added = await vercel(`/v10/projects/${project()}/domains`, { method: "POST", body: JSON.stringify({ name: domain }) });
  const code = (added.body.error as { code?: string } | undefined)?.code;
  if (added.status >= 400 && code !== "domain_already_in_use" && code !== "domain_already_exists") {
    console.error("vercel add domain failed:", added.status, added.body.error);
    throw new InputError("The domain could not be added. Please check it and try again.");
  }
  if (agency.app_domain !== domain) {
    const { error } = await supabase.from("agencies").update({ app_domain: domain, app_domain_verified_at: null }).eq("id", agency.id);
    if (error) throw new Error(`agencies update failed: ${error.message}`);
  }
  return checkDomain({ ...agency, app_domain: domain });
}

async function checkDomain(agency: AgencyRow) {
  const domain = agency.app_domain;
  if (!domain) throw new InputError("No domain connected yet.");
  const [info, config] = await Promise.all([
    vercel(`/v9/projects/${project()}/domains/${encodeURIComponent(domain)}`),
    vercel(`/v6/domains/${encodeURIComponent(domain)}/config`),
  ]);
  const isVerified = info.body.verified === true && config.body.misconfigured === false;
  if (isVerified !== Boolean(agency.app_domain_verified_at)) {
    const { error } = await supabase.from("agencies")
      .update({ app_domain_verified_at: isVerified ? new Date().toISOString() : null }).eq("id", agency.id);
    if (error) throw new Error(`agencies verify update failed: ${error.message}`);
  }
  return { domain, isVerified, records: dnsRecords(domain, info.body.verification) };
}

async function removeDomain(agency: AgencyRow) {
  const domain = agency.app_domain;
  if (!domain) return { removed: true };
  const removed = await vercel(`/v9/projects/${project()}/domains/${encodeURIComponent(domain)}`, { method: "DELETE" });
  if (removed.status >= 400 && removed.status !== 404) console.error("vercel remove domain failed:", removed.status, removed.body.error);
  const { error } = await supabase.from("agencies").update({ app_domain: null, app_domain_verified_at: null }).eq("id", agency.id);
  if (error) throw new Error(`agencies update failed: ${error.message}`);
  return { removed: true };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = await req.json().catch(() => ({})) as { action?: string; agencyId?: string; domain?: string };
    const agency = await requireAgencyOwner(req, body.agencyId);
    if (body.action === "add") return json(await addDomain(agency, normalizeDomain(body.domain)));
    if (body.action === "check") return json(await checkDomain(agency));
    if (body.action === "remove") return json(await removeDomain(agency));
    return json({ error: "Unknown action" }, 400);
  } catch (error) {
    if (error instanceof AccessError) return json({ error: error.message }, error.status);
    if (error instanceof InputError) return json({ error: error.message }, 400);
    console.error("agency-domain failed:", error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
});

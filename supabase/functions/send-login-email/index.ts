/**
 * Login emails on an agency's own address (white label), sent from the agency's mailbox.
 *
 * POST { email, kind: "magiclink" | "recovery", host, redirectTo, language }
 *  - host must be a live agency address, redirectTo must stay on that host;
 *  - only the agency's team and its client shops' admins get a link (once a minute);
 *  - answers { sent: true } the same way for every address, so the page does not
 *    reveal who has an account;
 *  - { fallback: true } when the agency has no mailbox yet: the app then uses the
 *    standard login email.
 */
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { loadAgencySender, sendWithSender } from "../_shared/shopSender.ts";
import { languageOf, renderLoginEmail, type LoginEmailKind } from "../_shared/loginEmail.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const KINDS: LoginEmailKind[] = ["magiclink", "recovery"];
const RETRY_DELAY_MS = 1500;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

function sameHost(url: string, host: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.host === host;
  } catch {
    return false;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 200, headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  let input: Record<string, unknown>;
  try {
    input = await req.json();
  } catch {
    return json({ error: "Invalid request" }, 400);
  }
  const email = String(input.email ?? "").trim().toLowerCase();
  const kind = input.kind as LoginEmailKind;
  const host = String(input.host ?? "").trim().toLowerCase();
  const redirectTo = String(input.redirectTo ?? "");
  if (!EMAIL.test(email) || email.length > 254 || !KINDS.includes(kind) || !host || !sameHost(redirectTo, host)) {
    return json({ error: "Invalid request" }, 400);
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  try {
    const { data: agency, error: agencyError } = await supabase.rpc("get_agency_for_host", { p_host: host });
    if (agencyError) throw new Error(`agency lookup failed: ${agencyError.message}`);
    if (!agency?.agency_id) return json({ error: "Unknown address" }, 404);

    const sender = await loadAgencySender(supabase, agency.agency_id, agency.sender_name ?? agency.name);
    if (!sender) return json({ fallback: true });

    const { data: allowed, error: claimError } = await supabase.rpc("claim_agency_login_email", {
      p_agency_id: agency.agency_id,
      p_email: email,
    });
    if (claimError) throw new Error(`claim failed: ${claimError.message}`);
    if (!allowed) return json({ sent: true });

    const { data: link, error: linkError } = await supabase.auth.admin.generateLink({
      type: kind,
      email,
      options: { redirectTo },
    });
    const actionLink = link?.properties?.action_link;
    if (linkError || !actionLink) {
      console.error("send-login-email: no link", linkError?.message);
      return json({ sent: true });
    }

    const message = renderLoginEmail(kind, languageOf(input.language), {
      name: agency.name,
      logoUrl: agency.logo_url ?? null,
      color: agency.primary_color ?? "#1A1714",
    }, actionLink);
    // Mail servers sometimes refuse one connection; one more try before the app falls back.
    try {
      await sendWithSender(sender, { to: email, ...message });
    } catch (firstError) {
      console.error("send-login-email: first try failed, retrying:", firstError instanceof Error ? firstError.message : firstError);
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
      await sendWithSender(sender, { to: email, ...message });
    }
    return json({ sent: true });
  } catch (error) {
    console.error("send-login-email failed:", error instanceof Error ? error.message : error);
    return json({ error: "Could not send the email. Please try again." }, 500);
  }
});

import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";

export class AuthorizationError extends Error {
  status: number;

  constructor(message: string, status = 403) {
    super(message);
    this.name = "AuthorizationError";
    this.status = status;
  }
}

interface AdminRecord {
  id: string;
  business_id: string;
  role: string;
  is_active: boolean;
}

export interface AuthorizedAdmin {
  admin: AdminRecord;
  businessId: string;
  supabaseAdmin: SupabaseClient;
}

function getServiceClient() {
  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Supabase service configuration is missing");
  }

  return createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function findAdminForUser(
  supabaseAdmin: SupabaseClient,
  userId: string,
  email?: string | null,
): Promise<AdminRecord | null> {
  const columns = "id, business_id, role, is_active";

  const { data: byAuthUserId } = await supabaseAdmin
    .from("admin_users")
    .select(columns)
    .eq("auth_user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (byAuthUserId) return byAuthUserId as AdminRecord;

  const { data: byUserId } = await supabaseAdmin
    .from("admin_users")
    .select(columns)
    .eq("user_id", userId)
    .eq("is_active", true)
    .maybeSingle();

  if (byUserId) return byUserId as AdminRecord;

  if (!email) return null;

  const { data: byEmail } = await supabaseAdmin
    .from("admin_users")
    .select(columns)
    .eq("email", email)
    .eq("is_active", true)
    .maybeSingle();

  return (byEmail as AdminRecord | null) ?? null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The shop the admin app has open (x-zenno-business), if it is a well-formed id. */
function requestedBusinessId(req: Request): string | null {
  const value = req.headers.get("x-zenno-business")?.trim() ?? "";
  return UUID.test(value) ? value : null;
}

/**
 * An agency member may run its client shops like their owner while the agency is
 * active or past due. Mirrors private.agency_can_open() in the database.
 * The record id is the agency membership id, so "done by" columns stay traceable.
 */
async function findAgencyAdminForShop(
  supabaseAdmin: SupabaseClient,
  userId: string,
  businessId: string | null,
): Promise<AdminRecord | null> {
  if (!businessId) return null;
  const { data: business, error: businessError } = await supabaseAdmin
    .from("businesses").select("agency_id").eq("id", businessId).maybeSingle();
  if (businessError) throw new Error(`Could not check the shop's agency: ${businessError.message}`);
  if (!business?.agency_id) return null;

  const { data: member, error: memberError } = await supabaseAdmin
    .from("agency_members")
    .select("id, agencies!inner(status)")
    .eq("agency_id", business.agency_id)
    .eq("auth_user_id", userId)
    .eq("is_active", true)
    // The sales role sells (quotes, pipeline) but never runs client shops.
    .in("role", ["owner", "staff"])
    .in("agencies.status", ["active", "past_due"])
    .maybeSingle();
  if (memberError) throw new Error(`Could not check agency access: ${memberError.message}`);
  if (!member) return null;

  return { id: member.id as string, business_id: businessId, role: "owner", is_active: true };
}

export async function requireActiveAdmin(
  req: Request,
  options: { businessId?: string; roles?: string[] } = {},
): Promise<AuthorizedAdmin> {
  const authorization = req.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    throw new AuthorizationError("Sign in is required", 401);
  }

  const token = authorization.slice("Bearer ".length).trim();
  if (!token) {
    throw new AuthorizationError("Sign in is required", 401);
  }

  const supabaseAdmin = getServiceClient();
  const { data, error } = await supabaseAdmin.auth.getUser(token);

  if (error || !data.user) {
    throw new AuthorizationError("Your session is no longer valid", 401);
  }

  // Agency staff working inside a client shop (white label, "assist mode") act as its owner.
  const agencyAdmin = await findAgencyAdminForShop(supabaseAdmin, data.user.id, requestedBusinessId(req));
  const admin = agencyAdmin ?? await findAdminForUser(
    supabaseAdmin,
    data.user.id,
    data.user.email,
  );

  if (!admin) {
    throw new AuthorizationError("No active business account was found", 403);
  }

  if (options.businessId && admin.business_id !== options.businessId) {
    throw new AuthorizationError("You cannot manage another business", 403);
  }

  if (options.roles?.length && !options.roles.includes(admin.role)) {
    throw new AuthorizationError("Only the business owner can manage payment connections", 403);
  }

  return {
    admin,
    businessId: admin.business_id,
    supabaseAdmin,
  };
}

export function authorizationErrorResponse(error: unknown, corsHeaders: HeadersInit) {
  if (error instanceof AuthorizationError) {
    return new Response(JSON.stringify({ error: error.message }), {
      status: error.status,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  return null;
}

/**
 * Every server key of the project. Supabase now hands functions the new
 * "sb_secret_..." key in SUPABASE_SERVICE_ROLE_KEY and lists all secret keys
 * in SUPABASE_SECRET_KEYS (JSON), so a single string comparison is not enough.
 */
export function serverKeys(): string[] {
  const keys = new Set<string>();
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  if (serviceKey) keys.add(serviceKey);

  const secretKeys = Deno.env.get("SUPABASE_SECRET_KEYS") ?? "";
  if (secretKeys) {
    try {
      const parsed: unknown = JSON.parse(secretKeys);
      const values = Array.isArray(parsed) ? parsed : typeof parsed === "object" && parsed ? Object.values(parsed) : [parsed];
      for (const value of values) if (typeof value === "string" && value) keys.add(value);
    } catch {
      keys.add(secretKeys);
    }
  }
  return [...keys].filter((key) => key.length >= 20);
}

/** True when another edge function (or a trusted server job) calls with a server key. */
export function isServiceRoleRequest(req: Request): boolean {
  const keys = serverKeys();
  if (keys.length === 0) return false;
  const header = req.headers.get("Authorization") ?? "";
  const bearer = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : "";
  const apikey = (req.headers.get("apikey") ?? "").trim();
  return keys.some((key) => (bearer !== "" && bearer === key) || (apikey !== "" && apikey === key));
}

/** Server calls pass; otherwise the caller must be an active admin of this business. */
export async function requireBusinessAccess(req: Request, businessId: string): Promise<void> {
  if (isServiceRoleRequest(req)) return;
  await requireActiveAdmin(req, { businessId });
}


/** The caller must be an admin of the shop that owns this custom domain (or a server call). */
export async function requireDomainAccess(req: Request, domainId: string): Promise<void> {
  if (isServiceRoleRequest(req)) return;
  const { data: domain, error } = await getServiceClient()
    .from("custom_domains")
    .select("business_id")
    .eq("id", domainId)
    .maybeSingle();
  if (error) throw new Error(`Could not load domain: ${error.message}`);
  if (!domain) throw new AuthorizationError("Domain not found", 404);
  await requireActiveAdmin(req, { businessId: domain.business_id });
}

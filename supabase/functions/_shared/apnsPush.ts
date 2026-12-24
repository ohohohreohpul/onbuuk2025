/**
 * Apple push (APNs) with a token-based key. Secrets (set by the Apple account holder):
 * APNS_KEY_P8 (the .p8 file's text), APNS_KEY_ID, APNS_TEAM_ID. Without them nothing is sent.
 * Tokens from Xcode debug builds only work on the sandbox server, so a token the production
 * server rejects is tried there once.
 */
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

const PRODUCTION_HOST = "https://api.push.apple.com";
const SANDBOX_HOST = "https://api.sandbox.push.apple.com";
const JWT_LIFETIME_MS = 50 * 60 * 1000; // Apple accepts a token for up to an hour.
const GONE_REASONS = new Set(["BadDeviceToken", "Unregistered", "DeviceTokenNotForTopic"]);

export interface PushMessage {
  title: string;
  body: string;
  /** In-app path opened on tap. */
  path: string;
}

interface DeviceRow {
  token: string;
  app_id: string;
}

let cachedJwt: { value: string; expiresAt: number } | null = null;

const base64Url = (bytes: Uint8Array | string): string => {
  const raw = typeof bytes === "string" ? bytes : String.fromCharCode(...bytes);
  return btoa(raw).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
};

function apnsConfig(): { keyPem: string; keyId: string; teamId: string } | null {
  const keyPem = Deno.env.get("APNS_KEY_P8") ?? "";
  const keyId = Deno.env.get("APNS_KEY_ID") ?? "";
  const teamId = Deno.env.get("APNS_TEAM_ID") ?? "";
  return keyPem && keyId && teamId ? { keyPem, keyId, teamId } : null;
}

async function providerJwt(config: { keyPem: string; keyId: string; teamId: string }): Promise<string> {
  if (cachedJwt && cachedJwt.expiresAt > Date.now()) return cachedJwt.value;
  const der = Uint8Array.from(
    atob(config.keyPem.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "")),
    (c) => c.charCodeAt(0),
  );
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const header = base64Url(JSON.stringify({ alg: "ES256", kid: config.keyId }));
  const claims = base64Url(JSON.stringify({ iss: config.teamId, iat: Math.floor(Date.now() / 1000) }));
  const signature = await crypto.subtle.sign(
    { name: "ECDSA", hash: "SHA-256" },
    key,
    new TextEncoder().encode(`${header}.${claims}`),
  );
  const value = `${header}.${claims}.${base64Url(new Uint8Array(signature))}`;
  cachedJwt = { value, expiresAt: Date.now() + JWT_LIFETIME_MS };
  return value;
}

/** "sent", "gone" (token is dead: delete it) or "failed". */
async function sendOne(jwt: string, device: DeviceRow, message: PushMessage): Promise<"sent" | "gone" | "failed"> {
  const payload = JSON.stringify({ aps: { alert: { title: message.title, body: message.body }, sound: "default" }, path: message.path });
  let lastReason = "";
  for (const host of [PRODUCTION_HOST, SANDBOX_HOST]) {
    const response = await fetch(`${host}/3/device/${device.token}`, {
      method: "POST",
      headers: {
        authorization: `bearer ${jwt}`,
        "apns-topic": device.app_id,
        "apns-push-type": "alert",
        "apns-priority": "10",
      },
      body: payload,
    });
    if (response.ok) return "sent";
    lastReason = ((await response.json().catch(() => ({}))) as { reason?: string }).reason ?? String(response.status);
    if (lastReason !== "BadDeviceToken") break; // Only a wrong-server token is worth the sandbox try.
  }
  console.error(`APNs refused a push: ${lastReason}`);
  return GONE_REASONS.has(lastReason) ? "gone" : "failed";
}

/** Sends to every registered phone of these emails. Best effort: never throws. */
export async function pushToEmails(supabase: SupabaseClient, emails: string[], message: PushMessage): Promise<number> {
  const config = apnsConfig();
  if (!config || emails.length === 0) return 0;
  try {
    const lowered = emails.map((e) => e.toLowerCase());
    const { data, error } = await supabase
      .from("device_tokens")
      .select("token, app_id, email")
      .in("email", [...new Set([...emails, ...lowered])]);
    if (error) throw new Error(error.message);
    const devices = ((data ?? []) as (DeviceRow & { email: string })[]).filter((d) => lowered.includes(d.email.toLowerCase()));
    if (devices.length === 0) return 0;
    const jwt = await providerJwt(config);
    let sent = 0;
    for (const device of devices) {
      const outcome = await sendOne(jwt, device, message);
      if (outcome === "sent") sent += 1;
      if (outcome === "gone") await supabase.from("device_tokens").delete().eq("token", device.token);
    }
    return sent;
  } catch (pushError) {
    console.error("Push failed:", pushError);
    return 0;
  }
}

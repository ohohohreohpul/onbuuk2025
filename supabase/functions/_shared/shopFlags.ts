// Deno twin of src/lib/shopFlags.ts: one way to read the shop's on/off switches.
// Rule: a value that could not be read counts as OFF.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

/** 'true' / '"true"' / true → true, 'false' / '"false"' / false → false, anything else → null. */
export function parseFlag(raw: unknown): boolean | null {
  if (typeof raw === "boolean") return raw;
  if (typeof raw !== "string") return null;
  const text = raw.replace(/"/g, "").trim().toLowerCase();
  if (text === "true") return true;
  if (text === "false") return false;
  return null;
}

/** May this shop take online payment for appointments? Missing row = yes; unreadable = no. */
export async function bookingPrepaymentAllowed(supabase: SupabaseClient, businessId: string): Promise<boolean> {
  const { data, error } = await supabase.from("site_settings").select("value")
    .eq("business_id", businessId).eq("key", "booking_online_payment").limit(1);
  if (error) {
    console.error("Could not read booking_online_payment:", error.message);
    return false;
  }
  if (!data || data.length === 0) return true;
  return parseFlag(data[0].value) ?? false;
}

export const PREPAYMENT_OFF_MESSAGE = "This shop takes payment for appointments in the shop, not online.";

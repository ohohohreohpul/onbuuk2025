/**
 * Who sends a shop's emails: its own sender (email_settings), or, for an agency
 * client without one, its agency's sender with the shop's name (white label:
 * everything comes from the agency's brand, never from Zenno).
 */
import { formatSender, sendWithSmtp, type SmtpAttachment } from "./smtpSender.ts";

type Client = { from: (table: string) => any };

export interface SenderSettings {
  provider: string;
  smtp_host?: string | null;
  smtp_port?: number | null;
  smtp_username?: string | null;
  smtp_password?: string | null;
  api_key?: string | null;
  from_email: string;
  from_name: string;
}

interface AgencySenderRow {
  provider: 'smtp' | 'resend';
  smtp_host: string | null;
  smtp_port: number | null;
  smtp_username: string | null;
  smtp_password: string | null;
  api_key: string | null;
  from_email: string;
  has_secret: boolean;
}

/** The agency's sender under the given display name, or null when it has none (or no secret yet). */
export async function loadAgencySender(supabase: Client, agencyId: string, fromName: string): Promise<SenderSettings | null> {
  const { data, error } = await supabase
    .from("agency_email_settings")
    .select("provider, smtp_host, smtp_port, smtp_username, smtp_password, api_key, from_email, has_secret")
    .eq("agency_id", agencyId)
    .maybeSingle();
  if (error) throw new Error(`agency email sender lookup failed: ${error.message}`);
  const row = data as AgencySenderRow | null;
  if (!row?.has_secret) return null;
  return { ...row, from_name: fromName };
}

export async function loadShopSender(supabase: Client, businessId: string): Promise<SenderSettings | null> {
  const { data: own, error } = await supabase.from("email_settings").select("*").eq("business_id", businessId).maybeSingle();
  if (error) throw new Error(`email settings lookup failed: ${error.message}`);
  if (own) return own as SenderSettings;

  const { data: shop, error: shopError } = await supabase
    .from("businesses")
    .select("name, agency_id")
    .eq("id", businessId)
    .maybeSingle();
  if (shopError) throw new Error(`shop lookup failed: ${shopError.message}`);
  if (!shop?.agency_id) return null;
  return loadAgencySender(supabase, shop.agency_id, shop.name ?? "");
}

export interface OutgoingEmail {
  to: string;
  subject: string;
  html: string;
  text?: string;
  /** Files as base64, e.g. an invoice PDF. */
  attachments?: SmtpAttachment[];
}

/** Sends through an SMTP mailbox or Resend; throws with the provider's message on failure. */
export async function sendWithSender(sender: SenderSettings, email: OutgoingEmail): Promise<void> {
  if (sender.provider === "smtp") {
    await sendWithSmtp(sender, email);
    return;
  }
  if (sender.provider !== "resend" || !sender.api_key) throw new Error(`Unsupported email provider: ${sender.provider}`);
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${sender.api_key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: formatSender(sender.from_email, sender.from_name),
      to: [email.to],
      subject: email.subject,
      html: email.html,
      ...(email.text ? { text: email.text } : {}),
      ...(email.attachments?.length
        ? { attachments: email.attachments.map(({ filename, content, contentType }) => ({ filename, content, content_type: contentType })) }
        : {}),
    }),
  });
  if (!response.ok) throw new Error(`Resend ${response.status}: ${(await response.text()).slice(0, 200)}`);
}

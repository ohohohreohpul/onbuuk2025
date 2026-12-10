/**
 * The login email an agency sends from its own mailbox (white label): the agency's
 * name, logo and colour, nothing from Zenno.
 */
import { escapeHtml } from "./marketingEmail.ts";

export type LoginEmailKind = "magiclink" | "recovery";
export type LoginEmailLanguage = "de" | "en" | "th";

export interface LoginEmailBrand {
  name: string;
  logoUrl: string | null;
  color: string;
}

const TEXT = {
  en: {
    magiclink: { subject: "Your login link for {brand}", title: "Log in to {brand}", body: "Click the button to log in. The link works once and expires soon.", button: "Log in" },
    recovery: { subject: "Reset your {brand} password", title: "Reset your password", body: "Click the button to choose a new password. The link works once and expires soon.", button: "Choose new password" },
    ignore: "If you did not ask for this, you can ignore this email.",
  },
  de: {
    magiclink: { subject: "Dein Login-Link für {brand}", title: "Bei {brand} anmelden", body: "Klicke auf den Button, um dich anzumelden. Der Link gilt einmal und läuft bald ab.", button: "Anmelden" },
    recovery: { subject: "Passwort für {brand} zurücksetzen", title: "Passwort zurücksetzen", body: "Klicke auf den Button, um ein neues Passwort zu wählen. Der Link gilt einmal und läuft bald ab.", button: "Neues Passwort wählen" },
    ignore: "Wenn du das nicht angefordert hast, kannst du diese E-Mail ignorieren.",
  },
  th: {
    magiclink: { subject: "ลิงก์เข้าสู่ระบบ {brand}", title: "เข้าสู่ระบบ {brand}", body: "กดปุ่มเพื่อเข้าสู่ระบบ ลิงก์ใช้ได้ครั้งเดียวและจะหมดอายุในไม่ช้า", button: "เข้าสู่ระบบ" },
    recovery: { subject: "ตั้งรหัสผ่าน {brand} ใหม่", title: "ตั้งรหัสผ่านใหม่", body: "กดปุ่มเพื่อตั้งรหัสผ่านใหม่ ลิงก์ใช้ได้ครั้งเดียวและจะหมดอายุในไม่ช้า", button: "ตั้งรหัสผ่านใหม่" },
    ignore: "หากคุณไม่ได้ขอ สามารถละเว้นอีเมลนี้ได้",
  },
} as const;

const SAFE_COLOR = /^#[0-9A-Fa-f]{6}$/;

export function languageOf(value: unknown): LoginEmailLanguage {
  return value === "en" || value === "th" ? value : "de";
}

export function renderLoginEmail(kind: LoginEmailKind, language: LoginEmailLanguage, brand: LoginEmailBrand, link: string) {
  const text = TEXT[language];
  const copy = text[kind];
  const fill = (value: string) => value.split("{brand}").join(brand.name);
  const color = SAFE_COLOR.test(brand.color) ? brand.color : "#1A1714";
  const logo = brand.logoUrl?.startsWith("https://")
    ? `<img src="${escapeHtml(brand.logoUrl)}" alt="${escapeHtml(brand.name)}" height="40" style="height:40px;margin:0 0 24px">`
    : `<p style="font-size:18px;font-weight:700;margin:0 0 24px">${escapeHtml(brand.name)}</p>`;
  const html = `<!doctype html><html lang="${language}"><body style="margin:0;background:#f5f3f0;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#1a1714;padding:32px 16px">
<div style="max-width:480px;margin:0 auto;background:#fff;border-radius:16px;padding:32px">${logo}
<h1 style="font-size:20px;margin:0 0 12px">${escapeHtml(fill(copy.title))}</h1>
<p style="margin:0 0 24px;line-height:1.6;color:#57534e">${escapeHtml(copy.body)}</p>
<a href="${escapeHtml(link)}" style="display:inline-block;background:${color};color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600">${escapeHtml(copy.button)}</a>
<p style="margin:24px 0 0;font-size:13px;color:#78716c">${escapeHtml(text.ignore)}</p></div></body></html>`;
  const plain = `${fill(copy.title)}\n\n${copy.body}\n\n${link}\n\n${text.ignore}`;
  return { subject: fill(copy.subject), html, text: plain };
}

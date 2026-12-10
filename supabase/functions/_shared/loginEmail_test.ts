import { assert, assertEquals } from "jsr:@std/assert@1";
import { languageOf, renderLoginEmail } from "./loginEmail.ts";

const brand = { name: "RERD", logoUrl: null, color: "#112233" };

Deno.test("login email names the agency and never Zenno", () => {
  const { subject, html, text } = renderLoginEmail("magiclink", "en", brand, "https://x.supabase.co/verify?t=1");
  assertEquals(subject, "Your login link for RERD");
  assert(html.includes("RERD") && text.includes("https://x.supabase.co/verify?t=1"));
  assert(!/zenno|buuk/i.test(html + subject + text));
});

Deno.test("recovery email in German, unsafe colour falls back", () => {
  const { subject, html } = renderLoginEmail("recovery", "de", { ...brand, color: "red;x" }, "https://l");
  assertEquals(subject, "Passwort für RERD zurücksetzen");
  assert(html.includes("#1A1714"));
});

Deno.test("unknown language defaults to German", () => {
  assertEquals(languageOf("fr"), "de");
  assertEquals(languageOf("th"), "th");
});

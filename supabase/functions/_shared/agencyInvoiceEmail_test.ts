import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { invoiceLanguageOf, renderInvoiceEmail } from "./agencyInvoiceEmail.ts";
import { checkedPdfBase64, invoiceFileName, MAX_PDF_BYTES } from "./invoicePdfUpload.ts";

const DATA = {
  invoiceNumber: "RE-2026-0001",
  sellerName: "Rerd Solutions GbR",
  buyerName: "Studio <Sun>",
  grossCents: 29619,
  currency: "EUR",
  dueDate: "2026-12-27",
  periodStart: "2026-12-13",
  periodEnd: "2027-01-12",
  brandName: "RERD",
  logoUrl: null,
  color: "#123456",
};

Deno.test("German invoice email names the seller, amount and due date", () => {
  const email = renderInvoiceEmail("de", DATA);
  assertEquals(email.subject, "Rechnung RE-2026-0001 von Rerd Solutions GbR");
  assertStringIncludes(email.text, "296,19");
  assertStringIncludes(email.text, "27.12.2026");
});

Deno.test("invoice email escapes HTML and never names the platform", () => {
  for (const language of ["de", "en", "th"] as const) {
    const email = renderInvoiceEmail(language, DATA);
    assertStringIncludes(email.html, "Studio &lt;Sun&gt;");
    assert(!/zenno/i.test(email.html + email.text + email.subject));
  }
});

Deno.test("unknown languages fall back to German", () => {
  assertEquals(invoiceLanguageOf("fr"), "de");
  assertEquals(invoiceLanguageOf("th"), "th");
});

Deno.test("only base64 PDFs within the size limit are accepted", () => {
  const pdf = btoa("%PDF-1.7\n%test");
  assertEquals(checkedPdfBase64(pdf), pdf);
  assertEquals(checkedPdfBase64(btoa("<html>")), null);
  assertEquals(checkedPdfBase64("not base64!"), null);
  assertEquals(checkedPdfBase64(42), null);
  const tooBig = "JVBERi0" + "A".repeat(Math.ceil((MAX_PDF_BYTES * 4) / 3) + 8);
  assertEquals(checkedPdfBase64(tooBig.slice(0, tooBig.length - (tooBig.length % 4))), null);
});

Deno.test("invoice file names keep only safe characters", () => {
  assertEquals(invoiceFileName("RE-2026-0001"), "RE-2026-0001.pdf");
  assertEquals(invoiceFileName("RE/2026 1"), "RE_2026_1.pdf");
});

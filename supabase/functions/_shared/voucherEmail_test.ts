import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";
import { type BookingVoucher, injectVoucherNote, returnedVouchersHtml, voucherNoteHtml } from "./voucherEmail.ts";
import { renderBuiltIn } from "./bookingEmailTemplates.ts";
import { decideSend } from "./notificationRules.ts";

const VALUE: BookingVoucher = {
  code: "SAT-AB12", cardType: "value", returned: false, balanceCents: 4500, remainingVisits: 0, expiresAt: "2027-12-31T12:00:00Z",
};
const PASS: BookingVoucher = {
  code: "SAT-<X>", cardType: "service_pass", returned: true, balanceCents: 0, remainingVisits: 2, expiresAt: null,
};

Deno.test("cancellation note names held vouchers and is empty without them", () => {
  assertStringIncludes(voucherNoteHtml([VALUE], "de"), "<strong>SAT-AB12</strong>");
  assertStringIncludes(voucherNoteHtml([VALUE], "de"), "kurze E-Mail");
  assertEquals(voucherNoteHtml([{ ...VALUE, returned: true }], "de"), "");
  assertEquals(voucherNoteHtml([], "en"), "");
});

Deno.test("returned list shows balance, visits and expiry, escaped", () => {
  const html = returnedVouchersHtml([{ ...VALUE, returned: true }, PASS], "de", "EUR");
  assertStringIncludes(html, "45,00");
  assertStringIncludes(html, "2 Besuche");
  assertStringIncludes(html, "31. Dezember 2027");
  assertStringIncludes(html, "ohne Ablaufdatum");
  assertStringIncludes(html, "SAT-&lt;X&gt;");
  assertEquals(returnedVouchersHtml([VALUE], "de", "EUR"), "");
});

Deno.test("note goes after the appointment table of a custom template", () => {
  const template = "<html><body><h1>Storniert</h1><table><tr><td>{{booking_time}}</td></tr></table><p>Bis bald</p></body></html>";
  const filled = template.replace("{{booking_time}}", "10:00");
  const out = injectVoucherNote(template, filled, "<p>NOTE</p>");
  assert(out.indexOf("NOTE") > out.indexOf("</table>") && out.indexOf("NOTE") < out.indexOf("Bis bald"));
});

Deno.test("note is not added twice when the template has the placeholder; falls back to </body>", () => {
  assertEquals(injectVoucherNote("a {{voucher_note}}", "a <p>N</p>", "<p>N</p>"), "a <p>N</p>");
  assertEquals(injectVoucherNote("<body>x</body>", "<body>x</body>", "<p>N</p>"), "<body>x<p>N</p></body>");
});

Deno.test("built-in voucher email has the list and no cancel link or appointment table", () => {
  const { subject, html } = renderBuiltIn("voucher_returned", "de", {
    customer_name: "Anna", business_name: "SATUUU99", booking_date: "Montag", voucher_list: "<table>LIST</table>",
    rebook_link: "https://satuuu99.de", cancellation_link: "https://x/cancel?id=1",
  });
  assertEquals(subject, "Ihr Gutschein bei SATUUU99 ist wieder gültig");
  assertStringIncludes(html, "LIST");
  assert(!html.includes("/cancel?id="));
  assert(!html.includes("Behandlung"));
});

Deno.test("voucher email goes out whatever the booking status", () => {
  for (const status of ["cancelled", "confirmed", "completed"]) {
    assertEquals(decideSend({ event: "voucher_returned", bookingDate: "2026-12-20", startTime: "10:00" },
      { status, bookingDate: "2026-12-20", startTime: "10:00" }).send, true);
  }
});

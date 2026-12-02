import { assertEquals } from "jsr:@std/assert@1";
import { nextAllowList, redirectEntry } from "./authRedirects.ts";

Deno.test("adds a shop domain once and keeps existing entries", () => {
  const current = "https://*.zennohq.com/**,https://book.zennohq.com/**";
  const after = nextAllowList(current, "Shop.Example.de", true);
  assertEquals(after, `${current},https://shop.example.de/**`);
  assertEquals(nextAllowList(after, "shop.example.de", true), after);
});

Deno.test("removes only that shop domain", () => {
  const current = `https://book.zennohq.com/**,${redirectEntry("shop.example.de")},https://other.de/**`;
  assertEquals(nextAllowList(current, "shop.example.de", false), "https://book.zennohq.com/**,https://other.de/**");
});

Deno.test("handles an empty list", () => {
  assertEquals(nextAllowList("", "a.de", true), "https://a.de/**");
  assertEquals(nextAllowList("", "a.de", false), "");
});

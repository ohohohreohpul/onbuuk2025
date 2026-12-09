# Zenno Partner Program: white label + earning for resellers

Status: building, agency first. Slices 1 and 2 done on branch feat/agency-white-label (not live): agency portal, assist mode, white label on booking pages/admin/help/plan/emails, agency address <slug>.zennohq.com + own domain (agency-domain function), branded password-only login. Open in slice 2: agency email sender fallback, password-reset links land on Zenno's domain (Supabase redirect allow-list), guests still see <shop>.zennohq.com unless the shop has its own domain.
agent sold mostly through agencies). Decisions: `docs/DECISIONS.md`, specs
`scripts/decisions/2026-11-13-agency-plan-and-local-seo.json` and
`scripts/decisions/2026-11-19-reseller-program.json`.

## The idea

An entrepreneur finds local businesses (salons, spas, studios), shows them a ready demo of their own
shop, and sells them Zenno under the entrepreneur's own brand at the entrepreneur's own price. Zenno
charges the reseller a flat wholesale fee. Pitch: 10 clients at 199 € = 1,990 € a month against a
297 € fee.

## Decisions (2026-11-19, Jev)

| Decision | Outcome | Confidence |
|---|---|---|
| Build order | **Agency first.** Local SEO (PR 5) waits. | 0.98 |
| Agency pricing | **Agency 297 €/mo** incl. 10 client shops (Social features + 1,000 AI replies each), **+29 € per extra shop**. **Agency Unlimited 497 €/mo.** Yearly discounted. | 0.88 |
| Client billing v1 | **Managed mode first:** the agency pays Zenno and invoices its clients itself; it sets each client's plan and AI allowance. **v2: Stripe Connect rebilling** (agency prices, automatic delivery). | 0.92 |
| Affiliate program | **Yes, after agency v1:** 30 % recurring for 12 months, referral code, monthly payout report. | 0.83 |
| Sales tool | **Shop from website:** paste a prospect's site or Maps link, AI drafts the shop, share a branded demo link, the prospect claims it. | 0.96 |
| White label v1 | **Full surface:** agency name, logo, favicon, colours on login, admin, booking pages, emails, PDFs, AI receptionist; agency subdomain and own domain. | 0.73 |

Still valid from 2026-11-13: Zenno takes no cut of retail; AI credits come from an agency pool.

## How access works (one login, many shops)

Every shop's security rules use `get_admin_business_id()`, which returned one shop per login. It now
honours an `x-zenno-business` request header **only when that login has an active admin row in that
shop**. The app sends the header for the shop that's open. The same change unlocks the parked
multi-store switcher (Ailadda's two shops).

Agency staff open a client shop through `agency_open_client()`, which gives them an `agency` role admin
row in that shop ("assist mode", no client password). All existing shop screens and rules work
unchanged. Removing a member from the agency deactivates those rows.

## Slices

1. **Foundation (this PR):** `agencies`, `agency_members`, `businesses.agency_id`; header-aware
   `get_admin_business_id()`; RPCs to create, list and open clients and set a client's plan and AI
   allowance; agency-managed shops count as paid while the agency is active; agency portal
   (`/agency`): client list with setup progress, new client, open client, branding settings.
2. **White label surface:** brand resolver by host (agency subdomain or own domain) for login and
   admin; booking pages show the agency (or nothing) instead of PoweredByZenno; emails from the agency
   sender name and support address; invoices, gift-card PDFs, AI receptionist.
3. **Shop from website:** AI import of services, prices, hours, photos; demo link; claim flow that
   invites the owner.
4. **Agency billing:** Stripe subscription for Agency / Unlimited on Zenno's account, extra-shop
   quantity, credit pool top-ups; grace period, then pause new bookings if the agency lapses.
5. **Stripe Connect rebilling (v2)** and **affiliate program**.

## Open items

- Agency pricing in Stripe (Products/Prices) and the yearly discount.
- Who keeps client data if an agency leaves (default: the shop owner keeps the shop and moves to a
  direct Zenno plan).
- Zernio cost per client for Social features inside 297 €.
- Design partner: Clue One as the first agency.

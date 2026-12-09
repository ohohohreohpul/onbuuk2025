# Zenno Sites — website builder, local ranking, agency white label

Status: plan, nothing built. Drafted 2026-11-05. Decisions made by Jev are logged in `docs/DECISIONS.md`
(spec: `scripts/decisions/2026-11-05-sites-ranking-agency.json`).

## The idea

Today a shop on Zenno gets a booking page. With Sites it gets its own website: it books itself, it shows
up in local search and AI answers, and it lives on the shop's own domain. A shop listed on Treatwell or
Planity builds ranking for the marketplace's domain. A shop on Zenno Sites builds ranking for its own.

Three pillars, built in this order:

1. **Build & host**: a Wix-style editor with preset pages for each vertical, AI copy, and SEO/GEO schema
   switched on by default. Hosted by us on a Zenno subdomain or the shop's own domain.
2. **Rank**: tools that make each site win local and AI search, plus visibility reporting.
3. **Agency white label**: agencies run many client shops under their own brand.

## Decisions (Jev, jev-1.14.0)

| Decision | Outcome | Confidence |
|---|---|---|
| Builder | **Puck** (MIT, React). Pages are stored as JSON blocks and rendered server-side by us | 0.92 |
| Staging | **Separate Supabase staging project + Vercel staging environment** | 1.00 |
| First slice | **Site core** (multi-page site from presets, schema, AI copy, sitemap, domains) | 0.96 |
| Agency tiers | **10 / 30 / 100 client businesses**, custom above that | 0.70 |
| Packaging | **Website included in the 49 € Zenno plan**. Free plan gets a subdomain page with a Zenno badge | 0.91 |

Why Puck over a freeform HTML builder like GrapesJS: we own the render step. Every block is our own
React component, so schema, heading order, alt text, image sizes and Core Web Vitals can't be broken by
the user. Freeform HTML gives more freedom but no guarantees, and user HTML has to be sanitised (XSS).
**Open assumption:** "the open-source builder we have" was taken to be Puck. If it's another one, the
adapter boundary stays the same: blocks in, server-rendered HTML out.

## What already exists (reuse, don't rebuild)

- `api/shop-page.ts` + `api/_lib/agentSeo.ts`: server-rendered shop page with LocalBusiness/vertical
  `@type`, PostalAddress, OpeningHours, Offer/Service, ReserveAction JSON-LD. Tested in `agentSeo.test.ts`.
- `/llms.txt`, `/ai-booking`, and the agent API `/agent/v1/*`. AI agents can already read and book.
- Custom domains through the Vercel API (`custom-domain`, `verify-custom-domain`, `check-ssl-status`).
- Multi-store account switcher, per-store billing, and `PoweredByZenno.tsx` (white label hides it).
- CRM automatic emails: the base for review requests after a visit.

Sites extends `agentSeo.ts`. It does not create a second schema system.

---

## Phase 0: Staging (before any Sites code)

Goal: no Sites change reaches the shared production database or real salons until it has passed in
staging. This also guards against a repeat of the September outage.

1. New Supabase project `zenno-staging` (same account as Zenno prod).
2. Schema: `pg_dump --schema-only` from prod, then apply it to staging. Don't use `db push`, because
   migration history is out of sync with live. After that, every Sites migration lands in staging first.
3. Seed: 3 made-up shops ("Sabai Spa", a hair salon, a nail studio). Never copy real customer data.
4. Vercel: a custom environment `staging` on its own domain (e.g. `staging.zenno.app`, plus
   `*.staging-sites.zenno.app` for site subdomains) with its own env vars: staging Supabase URL and keys,
   **Stripe test mode**, email sending to a sandbox inbox only, a separate TypeSafe/Gemini key with a
   low cap.
5. Edge functions deploy to staging through the same one-command flow, pointed at the staging ref.
6. A smoke script (extend `scripts/agent-e2e.mjs`): booking, gift card, agent hold→confirm, site publish,
   domain verify. It has to pass on staging before any production deploy.

**Exit gate:** a full booking plus a gift-card purchase works end to end on staging using test Stripe.

## Phase 1: Site core (first slice)

**Data model** (new tables, all scoped by RLS to `business_id`):

- `sites`: one per business; theme tokens, language(s), status `draft|published`, `noindex` flag.
- `site_pages`: slug, page type, Puck JSON `draft` + `published`, SEO title/description overrides.
- `site_page_versions`: publish history, with one-click rollback.
- Reuse the existing custom-domain records for `site_domains`.

**Editor (admin, new "Website" area):**

- Puck with a fixed Zenno block library: Hero, Services (live from treatments), Prices, Team (live
  specialists), Booking widget (live availability), Gift cards, Reviews, FAQ, Gallery, Map/Opening hours,
  Contact, Text/Image.
- Vertical presets: spa/massage, hair, nails/beauty, physio, barber. Each preset is a full 5-page site:
  Home, Services, About, Contact, Book.
- AI onboarding: owner enters name, address, vertical and a few sentences. The AI writes the copy and
  FAQ in the shop's voice (DE/EN/TH), the owner edits, then publishes. The AI writes as the shop and
  never says it is AI.
- Draft and preview URLs are always `noindex`. Only Publish makes a page indexable.

**Rendering (Vercel function, extends `api/shop-page.ts`):**

- Host → business → site → page. Real HTML is returned on the first response (no SPA shell for crawlers).
- Every page automatically gets: correct LocalBusiness subtype, `Service` + `Offer` per treatment with
  live prices, `FAQPage` from the FAQ block, `BreadcrumbList`, `ReserveAction`, canonical, OG/Twitter
  tags, `hreflang` for each language.
- Per site: `sitemap.xml`, `robots.txt`, `llms.txt` (extending what exists).
- Performance budget: LCP < 2.5 s and CLS < 0.1 on mobile. Images resized/WebP, one font family.
- **Never** emit review-star markup for the shop's own reviews (Google ignores self-serving LocalBusiness
  review stars and can penalise them). Show reviews as content only.
- No auto-generated "service + city" doorway pages. Location pages only for real addresses.

**Hosting:** `{slug}.sites.zenno.app` by default, own domain via the existing flow. If a site is live,
`/` serves the site and booking stays at `/book`. Existing shops without a site see no change.

**Exit gate (staging):** the 3 seed shops publish; Google Rich Results Test and Schema.org validator pass
on every page type; Lighthouse mobile ≥ 90 for performance and SEO; booking from the site works; a
rollback restores the previous version.

## Phase 2: Rank

- **Google Business Profile:** connect it and keep name, address, phone, hours and services in sync from
  Zenno. The website link and booking link point to the owned site. (GBP API access must be applied for
  early because Google approval takes weeks.)
- **Reviews:** a review request email after a completed visit (CRM automations), with the link to the
  shop's Google review page. This is the biggest local-pack lever.
- **Visibility report** per shop: indexed pages (Search Console connect), a monthly geo-grid rank for 3–5
  keywords like "Thai massage Eimsbüttel", and an AI answer check ("best massage near …" in
  ChatGPT/Perplexity/Gemini). The data provider costs money per check, so it's capped per plan.
- **Content helper:** suggests FAQs and service descriptions from real booking questions the AI
  receptionist got.
- Later: Reserve with Google (partner program) and Apple/Bing listings.

**Honest promise for marketing:** we can't guarantee "rank #1". What we can say is that the shop owns its
domain, schema is complete from day one, the Google profile stays in sync, and reviews keep coming in.
Treatwell will still often win generic city-wide terms. Shops win on their brand name, "service +
neighbourhood", the map pack, and AI answers.

**Exit gate:** a GBP sync round-trip works on a test profile, and the report runs for the seed shops
within its cost cap.

## Phase 3: Agency white label

**Model:**

- `agencies`: brand name, logo, colours, dashboard domain (e.g. `app.agency.de`), sender email domain,
  support contact.
- `agency_members` (agency staff roles) and `agency_clients` (agency ↔ business, role `managed`).
- The agency creates client shops, opens them through the existing store switcher, and edits their sites.
  Client owners can be invited with limited rights.
- White label hides `PoweredByZenno`, Zenno names in emails, invoices and the dashboard, and the
  AI receptionist branding.

**Tiers (Jev: 10/30/100). Prices below are a proposal that still needs pricing sign-off:**

| Tier | Client businesses | Proposed price/month | Per client |
|---|---|---|---|
| Agency Starter | up to 10 | 299 € | ~30 € |
| Agency Growth | up to 30 | 699 € | ~23 € |
| Agency Scale | up to 100 | 1,890 € | ~19 € |
| Custom | 100+ | on request | n/a |

Each client still gets the full Zenno plan (bookings, site, 1,000 AI replies). Agencies resell at their
own price, typically 79–149 €. v1 billing: the agency pays Zenno and bills its clients itself. Stripe
Connect resale comes later. Limits are enforced by a DB trigger, the same way Free-plan limits are.

**Exit gate:** in staging, a test agency on its own domain manages 3 clients, and no Zenno branding is
visible anywhere a client or guest looks (dashboard, site, emails, PDF gift cards, chat).

---

## Production rollout (after each phase's staging gate)

1. Migration to prod using the one-command flow; read-only verification afterwards.
2. Feature flag `sites_enabled` per business, off for everyone.
3. Pilot: Zenno Demo Studio + 1–2 friendly shops, two weeks, watching bookings per day against the
   previous weeks (the alarm for a September-style outage).
4. Opt-in for all paid shops, then default for new signups.
5. Agency: 1 design-partner agency (our own agency work) before it's sold.

Rollback at every step: turn off the flag and `/` serves the old shop page again. Sites data stays.

## Risks

| Risk | Mitigation |
|---|---|
| Sites breaks bookings on the shared prod DB | Staging gate + smoke script + per-shop flag + booking-volume alarm |
| Duplicate content (subdomain + own domain + old page) | One canonical per page, 301 from subdomain once own domain is verified |
| AI copy invents facts (prices, claims) | Prices/hours are live data, not AI text; owner approves copy before publish |
| GBP API approval delay | Apply in Phase 0 |
| Rank/AI-check costs | Per-plan caps, monthly not daily |
| Agency client data leakage | RLS by `agency_clients`; tests that one agency can't read another's shops |

## Build order checklist

- [ ] Phase 0 staging project, env, seed, smoke script
- [ ] Phase 1 schema (sites, pages, versions) in staging
- [ ] Puck editor + block library + presets
- [ ] Server renderer + schema/sitemap/llms per site
- [ ] AI onboarding copy
- [ ] Phase 1 staging gate → pilot
- [ ] Phase 2 GBP application (start in Phase 0), sync, reviews, report
- [ ] Phase 3 agencies, branding, tiers, limits

# iOS app (RERD)

RERD's shop admin as an iPhone and iPad app. It is white label: it never shows Zenno (name, icon, launch screen, login, texts). It is the same React code as the web app, shipped inside a native shell ([Capacitor](https://capacitorjs.com)). The web build is unchanged for browsers.

## Decisions

### Wrapping: Capacitor, with the pages inside the app

Capacitor runs the existing Vite build in a native web view and adds native features as plugins (share sheet, in-app browser, deep links, later push). The alternatives were:

- a rewrite in Swift or React Native: months of work, and every admin screen would exist twice;
- a web view that loads the live site: Apple rejects that under 4.2 (an app that is just a website), and it fails without a network.

The pages ship inside the app (`webDir: dist`). The app does not load book.zennohq.com. As a result:

- it opens without a network;
- it does not depend on Vercel;
- it passes review as a real app.

The cost is that UI changes reach the app only with an app release. Data still comes live from Supabase. If releases become too slow, a live-update service (Capgo or Appflow) can push new web bundles later.

### What goes in the app

| In the app | Stays on the web |
| --- | --- |
| Shop admin and POS: calendar, QuickPay, customers, gift-card QR scanning | Customer booking pages (customers never install an app to book) |
| Staff app (`/staff`) and Personal: clock-in, documents | Sign-up, plans and billing (see Payments) |
| Agency portal, for agency members who log in | Super admin, marketing landing page |

The app opens on the login, not on the landing page. After login the existing code routes to `/admin`, `/staff` or `/agency`.

### Login

- **Email and password** work inside the app as they do on the web: Supabase stores the session in the web view's storage, and the app stays logged in.
- **Email links** (magic link, password reset, invite) can't return to `capacitor://localhost`. In the app, `authReturnUrl` sends them through the existing `/auth/continue` hand-off to app.rerd.io. Today those links open in Safari.
- **Universal links** (still to set up, see below) will open those same https links in the app. `src/lib/native/nativeShell.ts` already handles them: a link to our own host opens that page inside the app.
- **Google sign-in is hidden in the app** for now. Google refuses sign-ins inside an app's web view, and Apple's rule 4.8 would then also require Sign in with Apple. The plumbing for it is built and tested: the `rerd://auth-callback` scheme, and `parseDeepLink` plus `setSession`/`exchangeCodeForSession` when the system browser returns. Turning it on later needs two things:
  1. Add `rerd://auth-callback` to Supabase Auth → URL configuration → redirect URLs.
  2. Add Sign in with Apple next to Google.

### White label (agencies)

Agency clients must never see "Zenno". The App Store listing, app name and icon are all visible before login, so one Zenno app can't serve RERD's clients. Two rules set the shape:

- Apple 4.2.6: apps made from a template are rejected unless the company whose content it is submits them. So per-shop apps are out, and an agency's app must come from the agency's own Apple developer account.
- A single neutral app ("Salon Kasse") would still show the seller's name, and Apple treats look-alike copies as spam (4.3).

**Decision: this project builds RERD's app.** RERD submits it from RERD's own Apple developer account.

- **Name:** "RERD".
- **Bundle id:** `io.rerd.app`.
- **Link scheme:** `rerd://`.
- **Icon:** RERD's R tile from `public/brands/rerd`.
- **Launch screen:** ivory, with the RERD lockup.

`npm run ios:build` sets `VITE_NATIVE_AGENCY_HOST=app.rerd.io`, so the app behaves like RERD's web address:

- same agency lookup (`get_agency_for_host`) and RERD's logo on the login;
- texts and plan names say "RERD" ("RERD Social");
- login emails come from RERD's mailbox and return through app.rerd.io.

Another brand later (Zenno's own app, or a second agency) builds from the same project. It needs other values for `NATIVE_APP_ID`, `NATIVE_APP_NAME`, `VITE_NATIVE_AGENCY_HOST` and `VITE_NATIVE_URL_SCHEME`, plus its own icon, display name and URL scheme in `Info.plist`. In practice that means a separate Xcode target or a copy of `ios/`.

The shop's own branding inside the admin already comes from the shop (no Zenno flash for agency clients), so the app shows the right brand after login.

### Push notifications for new bookings

Not in step 1. Plan:

1. Add `@capacitor/push-notifications` and the Push Notifications capability. This needs the Apple account, see below.
2. A `device_tokens` table (user, business, token, platform). The app saves its token after login and deletes it on logout.
3. A database webhook on `bookings` insert calls an edge function. The function sends to APNs with a token-based key (`.p8`), which is stored as a Supabase secret.

The `.p8` key is the one secret this needs. Apple only issues it to the account owner. See the open items.

### Payments and App Store rules

- **Payments for in-person services and goods** must not use Apple's in-app purchase; Stripe and PayPal are correct (rule 3.1.3(e)). This covers QuickPay, deposits, gift cards for a salon, and no-show fees. Stripe/PayPal checkouts that leave the app open in Safari or the in-app browser, then return to the web pages. That is fine for staff-side payment links.
- **The platform subscription** (plans, upgrades) is a digital service, so inside the app it would need Apple in-app purchase. The app therefore must not sell or link to plan purchases. Shops buy plans on the web and then use the app (rule 3.1.3(b), multiplatform). **Still to do before submission:** hide the plan/upgrade and billing screens when `isNativeApp()` is true, including "upgrade" banners and locked-feature prompts.
- Tap to Pay on iPhone (Stripe Terminal) is a later, separate native plugin.

### Offline behaviour

- The app opens and shows its screens without a network, because the pages are inside it.
- Data is live from Supabase. Without a network, lists fail to load, and saving shows the existing error messages. Nothing is queued.
- Offline bookings and QuickPay would need a write queue and conflict rules. That is deliberately out of scope until shops ask for it.
- The web's service worker isn't used in the app (iOS web views do not run it for app pages); `keepAppUpdated` is skipped in the app.

### Safe areas and touch targets

- The web view runs edge to edge (`contentInset: never`, `viewport-fit=cover`).
- The admin layout and the mobile tab bar already pad with `env(safe-area-inset-*)`. Checked in the iPhone 17 Pro simulator: the login sits clear of the Dynamic Island and the home indicator.
- `<html class="native-app">` is set in the app, for any app-only CSS tweaks.
- Apple asks for 44×44 pt touch targets. The auth pages and main buttons meet that; small icon buttons in dense tables still need a pass, see the checklist.

### What App Store review rejects for wrapped web apps, and how this app avoids it

| Risk | This app |
| --- | --- |
| 4.2 minimum functionality ("just a website") | Bundled pages; native share sheet for PDFs/CSV; QR scanning with the camera; next: push notifications and Face ID unlock. Push is the strongest argument and should land before submission. |
| 4.2.6 / 4.3 template or spam apps | One app per brand, each from the brand owner's account (see White label) |
| 5.1.1(v) account deletion | No sign-up in the app, but reviewers still ask for in-app deletion when accounts exist. Add "delete account" (or a request flow) in settings before submission. |
| 3.1.1 digital purchases | Plans are not sold in the app (to do: hide billing screens) |
| 2.1 completeness | Provide a demo shop login in the review notes |
| 4.8 sign in with Apple | No Google button in the app, so not required yet |

## What changed in the code (step 1)

- `capacitor.config.ts`, the `ios/` Xcode project (Swift Package Manager, no CocoaPods), and the scripts `npm run ios:build` (vite build + `cap sync ios`) and `npm run ios:open`.
- `src/lib/native/`:
  - `platform.ts`: `isNativeApp()` and the agency-build host.
  - `files.ts`: PDFs, CSVs and the tax summary. Browsers keep the old behaviour (new tab or download); the app writes the file to its cache and opens the share sheet (Save to Files, Print, Mail, AirDrop). Signed document links open in an in-app browser.
  - `authDeepLink.ts`: tested parser for `rerd://` and universal links.
  - `nativeShell.ts`: status bar and link handling, started from `bootstrap.tsx`.
- `PortalHeader` (agency portal) keeps clear of the status bar and Dynamic Island.
- `tenantHost.isDevHost` is false in the app, so links point at the live addresses, not `localhost`.
- `authReturnUrl` in the app returns to the web app or the agency address.
- `App.tsx`: the app opens on the login. `BusinessLogin` hides "back", sign-up and Google in the app.
- `TenantProvider`: an agency build resolves as that agency's address.
- `Info.plist`: name RERD, German as the main language, the `rerd` URL scheme, camera and photo texts (QR scanning, Personal uploads), and `ITSAppUsesNonExemptEncryption = false` (only standard HTTPS).
- File uploads in Personal use the normal file input, which in the app offers camera, photo library and Files.

Checked: `tsc` (no new errors; main already has 69), `vitest` (all pass, 5 new), `vite build`. The app builds and runs in the iPhone 17 Pro simulator (iOS 26.5):

- The home screen shows the RERD icon and name.
- It opens on RERD's login page.
- A deep link opens the app, reaches Supabase and returns to the login with Supabase's answer.
- The owner signed in and the RERD agency portal loaded with live data. That was before the switch to the RERD build; after it, the login page shows RERD.

### Run it

```bash
npm run ios:build
```

```bash
npm run ios:open
```

Then pick a simulator in Xcode and press Run. The build reads `VITE_SUPABASE_*` from `.env`, like the web build.

## Left before App Store submission

| Item | Who |
| --- | --- |
| Apple Developer Program membership for **RERD's** company (99 €/year, D-U-N-S number for a company account). It must be RERD's own account, not Zenno's (Apple 4.2.6). | **RERD / user**: only the company can enrol |
| Confirm the bundle id `io.rerd.app` and register it in RERD's developer account | **User** confirms, Claude can change it in the project |
| Signing team in Xcode (`DEVELOPMENT_TEAM`) | Claude, once the account exists |
| App icon and launch screen: done from RERD's brand files | **User** approves |
| Hide plans, billing and upgrade prompts in the app | Claude |
| Account deletion (or a deletion request) in settings | Claude |
| Push notifications for new bookings (APNs key, table, edge function) | Claude builds; **user** creates the APNs `.p8` key in the Apple account and adds it as a Supabase secret (Apple only lets the account holder do this) |
| Universal links: `apple-app-site-association` on app.rerd.io plus the Associated Domains capability | Claude, once the Team ID is known |
| Touch-target pass on dense admin tables (44 pt) and an iPad layout check | Claude |
| App Store privacy labels: email, name, phone of customers (app functionality), no tracking; the Meta pixel never runs in the app | Claude drafts; **user** submits in App Store Connect |
| Privacy policy and support URLs (existing legal pages) | Claude points to them; **user** confirms |
| Review notes: what the app is (B2B salon admin), that payments are for in-person services, a demo shop login | Claude writes; **user** creates the demo shop account |
| Screenshots (6.9" iPhone, 13" iPad) | Claude from the simulator |
| TestFlight build and submission | **User** (account owner) or Claude via Xcode once signing works |
| Later: Google sign-in with Sign in with Apple (add `rerd://auth-callback` to Supabase redirect URLs) | Claude; the redirect URL is a one-time dashboard setting |

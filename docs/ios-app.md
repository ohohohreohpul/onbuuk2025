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

Built; switched on once the Apple account exists:

1. **App:** `@capacitor/push-notifications`, `App.entitlements` (`aps-environment`) and the token hand-over in `AppDelegate.swift`. `src/lib/native/push.ts` asks once for permission after sign-in, saves the token (`register_device_token`) and removes it on logout (`adminAuth.logout`). Tapping a push opens the admin.
2. **Database:** `device_tokens` (migration `20261224170000_device_tokens.sql`): token, user, email, app id. Only reachable through the two functions.
3. **Sending:** no new trigger. `process-notifications` already handles the new-booking email to the owner (`owner_new_booking`); on its first attempt it also pushes to the phones of the same people (`_shared/apnsPush.ts`, token-based APNs). A push failure never delays or repeats the email.

Without the secrets `APNS_KEY_P8`, `APNS_KEY_ID` and `APNS_TEAM_ID` nothing is sent. Apple only issues the `.p8` key to the account owner.

### Payments and App Store rules

- **Payments for in-person services and goods** must not use Apple's in-app purchase; Stripe and PayPal are correct (rule 3.1.3(e)). This covers QuickPay, deposits, gift cards for a salon, and no-show fees. Stripe/PayPal checkouts that leave the app open in Safari or the in-app browser, then return to the web pages. That is fine for staff-side payment links.
- **The platform subscription** (plans, upgrades, AI-reply packs) is digital, so inside the app it would need Apple in-app purchase. The app therefore sells none of it and names no way to buy it; shops manage plans on the web (rule 3.1.3(b)). `canSellPlans()` (false in the app) hides: the plan tab in settings, the plan line and upgrade button in the menu, AI-reply packs, "Upgrade" buttons, and "upgrade to Pro" texts (replaced by "not included in your current plan"). A shop without a plan sees a neutral "no active plan" screen with no price and no brand instead of the trial screen.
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
- Apple asks for 44×44 pt touch targets. In the app every icon-only button gets a 44×44 pt touch area (CSS in `index.css`, `.native-app` only); the icon itself keeps its size.
- A frosted strip sits behind the clock in the app, so scrolled content never runs under it.

### What App Store review rejects for wrapped web apps, and how this app avoids it

| Risk | This app |
| --- | --- |
| 4.2 minimum functionality ("just a website") | Bundled pages; native share sheet for PDFs/CSV; QR scanning with the camera; next: push notifications and Face ID unlock. Push is the strongest argument and should land before submission. |
| 4.2.6 / 4.3 template or spam apps | One app per brand, each from the brand owner's account (see White label) |
| 5.1.1(v) account deletion | Settings → Konto → "Konto löschen": a deletion request (migration `20261224160000_account_deletion_requests.sql`) the team completes within 30 days. Records a shop must keep by law stay for that period. Also on the web. |
| 3.1.1 digital purchases | Nothing digital is sold or linked in the app (`canSellPlans()`) |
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

### Release (TestFlight)

The app ships from **Jiranan Panlanatiyarak's** developer account (team `6R7VM3W44A`); the App Store lists that name as the seller. `io.rerd.app` is registered there.

```bash
npm run ios:release
```

```bash
cd ios/App && xcodebuild -project App.xcodeproj -scheme App -configuration Release -destination "generic/platform=iOS" -archivePath build/RERD.xcarchive -allowProvisioningUpdates archive
```

```bash
cd ios/App && xcodebuild -exportArchive -archivePath build/RERD.xcarchive -exportOptionsPlist ../ExportOptions.plist -exportPath build/export -allowProvisioningUpdates
```

`ios:release` turns off web debugging. The upload raises the build number itself.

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
| Developer account | Done: the user's account (team `6R7VM3W44A`), decided 2026-12-24. Seller shown: Jiranan Panlanatiyarak |
| Bundle id `io.rerd.app` registered, signing team set | Done; release archive builds |
| App entry in App Store Connect (name RERD, bundle id `io.rerd.app`, SKU `rerd-ios`, German) | Done 2026-12-24 |
| First build (1.0) uploaded to TestFlight | Done 2026-12-24. Build with Xcode 27 / iOS 27 SDK from April 2027 (Apple's rule) |
| App icon and launch screen: done from RERD's brand files | **User** approves |
| Hide plans, billing and upgrade prompts in the app | Done |
| Account deletion request in settings | Done (code). **Apply** migration `20261224160000` when merging; the team completes requests (super admin reads `account_deletion_requests`) |
| Push notifications for new bookings | Built. **Apply** migration `20261224170000` and redeploy `process-notifications`; **user** creates the APNs `.p8` key in RERD's Apple account and adds the three `APNS_*` secrets in Supabase |
| Universal links: `apple-app-site-association` on app.rerd.io plus the Associated Domains capability | Claude, once the Team ID is known |
| Touch targets (44 pt) | Done for icon-only buttons. iPad layout check still open (Claude) |
| App Store privacy labels, listing texts, review notes | Drafted in `docs/app-store.md`; **user** pastes them into App Store Connect |
| Privacy policy and support URLs (existing legal pages) | Claude points to them; **user** confirms |
| Review notes: what the app is (B2B salon admin), that payments are for in-person services, a demo shop login | Claude writes; **user** creates the demo shop account |
| Screenshots (6.9" iPhone, 13" iPad) | Claude from the simulator, **after the demo studio exists** (real shops show real customers) |
| TestFlight build and submission | **User** (account owner) or Claude via Xcode once signing works |
| Later: Google sign-in with Sign in with Apple (add `rerd://auth-callback` to Supabase redirect URLs) | Claude; the redirect URL is a one-time dashboard setting |

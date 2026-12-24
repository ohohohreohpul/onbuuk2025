# App Store submission (RERD app)

Drafts to paste into App Store Connect (the RERD app entry exists since 2026-12-24). See `docs/ios-app.md` for how the app is built and what is still open.

## App information

| Field | Value |
| --- | --- |
| Name | RERD |
| Subtitle (30 chars) | Termine, Kasse und Kunden |
| Bundle ID | `io.rerd.app` |
| Primary language | German |
| Category | Business (secondary: Productivity) |
| Age rating | 4+ (no objectionable content; answer "No" to every question) |
| Price | Free (the app sells nothing; shops are customers of RERD) |
| Privacy policy URL | https://rerd.io/privacy/ |
| Support URL | https://rerd.io/imprint/; support email hello@rerd.io |

## Description (German)

> RERD ist die Verwaltung für Ihr Studio: Termine, Kasse, Kunden und Team in einer App.
>
> • Kalender für Tag, Woche und Monat, mit allen Mitarbeitenden auf einen Blick
> • Termine eintragen, verschieben und Zeiten blockieren
> • Kasse vor Ort: Zahlungen erfassen, Gutscheine einlösen (QR-Code mit der Kamera)
> • Kundenkartei mit Verlauf und Notizen
> • Zu erledigen: offene Zahlungen und Termine, die noch bestätigt werden müssen
> • Personal: Arbeitszeiten und Unterlagen
> • Mitteilung bei jeder neuen Buchung
>
> Für Studios, die RERD bereits nutzen. Melden Sie sich mit den Zugangsdaten Ihres Studios an.

Keywords (100 chars): `Termine,Kalender,Kasse,Studio,Massage,Kosmetik,Salon,Buchung,Kunden,Gutscheine,Team`

Promotional text: `Ihr Studio in der Hosentasche: Termine, Kasse und Kunden, immer dabei.`

## App privacy ("nutrition label")

Tracking: **No**. The Meta pixel and the consent banner do not run in the app (`bootstrap.tsx`).

| Data type | Collected | Linked to the user | Purpose |
| --- | --- | --- | --- |
| Contact info: name, email address | Yes (the signed-in team member) | Yes | App functionality |
| Contact info: phone number | Yes (shop customers entered by the shop) | Yes | App functionality |
| User content: other (booking notes, customer notes, uploaded staff documents and photos) | Yes | Yes | App functionality |
| Identifiers: user ID | Yes | Yes | App functionality |
| Identifiers: device ID (push token) | Yes | Yes | App functionality (new-booking notifications) |
| Purchases | No (payments of shop customers run through Stripe/PayPal on the web; the app does not handle card data) | | |
| Location, health, browsing history, contacts, diagnostics | No | | |

Data of shop customers is entered by the shop. Answer for it as "collected" because it is stored on our servers and shown in the app.

## Review notes (for Apple)

> RERD is a business app for massage and beauty studios that use RERD's booking system. Staff use it to manage appointments, check in customers, record in-person payments and redeem gift cards.
>
> Accounts are created by the studio (no sign-up in the app). Demo login: `appreview@rerd.io` in the Sign-in Information fields (demo studio "Studio Mila", filled with sample data).
>
> Payments: the app does not sell digital goods or subscriptions. Payments recorded in the app are for in-person services at the studio (guideline 3.1.3(e)). Studios manage their RERD plan outside the app; the app shows no prices or links for plans.
>
> Account deletion: Settings → Konto → "Konto löschen".
>
> Push notifications are used only to tell the studio about new bookings.

## Screenshots

Needed: 6.9" iPhone (1320 × 2868) and 13" iPad (2064 × 2752), 3 to 10 each.

They must not show real customers. Claude takes them from the simulator once the **demo studio** exists:

1. Kalender (Tag) with a few appointments
2. Zu erledigen
3. Kundenkartei
4. Termin eintragen
5. Gutschein einlösen (QR)
6. Personal

## Before pressing "Submit"

- [x] Developer account (team `6R7VM3W44A`), Team ID in Xcode, bundle ID registered, App Store Connect entry created, first build on TestFlight
- [x] APNs key "RERD Push" created (Key ID `44PA8QCJB4`, sandbox and production); `APNS_KEY_ID` and `APNS_TEAM_ID` set in Supabase
- [ ] `APNS_KEY_P8` set in Supabase from `AuthKey_44PA8QCJB4.p8` (Apple lets you download it once: keep a backup)
- [ ] Migrations `20261224160000_account_deletion_requests` and `20261224170000_device_tokens` applied; `process-notifications` redeployed
- [x] Demo studio "Studio Mila" created with sample data (`supabase/seed/app_review_demo_studio.sql`)
- [ ] Demo login `appreview@rerd.io` created in Supabase (Authentication → Add user, auto-confirm, a password you choose); email and password typed into App Review → Sign-in Information
- [ ] Screenshots taken from the demo studio
- [x] Privacy and support URLs confirmed; privacy label published; App Review contact saved (RERD's business phone from the imprint, hello@rerd.io)
- [ ] TestFlight build tested on a real iPhone (login, push, PDF share sheet, QR scan)

# RaktSetu · Rotary's blood donor network

"Rakt Setu" means *blood bridge*. RaktSetu connects voluntary blood donors with patients who need blood across **Rotary District 3170**. An initiative of **Rotary Club of Bhatagram**.

Static site (HTML + vanilla JS) for GitHub Pages, with Firebase (Auth + Firestore) as the backend. Built to become a PWA and then an Android app.

```
index.html            public landing page (live stats, live requests, compatibility checker, FAQ)
app.html              member app: register · sign in · home · request blood · request detail · alerts · profile
admin.html            admin console: overview · verify & notify · members (CSV export) · broadcasts
css/rs.css            design system (midnight wine glass, Rotary Gold accents)
js/config.js          ← the only file to edit: Firebase keys, admin emails, helpline
js/store.js           data layer: PREVIEW (this browser only) or LIVE (Firebase)
js/ui.js              icons, toasts, dialogs, notification helpers
firestore.rules       paste into Firebase → Firestore → Rules → Publish
manifest.webmanifest  PWA manifest     sw.js  service worker (offline shell, notification taps)
assets/               RaktSetu logo + icons, club logo, self-hosted fonts
```

## How it works

1. **Register** as Donor, Receiver or Both (Google, or mobile number + password). Required: name, mobile, gender, age, town, blood group. Each member gets an ID like `RS-7KQ2MX` and a member card.
2. **Profile (optional, any time later):** personal details, donor details (times donated, weight, platelets), health & travel (last travel abroad + country, last tattoo/piercing, last surgery/major illness, conditions, medicines), availability (how far they can travel, best time to call), contacts (alternate, emergency contact) and Rotary membership. A completeness ring nudges members to fill these in.
3. **Request blood**: patient, blood group, donors needed, hospital, operation, last date, fresh/replacement, town, contact.
4. **Admin review is paused.** The request goes live at once and a *matching donors* alert is written with it (compatible blood group, donor role, available; never the requester).
5. Donors see it in **Alerts** and, once home-screen alerts are set up (below), as a **phone notification even when the app is closed**. They tap **I can donate**; their name and number go to the family, who see them on the request page with Call / WhatsApp buttons.
6. Family marks it **Fulfilled**; alerts stop.

Donor eligibility: last donation + 90 days (men) / 120 days (women) is shown as a countdown.

## Home-screen alerts (push) — one-time setup

The app saves each phone's Firebase Cloud Messaging token when the member taps **Turn on alerts**; the Cloud Function in `functions/` sends the push whenever an alert is created.

1. Firebase console → upgrade project **rotary-blood-bank-goa** to the **Blaze** plan (add a billing card; usage at this scale stays in the free tier — set a budget alert of ₹100 to be safe).
2. Project settings → **Cloud Messaging** → Web configuration → **Generate key pair**. Paste the key into `js/config.js` → `push.vapidKey`, commit.
3. On a computer with Node.js 20: `npm i -g firebase-tools`, `firebase login`, then in this repo: `cd functions && npm install && cd .. && firebase deploy --only functions,firestore:rules`.
4. Bump `VERSION` in `sw.js` whenever files change.

iPhone: web push works only after the member adds Life Drop to the Home Screen (iOS 16.4+) and turns on alerts from the installed app.

## Live (since 16 Dec 2026)

Firebase project **rotary-blood-bank-goa** (Firestore in asia-south1 Mumbai, rules from `firestore.rules`, authorised domains rcbloodbank.com + www). Keys are in `js/config.js`.

**Members sign in with Google or with mobile number + password.** Firestore rules must be the current `firestore.rules` (requests go live directly; requesters write their own alert).
- **Continue with Google**, or **mobile number + password** (Sign in / New account tabs on the welcome screen). First-timers then fill a short profile (role, name, mobile, gender, age, town, blood group).
- Mobile accounts use Firebase's Email/Password provider with `<10-digit-mobile>@members.raktsetu.app` as the login (`loginDomain` in `js/config.js`). No SMS or email is sent, so it is free. **Firebase console → Authentication → Sign-in method → Email/Password must be Enabled.**
- Forgotten password: the member contacts the admin; in Firebase console → Authentication → Users, find `<mobile>@members.raktsetu.app` → Reset password / delete so they can re-register.
- Admins open `/admin.html` → **Sign in with Google** with `rcbhatagram@gmail.com` (official) or `maitreyahhh@gmail.com`. To add an admin, add the email in both `js/config.js` (`admins`) and `firestore.rules` (`isAdmin`), then publish the rules in the Firebase console.

## Preview mode (no Firebase keys)

With `firebase.apiKey` empty, everything runs on demo data saved in your own browser. Open `app.html` in one tab and `admin.html` in another: a request raised in the app appears in admin, and approving it pops an alert back in the app.

- Demo member: **9999999999 / demo123**
- Admin: any email, password **demo**
- Admin → Overview → *Reset demo data* restores the demo.

## Deploy on GitHub Pages

Repo **Settings → Pages → Deploy from a branch → `main` / root**. Custom domain **rcbloodbank.com** (`CNAME` file). DNS at GoDaddy: 4 `A` records for `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`; `www` CNAME → `maitreyagoa.github.io`. Add `rcbloodbank.com` and `www.rcbloodbank.com` to Firebase Authorized domains when going live.

## Go live with Firebase (about 15 minutes)

Use a **separate Firebase project** (not the club website's), because Firestore rules are per project.

1. console.firebase.google.com → **Add project** → `raktsetu`.
2. **Firestore Database → Create** → location `asia-south1 (Mumbai)`, production mode.
3. **Authentication → Get started → Email/Password: enable.** (Members sign up themselves; their login is stored as `<mobile>@members.raktsetu.app`, no email is sent.)
   - Users tab → **Add user** `rcbhatagram@gmail.com` with a strong password (the admin).
   - Settings → Authorized domains → add `maitreyagoa.github.io` (and your domain later).
4. **Firestore → Rules** → paste `firestore.rules` → Publish.
5. **Project settings → Your apps → Web** → register → copy the six `firebaseConfig` values into `js/config.js` → commit.
6. Open `admin.html`, sign in, and approve a test request. To add more admins, add their emails in both `js/config.js` and `firestore.rules`.

**Password reset:** Firebase console → Authentication → find `<mobile>@members.raktsetu.app` → Reset password / delete and ask the member to re-register.

## Progressive Web App (installable)

- `manifest.webmanifest`: name *Rotary Blood Bank Goa*, home-screen label *Blood Bank Goa*, any + maskable icons, monochrome badge, shortcuts (Request blood, Open requests, My alerts) and store screenshots (`assets/screens/`).
- `sw.js`: precaches the app shell, network-first pages (always fresh), offline page (`offline.html`), standard Web Push handler (ready for Firebase Cloud Messaging), opens the right screen when a notification is tapped. Bump `VERSION` when you change files so phones get the update; the app shows an "Update ready" toast.
- `js/pwa.js`: registers the service worker, shows the **Install the app** banner (Android/desktop prompt; iPhone gets Share → Add to Home Screen steps), sets the unread count as the app-icon badge.
- **Play Store later:** open pwabuilder.com, enter `https://rcbloodbank.com/app.html`, choose *Android → Generate* (Trusted Web Activity). Upload the `.aab` to Google Play Console (one-time $25 developer fee) and put the generated `assetlinks.json` in `/.well-known/` of this repo.

## Notifications: today vs PWA phase

- **Today:** alerts appear in the app's Alerts tab with a red badge, an in-app pop-up, and a phone notification while RaktSetu is open (after the member taps *Allow*).
- **PWA / Android phase:** true background push to the home screen (app closed) needs Firebase Cloud Messaging plus a small Cloud Function that fires when admin approves. That requires the Firebase Blaze (pay-as-you-go) plan, usually free at this scale. The data model (`broadcasts` with audience targeting) is already built for it.

## Data model (Firestore)

| Collection | What |
|---|---|
| `users/{uid}` | code, name, mobile, gender, age, bloodGroup, roles[], city, area, lastDonation, available, active |
| `requests/{id}` | patient, bloodGroup, component, units, neededBy, urgency, hospital, city, contact, note, status (`pending → approved → fulfilled/closed`, or `rejected`), by |
| `requests/{id}/responses/{uid}` | donors who tapped "I can donate" |
| `broadcasts/{id}` | alerts/announcements: audience (`matching`/`donors`/`receivers`/`all`/`none`), groups[], city, uids[] |
| `meta/stats` | public counters for the landing page |

Blood donation in India is voluntary and unpaid. RaktSetu connects people; it is not a blood bank.

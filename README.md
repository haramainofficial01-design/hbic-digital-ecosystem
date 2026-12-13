# HBIC Digital Ecosystem

[Masjid Bilal](https://hbic.ca/) serves a community in Calgary, Alberta. Families need to know when to leave home for prayer, which class is running and where to find a change to the schedule. A volunteer who updates an iqamah time should only have to enter it once.

Sahl Shafiq built and maintains the ecosystem for Hazrat Bilal Islamic Centre. It brings together the public site, mobile apps, staff publishing tools and shared scheduling code. The server resolves published times and local adjustments. Each client is responsible for keeping its copy current.

## See it in use

- Compare adhan with iqamah on the [daily schedule](https://hbic.ca/prayer-times) and [prayer-room display](https://hbic.ca/display).
- Visit the [Academy entry page](https://hbic.ca/quran-academy), [programs](https://hbic.ca/programs) and [events](https://hbic.ca/events).
- See public screenshots and release details on the [App Store](https://apps.apple.com/ca/app/masjid-bilal/id6790937097) and [Google Play](https://play.google.com/store/apps/details?id=ca.hbic.calgary.app).

These pages show the published products. A branch may contain work that has yet to ship, and the default branch can lag a store release.

## Reuse and permissions

For a timetable at another centre, start with [prayer-timetable](https://github.com/haramainofficial01-design/prayer-timetable). It has its own MIT license and works with a local JSON file. It reads already approved times and needs no HBIC services.

This repository has no project-wide open-source license. Public visibility does not grant general redistribution rights. Obtain permission before adapting code, branding, media, text or data. Third-party terms still apply. The full system uses centre-specific configuration, accounts and integrations.

[Maintainer guide](docs/maintaining.md) · [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md) · [Roadmap](ROADMAP.md) · [Changes](CHANGELOG.md)

## Structure

```text
HBICCalgaryApp/
  apps/
    mobile/       Expo React Native app for iPhone and Android
    admin-web/    Next.js admin dashboard
    public-web/   Next.js public website
  packages/
    shared/       models, default content, prayer helpers, i18n keys
    ui/           shared design tokens
    config/       app and Firebase config keys
  backend/
    firebase/     Firestore rules, indexes, storage rules
    functions/    Firebase Cloud Functions and seed script
  widgets/
    android/      preserved Android native widget source
```

## Local checks for authorized contributors

From the repository root in a clean, isolated environment with Node 24 and npm 11, run

```sh
npm ci --ignore-scripts --no-audit
npm run test:prayer
npm run test:prayer-sync
npm run typecheck
npm run lint
```

Run development servers only after following the [isolation and configuration instructions](docs/maintaining.md). Check the package scripts in the revision you are testing. The following commands start development servers and may use configured network services.

## Run Mobile

```bash
npm run dev:mobile
```

Use a matching Expo development build for features that require native targets.

## Run Public Website

```bash
npm run dev:web
```

Default URL: `http://localhost:3100`

## Run Admin Dashboard

```bash
npm run dev:admin
```

Default URL: `http://localhost:3101`

## Content Publishing

The public website and mobile app read from one published content API:

```text
GET /api/content/published
```

The admin dashboard uses a draft/published workflow:

```text
GET  /api/admin/content/draft
POST /api/admin/content/draft
POST /api/admin/content/publish
```

Storage adapter:

- Active adapter: Firestore through Firebase Admin in `apps/public-web/lib/contentStore.ts`
- Published document: `cmsContent/published`
- Draft document: `cmsContent/draft`
- Version history: `cmsContentVersions/{version}`

Publishing behavior:

- admin edits are saved as draft content first
- public website and mobile app continue reading only published content
- Publish Changes validates content, writes the published document, stores a version copy, advances the shared publication revision, revalidates public pages, and signals registered native clients to refresh widgets/Watch and reconcile prayer alerts
- revalidated paths: `/`, `/prayer-times`, `/events`, `/donate`, `/programs`, `/youth`, `/media`, `/contact`, `/about`

If Firebase Admin credentials are missing, the public website and mobile app fall back to bundled default content. Admin saving and publishing fail clearly until credentials are configured.

## Configuration and data

Use the [maintainer guide](docs/maintaining.md) to set up isolated configuration. Server-side routes check user identity and permissions. Content editing and access to family records have different requirements. See [the authentication review](docs/admin-auth-security-audit.md) and review the code in the target revision.

Never run seed, publish, billing or delivery tasks against real services as part of local setup.

## Updating Prayer and Iqamah

- The server-side effective HBIC schedule is the single prayer source for the TV, website, iOS, Android, Watch, widgets, and complications.
- Automatic prayer and iqamah values come from the existing HBIC Iqamah.ca adapter, with a five-minute server refresh window and last-successful Firestore fallback.
- Active admin overrides take precedence over automatic times. Clearing an override restores the automatic value.
- Authorized caretaker/director/admin users can manually adjust iqamah times through the admin dashboard.
- Mobile/native clients consume the resolved HBIC API and never fetch Iqamah.ca independently.
- Every publish should write to `auditLogs`, including the source status, sync timestamp, manual override status, adjustment notes, and actor.
- Jumu'ah has two khutbah/iqamah entries.
- Ramadan and Eid cards are seasonal and admin-controlled.

See `docs/prayer-master-schedule.md` for the verified flow and failure behavior.

## Donations and Academy tuition

Review donation and tuition flows separately. For public information see the [donation page](https://hbic.ca/donate). Test payment logic with fictional fixtures and isolated adapters. Never use live cards or replay real webhooks in a test.

## Media Videos

Place the Taraweeh recitation clip at:

```text
apps/public-web/public/media/videos/taraweeh-2025-recitation.mp4
```

Optional poster image:

```text
apps/public-web/public/media/videos/taraweeh-2025-recitation-poster.jpg
```

Recommended video:

- MP4 format
- compressed for web delivery
- kept under a reasonable file size where possible
- poster image included for faster first paint and a respectful thumbnail

The public Media page uses an HTML5 video player with controls, `preload="metadata"`, no autoplay, and no looping audio.

HBIC Youth links:

```text
Instagram: https://www.instagram.com/hbicyouth/
YouTube: https://www.youtube.com/@hbicyouth
TikTok: https://www.tiktok.com/@bilalyouth
```

## Notifications

Supported notification types:

- prayer reminder
- iqamah reminder
- Jumu'ah reminder
- announcement
- urgent announcement
- event reminder
- youth program reminder
- sisters program reminder
- Ramadan suhoor reminder
- Ramadan iftar reminder
- Taraweeh reminder
- Eid prayer reminder
- donation campaign reminder
- volunteer opportunity
- media update
- livestream alert
- iqamah change

Urgent announcements are intentionally separate so regular reminders do not become noisy.

Mobile notification support:

- users can save notification preferences on device
- Expo push token registration refreshes on launch and when the native token changes
- notification taps route to the relevant screen such as Prayer, Events, Media, Donate, Youth, or Programs
- local reminder scheduling is available for safe on-device tests
- admin notification sending records Expo ticket IDs and can check delivery receipts
- invalid or unregistered tokens are disabled after receipt processing

Before production push launch:

- enable Firebase on the existing `hbic-calgary-prod` Google Cloud project using an owner account
- register Android package `ca.hbic.calgary.app` and add its Firebase client configuration
- upload a dedicated least-privilege FCM V1 service account to the existing EAS project
- configure APNs for the existing Apple bundle identifier from a paid Apple Developer account
- send notifications from trusted admin/server code only
- never place push service secrets in the mobile app or public website

## Urdu Support

Translation keys live in `packages/shared/src/i18n`.

Current Urdu strings are starter translations for major navigation and prayer words. Expand them with reviewed community translations before launch.

## Assets

Used provided assets:

- main HBIC logo
- HBIC Youth logo
- secondary black HBIC logo
- masjid exterior photo
- winter exterior photo
- interior prayer hall photo

Mobile paths:

```text
apps/mobile/assets/brand/
apps/mobile/assets/photos/
```

Website/admin paths:

```text
apps/public-web/public/brand/
apps/public-web/public/photos/
apps/admin-web/public/brand/
```

## Apple Widgets And Watch

Tracked native Swift targets live in `apps/mobile/targets` and are regenerated by
Expo prebuild. The Apple implementation includes:

- iPhone and iPad Home Screen widgets
- Lock Screen accessory widgets
- a native Masjid Bilal Watch app
- Watch complications and Smart Stack content
- next-prayer, adhan, iqamah, countdown, and Jumu'ah data from the shared published snapshot
- validated App Group caching and WatchConnectivity updates

Run `npm run native:sync:ios` followed by `npm run native:verify:targets` from
`apps/mobile` after regenerating the native project. See
`apps/mobile/targets/README.md` for the exact architecture and build command.

## Apple Vision Pro

The existing Masjid Bilal iOS/iPadOS app is the visionOS-compatible version. It
uses Apple's Designed for iPad/iPhone compatibility path so prayer times,
published admin content, events, donations, media, settings, notification
controls, and the licensed Adhan preview stay in the same app and bundle ID.

Run the Xcode and simulator gate described in
`docs/visionos-compatibility.md`. Apple Vision Pro availability remains a
separate App Store Connect gate and must not be inferred from an iPhone build.

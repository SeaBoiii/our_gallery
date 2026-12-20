# Aleem & Nurulain — Our Wedding Collection

A browser-first wedding photo collection for 21–22 August 2027, presented as a wedding and flight journal. Guests can scan one QR code, take or choose photos, add an optional name and caption, upload without an account, and browse approved memories. The same site also provides a full-screen live wall, printable QR card, and a separate media moderation console.

The frontend is static React + Vite on GitHub Pages. The API is a Cloudflare Worker backed by private R2 storage and D1 metadata.


## Golden Hour Arrivals redesign

The gallery shares Our Flight's design system: the monogram's own navy `#033A4E` and champagne `#D9B472`, Instrument Serif, IBM Plex Mono for flight data, and the system sans for reading (fonts and OFL licences in `public/fonts/`). The direction, tokens, craft floor and projector rules are documented in [`DESIGN_LANGUAGE.md`](DESIGN_LANGUAGE.md). The site is designed mobile first; `/live` is designed for 1080p and 4K projectors.

**Booth prints only.** Guests contribute finished prints from the photo booth at `/photobooth`: a classic 4-pose strip (900 × 2700), a four-frame print (1600 × 1900), a Polaroid (1200 × 1500) or a Wide Polaroid (1500 × 1260). Every way in on the home page leads to the booth; there is no general photo picker. Camera-roll photos can still be framed inside a print. The Worker rejects new video uploads; the gallery viewer still plays any legacy video an admin approved, and the live wall shows photographs and prints only.

### The photo booth

- **Start:** *Snap a Polaroid* (one shot), *Photo strip* (four poses) or *Choose from your photos* (one portrait photo becomes a Polaroid, one landscape photo a Wide Polaroid, two to four a strip).
- **Studio:** the print stays pinned on screen while a tool tray below changes Photos, Layout, Frame, Look and Words. Drag to move a photo, pinch to zoom, double-tap to reset; arrow keys work too.
- **Designs:** frames, layouts, looks, caption fonts and stamps are defined once in [`shared/printTemplates.ts`](shared/printTemplates.ts) and painted by [`src/features/polaroid/frames.ts`](src/features/polaroid/frames.ts). Ten frames (Ivory vows with five paper colours, Love airmail, Boarding pass, Songket, Midnight gold, 35 mm film for strips, Above the clouds, Orchid, Jasmine, Kraft & washi), six film looks built from tone curves with strength, grain and light leak, three caption styles (classic, handwritten Caveat, typewriter), a signature line, four stamps, a camera date stamp and *Couple's picks* presets.
- **Fonts on prints** are loaded before drawing (Instrument Serif, IBM Plex Mono, Caveat), so every phone prints the same letters. Dates print in the guest's language (`21 AUGUST 2027 · SINGAPORE` / `21 OGOS 2027 · SINGAPURA`).
- **Save to phone** opens the phone's share sheet (so iPhones can save to Photos) with a press-and-hold fallback; prints are JPEG at quality 0.92.
- **Send to the wall** is one sheet: an optional name (remembered), a short visibility notice, Turnstile and one button. The caption travels with the print as its message. A receipt follows, and a *Your prints* ribbon above the gallery shows *Developing…* until approval and *On the wall* after.
- **Drafts** (photo files, crops and settings) are kept in IndexedDB, so a reload or a swipe back does not lose a print.

### Prints-only enforcement

1. `POST /api/booth/session` issues a short-lived token, HMAC-signed with a key derived from `RATE_LIMIT_SECRET` and bound to the browser session, plus the print's serial number (`AN-7K2Q`, printed small on the print). Each token can send at most 30 prints.
2. `POST /api/uploads/prepare` with `print: { layout, frame, templateVersion, boothToken }` accepts exactly one JPEG whose declared size equals its layout's size, with gallery copies of the same shape and a matching template version.
3. Before anything is published, the Worker reads the JPEG's **real** pixel size from its header (a 64 KB range read, no decoding) in `finalizeUpload`, which both the completion route and the scheduled clean-up use. A file of the wrong size is refused for good (`NOT_A_BOOTH_PRINT`) and its staging copy deleted.
4. Moderation stays on: auto-approve is off by default and the couple's team approves prints in `/admin`, which polls every 10 seconds. The live wall picks up new approvals every 10 seconds.

This blocks everything except a deliberate forgery of a booth-sized JPEG from an open booth session, which moderation still catches. `GET /api/uploads/:id/status` lets a guest's own browser see whether its print is pending or approved.

**Cutover:** apply migration `0005_prints.sql` and deploy the Worker (prints-only is off, so older clients keep working). Release the frontend. Wait 30 minutes for older upload authorisations to drain, then switch on *Photo booth prints only* in `/admin` settings. From then on, uploads started from old pages cannot be prepared, refreshed, completed or reconciled.

### Artwork

Source artwork lives in `assets-src/` (the large generated originals in `assets-src/generated/` are git-ignored). `npm run assets` writes optimised WebP files to `public/print-assets/`, cutting ornaments out with real transparency and splitting the washi tape into pieces. Prompts and provenance are in [`docs/IMAGE_ASSETS.md`](docs/IMAGE_ASSETS.md).

`/` and `/gallery` show the photo journal. Media sharing has two input steps: choose files, then confirm the celebration and optional guest details.

Albums retain their stable IDs: `solemnisation` is **21 August** and `reception` is **22 August**. Both use **Our Wedding / Perkahwinan Kami**. Existing uploads and captions keep their associations.

### Retired standalone greetings

Standalone greetings are retired. The public site has no guestbook or written-wish submission flow, and the admin console has no Greetings tab or Guest greetings switch. Old `/guestbook` links redirect to `/gallery`. Optional captions remain part of photo uploads and use normal media moderation.

Both `GET /api/greetings` and `POST /api/greetings` (including their trailing-slash forms) return HTTP `410 Gone` with error code `GUESTBOOK_RETIRED`. Historical greeting rows and the additive `0003_greetings.sql` migration remain in place; retiring the feature does not delete stored data. That migration also corrects the day-one display label and disables media auto-approval at launch.

Media uploads continue to use Turnstile action `upload_prepare`, with the existing upload limits, verification and moderation flow.

### Release order

Run lint, the full test suite, frontend build and Worker dry-run build. Apply any pending additive D1 migrations and deploy the Worker first; verify gallery reads, media uploads and the `410` responses from the retired public greeting endpoints with the configured Origin before releasing the frontend. Keep historical database tables and media when rolling back an application version. Retain the policy-enforcing Worker and migration; never restore an unrestricted public API.

Migration and route tests run against real in-memory SQLite using Node 24’s `node:sqlite`. Browser visual review and a rehearsal on guests’ actual devices remain useful before the wedding.

## Architecture

```mermaid
flowchart TD
  Guest[Guest phone browser] -->|HTTPS| Pages[GitHub Pages\ngallery.aleemxnurul.love]
  Pages -->|prepare / complete / gallery| Worker[Cloudflare Worker\ngallery-api.aleemxnurul.love]
  Worker -->|metadata, moderation, rate limits| D1[(Cloudflare D1)]
  Worker -->|private reads and short-lived upload signatures| R2[(Private Cloudflare R2)]
  Guest -->|direct signed PUT\nstaging objects only| R2
  R2 -->|HEAD + magic-byte verification| Worker
  Admin[Admin browser] -->|HttpOnly HMAC session| Worker
  Live[Venue TV / projector] -->|approved memories only| Worker
```

Uploads never send large media bytes through Worker memory. The Worker validates the request, creates an `uploading` D1 record, and returns 10-minute S3-compatible signed R2 URLs for a disposable `staging/` prefix. The browser uploads directly to R2. The Worker then verifies object existence, exact size, signed content type, and file signature before using R2's server-side `CopyObject` operation to promote valid objects into never-signed final keys and move the record to `pending` or `approved`.

## What is included

- Mobile-first guest flow with camera capture and multi-file selection.
- One finished print per send (JPEG, under 8 MB); photos framed in the booth may be up to 25 MB each. The Worker no longer accepts new video.
- JPEG, PNG, WebP and HEIC/HEIF photos into the booth; display and thumbnail copies as WebP, or JPEG on Safari, which cannot encode WebP.
- Original-preserving browser derivatives: ~1800 px WebP display and 480 px WebP thumbnail.
- Per-file and overall upload progress, partial-failure recovery, and individual retry.
- Shared Singapore-time day visibility with audited admin overrides; automatic access switches on 22 and 23 August 2027.
- SHA-256 duplicate fingerprints scoped to the same browser and event.
- Approved-only paginated gallery, filters, lazy thumbnails, lightbox, keyboard/swipe navigation, sharing, and original-file downloads that unlock automatically after the wedding through five-minute signed URLs.
- English and Bahasa Melayu guest interface with local preference storage.
- `/live` projector wall ("journal pile"): each photograph arrives as a large taped Polaroid on top of the two before it, beside a paper journal note and a boarding-pass QR. Captions and names are legible across a hall, newly approved photos are shown next, controls auto-hide, and Screen Wake Lock, non-repeating rotation, preloading and fullscreen are supported.
- `/qr` high-contrast printable boarding card.
- `/admin` password login, HMAC-signed HttpOnly session, statistics, storage breakdown, moderation, shared date visibility, auto-approval, and live-wall controls.
- Private R2, exact-origin CORS, Turnstile, hashed IP/session rate limits, post-upload verification, and scheduled stale-upload cleanup.
- D1 migrations, GitHub Pages and Worker workflows, generated non-copyrighted preview artwork, and automated frontend/Worker tests.

Generation provenance, saved paths, and the exact image prompt are recorded in [`docs/IMAGE_ASSETS.md`](docs/IMAGE_ASSETS.md).

The shared date policy, deployment order and rollback requirements are documented in [`docs/DAY_VISIBILITY_RELEASE.md`](docs/DAY_VISIBILITY_RELEASE.md). Dedicated strip artwork and the date-free social card have their prompts in [`docs/DAY_VISIBILITY_ASSETS.md`](docs/DAY_VISIBILITY_ASSETS.md).

## Repository map

```text
.
├── src/
│   ├── components/        guest, upload, gallery, QR, and admin UI
│   ├── context/           locale state
│   ├── data/              generated development preview records
│   ├── i18n/              English / Bahasa Melayu copy
│   ├── pages/             home, live wall, QR, and admin routes
│   ├── services/          API and resilient direct-upload client
│   ├── styles/            shared design system and responsive surfaces
│   ├── types/             browser-only types
│   └── utils/             dates, validation, fingerprints, derivatives
├── shared/contracts.ts    frontend / Worker request-response contracts
├── worker/
│   ├── migrations/        production D1 schema and event seed
│   ├── seeds/             optional local development marker
│   ├── src/               API routes, security, R2, and scheduled cleanup
│   ├── wrangler.toml      D1, R2, cron, vars, and custom domain
│   └── r2-cors.*.json     separate production / local CORS policies
├── public/                CNAME, privacy files, OG art, and generated samples
└── .github/workflows/     GitHub Pages and Worker deployment
```

## Local frontend

Requirements: Node.js 24+ and npm 11+.

```bash
npm install
cp .env.example .env.local
npm run dev
```

PowerShell equivalent: `Copy-Item .env.example .env.local`.

The default local experience uses generated, clearly labelled preview media and simulated uploads, so `/`, `/admin`, `/live`, and `/qr` are immediately reviewable without Cloudflare credentials.

To connect the frontend to a Worker, set this in `.env.local` and restart Vite:

```dotenv
VITE_API_BASE_URL=http://localhost:8787
VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA
VITE_USE_MOCK_DATA=false
```

Vite variables are public browser configuration. Never put R2 credentials, Turnstile secrets, or the admin password in a `VITE_` variable.

## Local Worker and D1

Authenticate Wrangler:

```bash
npx wrangler login
```

Create a local secrets file from the safe example:

```bash
cp worker/.dev.vars.example worker/.dev.vars
```

PowerShell equivalent: `Copy-Item worker/.dev.vars.example worker/.dev.vars`.

Apply the D1 schema to Wrangler's local persisted state and start the Worker:

```bash
npm run db:migrate:local
npm run db:seed:local
npm run dev:worker
```

The development seed adds metadata-only pending/rejected photo and video rows for D1 statistics and moderation tests. The default frontend mock mode supplies the generated visual media because local Wrangler S3 URLs are not browser-equivalent to hosted R2.

The explicit Turnstile bypass only works when `ENVIRONMENT=development`, `TURNSTILE_BYPASS=true`, and the client sends the exact development token. Production refuses a bypass configuration.

Wrangler's local R2 binding is useful for API and cleanup development, but local S3 presigned URLs do not represent the hosted R2 S3 endpoint. Use the frontend's simulated-upload mode for ordinary local UI work. Use a separately deployed development Worker and development bucket for a true end-to-end signed-upload smoke test.

Keep the browser and API hostnames consistent during local admin testing: use `localhost` for both URLs, or `127.0.0.1` for both. Mixing them can prevent the development `SameSite=Strict` admin cookie from being sent.

## Create the production Cloudflare resources

Run these after `wrangler login`:

```bash
npx wrangler r2 bucket create aleem-nurul-gallery
npx wrangler d1 create aleem-nurul-gallery-db
```

The D1 command prints a database UUID. Replace `REPLACE_WITH_D1_DATABASE_ID` in `worker/wrangler.toml` with that exact value. Find the Cloudflare account ID in the dashboard's account overview or the Worker overview and replace `REPLACE_WITH_CLOUDFLARE_ACCOUNT_ID`.

Apply the schema remotely:

```bash
npx wrangler d1 migrations apply aleem-nurul-gallery-db --remote --config worker/wrangler.toml --env=""
```

D1 migrations are applied transactionally and Wrangler captures a backup before each production migration.

### Create bucket-scoped R2 signing credentials

The Worker R2 binding can inspect and delete objects, but S3-compatible credentials are required to mint browser presigned URLs.

1. Open Cloudflare Dashboard → **R2 Object Storage** → **Manage R2 API tokens**.
2. Create an **Object Read & Write** token restricted to `aleem-nurul-gallery`.
3. Save the access key ID and secret access key when shown. The secret is only displayed once.
4. Do not enable the bucket's `r2.dev` public URL or attach a public bucket domain.

Apply the production R2 CORS rule:

```bash
npx wrangler r2 bucket cors set aleem-nurul-gallery --file worker/r2-cors.production.json --force
npx wrangler r2 bucket lifecycle add aleem-nurul-gallery expire-gallery-staging staging/ --expire-days 1
```

API CORS and R2 bucket CORS are separate. The production R2 rule permits only `https://gallery.aleemxnurul.love` and the exact signed `Content-Type` / `If-None-Match` headers. The one-day `staging/` lifecycle is a backstop; scheduled cleanup normally removes staged objects shortly after the last PUT expires.

## Configure Turnstile

1. Cloudflare Dashboard → **Turnstile** → **Add widget**.
2. Add `gallery.aleemxnurul.love` as the production hostname.
3. Put the public site key in the GitHub Actions variable `VITE_TURNSTILE_SITE_KEY`.
4. Put the secret key in the Worker secret `TURNSTILE_SECRET_KEY`.

The Worker checks `success`, hostname, action `upload_prepare`, expiry, and single-use validation. The example local keys are Cloudflare's documented test keys and are not production credentials.

## Worker secrets

Generate strong independent values for the admin password and both signing secrets. For example:

```bash
openssl rand -base64 36
openssl rand -base64 48
openssl rand -base64 48
```

Set each value interactively; do not paste it into a committed file:

```bash
npx wrangler secret put R2_ACCESS_KEY_ID --config worker/wrangler.toml --env=""
npx wrangler secret put R2_SECRET_ACCESS_KEY --config worker/wrangler.toml --env=""
npx wrangler secret put TURNSTILE_SECRET_KEY --config worker/wrangler.toml --env=""
npx wrangler secret put ADMIN_PASSWORD --config worker/wrangler.toml --env=""
npx wrangler secret put ADMIN_SESSION_SECRET --config worker/wrangler.toml --env=""
npx wrangler secret put RATE_LIMIT_SECRET --config worker/wrangler.toml --env=""
```

`ADMIN_SESSION_SECRET` and `RATE_LIMIT_SECRET` should each contain at least 32 random characters. Raw IP addresses are not written to D1; rate-limit keys are HMAC-hashed first.

## Production configuration reference

Non-secret production settings live in `worker/wrangler.toml`; browser-visible settings live in the GitHub Pages workflow or `.env.local`.

| Setting | Production value / purpose |
| --- | --- |
| `R2_ACCOUNT_ID` | The 32-character account ID from Cloudflare; replace the placeholder. |
| `R2_BUCKET_NAME` | `aleem-nurul-gallery`; must match the private bucket and scoped signing token. |
| `ALLOWED_ORIGIN` | Exact single origin `https://gallery.aleemxnurul.love`; production rejects comma-separated or non-HTTPS values. |
| `TURNSTILE_EXPECTED_HOSTNAME` | `gallery.aleemxnurul.love`; must match `ALLOWED_ORIGIN`. |
| `TURNSTILE_BYPASS` | Must remain `false` in production. |
| `AUTO_APPROVE_UPLOADS` | Default moderation mode; `false` sends completed uploads to the pending queue. Admin can override it at runtime. |
| `UPLOAD_URL_TTL_SECONDS` | Signed PUT lifetime; default 600 seconds and clamped to 60–900 seconds. |
| `ADMIN_SESSION_TTL_SECONDS` | Admin session lifetime; default 28,800 seconds (8 hours), clamped to 15 minutes–24 hours. |
| `SOFT_STORAGE_WARNING_GB` | Informational dashboard warning; default 450 GB. |
| `HARD_STORAGE_LIMIT_GB` | Optional admission cap. Leave empty for unlimited storage. |
| `DOWNLOADS_AVAILABLE_AT` | Guest original-file release instant. Production uses `2027-08-23T00:00:00+08:00` (midnight Singapore time). |
| `VITE_API_BASE_URL` | Public Worker origin compiled into the Pages build. |
| `VITE_TURNSTILE_SITE_KEY` | Public Turnstile site key compiled into the Pages build; it is not a secret. |

`ENVIRONMENT=production` is deliberate. The Worker validates all production identifiers and secrets at request startup and fails closed if a placeholder or development bypass remains.

## Deploy the Worker

Validate the Worker bundle without deploying:

```bash
npm run typecheck:worker
npm run build:worker
```

If the Phase 2 experiment was previously deployed and then reverted, first check whether any of its consumer associations remain:

```bash
npx wrangler queues consumer list gallery-ai-processing --config worker/wrangler.toml
npx wrangler queues consumer list gallery-cleanup --config worker/wrangler.toml
npx wrangler queues consumer list gallery-ai-dead-letter --config worker/wrangler.toml
```

Only when a queue still lists `aleem-nurul-gallery-api`, remove that association before deploying. Remove the association only; the queue itself can remain:

```bash
npx wrangler queues consumer remove gallery-ai-processing aleem-nurul-gallery-api --config worker/wrangler.toml
npx wrangler queues consumer remove gallery-cleanup aleem-nurul-gallery-api --config worker/wrangler.toml
npx wrangler queues consumer remove gallery-ai-dead-letter aleem-nurul-gallery-api --config worker/wrangler.toml
```

Deploy after the resource IDs, secrets, and queue associations are confirmed:

```bash
npx wrangler deploy --config worker/wrangler.toml --env=""
```

The config declares `gallery-api.aleemxnurul.love` as a Worker custom domain. The zone must be active in the same Cloudflare account. Confirm the domain in **Workers & Pages → aleem-nurul-gallery-api → Settings → Domains & Routes**; Cloudflare creates/manages the custom-domain DNS record rather than requiring an invented Worker target.

The cron runs every 15 minutes. It reconciles expired `uploading` records, salvages valid originals into moderation, purges invalid/incomplete objects, finishes interrupted deletions, re-purges keys that a still-valid PUT URL could recreate, and clears expired request/rate-limit/session rows. Each pass uses bounded batches sized to remain below D1's 50-query Workers Free invocation limit; a large backlog drains over subsequent passes while the one-day R2 lifecycle remains the safety net.

## GitHub Pages

1. Push this repository to GitHub with `main` as the production branch.
2. Repository **Settings → Pages → Build and deployment → Source**: choose **GitHub Actions**.
3. Repository **Settings → Secrets and variables → Actions → Variables**: add `VITE_TURNSTILE_SITE_KEY`.
4. Run **Deploy gallery to GitHub Pages** or push to `main`.
5. In **Settings → Pages**, set the custom domain to `gallery.aleemxnurul.love` and enable HTTPS after the certificate is ready.

`public/CNAME` is already included. The workflow lints, tests, builds, and deploys `dist/`. `public/404.html` preserves clean `/live`, `/admin`, and `/qr` routes when GitHub Pages serves its SPA fallback.

## Worker GitHub Actions

Create a dedicated, least-privilege Cloudflare token for this workflow:

1. Cloudflare Dashboard → **My Profile → API Tokens → Create Token → Create Custom Token**.
2. Add account permissions **Account Settings: Read**, **Workers Scripts: Edit**, **D1: Edit**, and **Workers R2 Storage: Edit** (the current UI may label the last permission “Write”).
3. Add zone permission **Workers Routes: Edit** for only the `aleemxnurul.love` zone so Wrangler can manage the declared Worker custom domain.
4. Scope **Account Resources** to the one wedding-gallery account and **Zone Resources** to the one wedding domain; do not select all accounts or zones.
5. Create the token, copy it once, and store it only as the GitHub secret below. This deployment token is separate from the bucket-scoped S3 access key used by the Worker to sign media URLs.

In GitHub, open **Repository Settings → Secrets and variables → Actions → Secrets → New repository secret** and add:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

The **Deploy gallery API Worker** workflow type-checks and tests, applies unapplied D1 migrations remotely, and only then deploys the Worker. It also supports manual `workflow_dispatch`.

## DNS handoff

Do not guess provider-specific targets.

- `gallery.aleemxnurul.love`: use the exact CNAME target shown by GitHub in **Repository Settings → Pages → Custom domain**. If Cloudflare hosts DNS, start DNS-only while GitHub validates and provisions HTTPS; adjust proxying only after the custom domain is healthy.
- `gallery-api.aleemxnurul.love`: confirm the Worker custom domain in Cloudflare's **Domains & Routes** screen. The Wrangler `custom_domain` declaration provisions the appropriate record inside the active Cloudflare zone.

Verify both hostnames over HTTPS before placing the QR code at the venue.

## R2 object layout

```text
staging/2027-08-21/<uuid>/original.jpg        # temporary signed target
staging/2027-08-21/<uuid>/display.webp
staging/2027-08-21/<uuid>/thumbnail.webp

originals/2027-08-21/<uuid>/original.jpg
display/2027-08-21/<uuid>.webp
thumbnails/2027-08-21/<uuid>.webp
```

The same layout is used for 22 August. UUIDs and keys are generated by the Worker; original filenames are metadata only. Guests can write only to `staging/`. Final gallery keys are created by authenticated, server-side R2 copies and are never exposed as PUT targets.

## API surface

```text
GET    /api/events
POST   /api/uploads/prepare
POST   /api/uploads/:id/refresh
POST   /api/uploads/:id/complete
GET    /api/gallery
GET    /api/gallery/download-status
GET    /api/gallery/:id
GET    /api/gallery/:id/download
GET    /api/live/config

POST   /api/admin/login
POST   /api/admin/logout
GET    /api/admin/session
GET    /api/admin/stats
GET    /api/admin/media
PATCH  /api/admin/media/batch
DELETE /api/admin/media/:id
GET    /api/admin/settings
PATCH  /api/admin/settings
```

All responses use a typed `{ ok, data }` or `{ ok, error }` envelope. Raw D1, R2, stack, and exception details are never returned to guests.

The retired public `GET /api/greetings` and `POST /api/greetings` endpoints return HTTP `410 Gone`. The authenticated legacy greeting endpoints (`GET /api/admin/greetings`, `GET /api/admin/greetings/stats`, `PATCH /api/admin/greetings/batch`, and `DELETE /api/admin/greetings/:id`) remain available for historical data compatibility; the gallery admin console does not expose them.

Before `DOWNLOADS_AVAILABLE_AT`, the guest download endpoint returns HTTP `403` with error code `DOWNLOADS_NOT_YET_AVAILABLE` and `details.availableAt`. Gallery browsing remains available and the frontend keeps the download action hidden until the status endpoint confirms release.

Approved photos are browsed through separate display derivatives, so their originals remain behind the timed endpoint. Approved videos currently use their original object for playback because Phase 1 has no video-transcoding pipeline; as with any browser-playable media, those streamed bytes cannot be treated as DRM-protected. The timed release controls the explicit original-download action and attachment endpoint.

## Quality checks

### Wedding photo booth

`/photobooth` is the in-browser wedding photo booth, linked from the gallery header and front page; old `/polaroid` links redirect there. A session takes four camera photos with a fresh three-second countdown for each. Guests can also choose up to four local JPG, PNG, WebP or HEIC photos (up to 25 MB each), add them individually, replace or retake one frame, reorder the set, and adjust each photo's crop, zoom and rotation. Switching layouts preserves the full set and its edits.

Choose a classic four-shot strip (900 × 2700), a four-frame grid (1600 × 1900), or a single Polaroid (1200 × 1500). Ivory, airmail and cloud frames include the original wedding monogram, a short optional caption and celebration date. All required slots must be filled before saving the PNG. The date and wedding names remain above the bottom frame rule.

Photos remain local during editing and export. **Add to gallery** passes the finished framed PNG into the existing approval flow as a new photo. It does not upload the unframed sources automatically or fetch existing gallery originals. Existing upload limits, media records and the original download-release date are unchanged. The camera remains active between shots and closes after the final capture, cancellation or navigation. Cancelled sessions discard partial captures. The studio does not persist unfinished edits after leaving the page.

See [design references](docs/DESIGN_REFERENCES.md) and [generated asset provenance](docs/POLAROID_ASSETS.md). A connected browser and physical device are still needed to verify real camera permission/playback behaviour visually.

### Commands

```bash
npm run lint
npm test
npm run build
npm run build:worker
```

The test suite covers Singapore date selection, upload queue success/failure/retry behavior, gallery filters, language preference, file validation, Turnstile rejection, missing/bad Origin, rate limiting, upload preparation, R2 completion failure, approved-only gallery SQL, admin password verification, unauthenticated admin rejection, and moderation transitions.

## Security and privacy notes

- The site sends `noindex,nofollow` and `robots.txt` disallows crawling.
- R2 remains private. Public images, video playback and short-lived original downloads use Worker URLs that check approval and the current visible date before returning bytes, HEAD metadata or conditional responses.
- Presigned URLs are bearer credentials. They are never stored in D1 or deliberately logged.
- `Content-Type` and `If-None-Match: *` are both cryptographically signed; a staged PUT cannot change type or overwrite an existing key.
- PUT authority is limited to an `uploading` row, rate-limited, and capped to a 30-minute total authorization window. Deleted or terminal rows cannot mint another PUT URL.
- A new prepare operation atomically claims its request ID in D1 before Turnstile verification. Turnstile tokens remain single-use and no browser-controlled value is used as a Siteverify idempotency key.
- Valid staged media is promoted to never-signed final keys with source/destination copy preconditions. Cron re-purges staging after URL expiry, and the one-day prefix lifecycle is a second safety net.
- Claimed file size is checked before signing; authoritative size, content type, and file signature are checked after R2 receives the object. R2 cannot enforce the declared size before ingest, so short URL lifetimes, Turnstile, and rate limits mitigate—but cannot entirely eliminate—oversized bearer-URL abuse.
- Deleting, rejecting or hiding a memory blocks subsequent public API and media requests. Already viewed, buffered, saved or printed material cannot be recalled. Authenticated admin previews remain separate.
- Admin cookies are host-only, HttpOnly, Secure, SameSite=Strict, HMAC-signed, D1-revocable, and sent only with credentialed API requests.
- Mutating endpoints require the exact configured Origin; production never uses wildcard CORS.
- No guest accounts, analytics, advertisements, social login, or public R2 directory are included.

## Known limitations and next improvements

- Videos are preserved but not transcoded; unusual codecs inside an accepted container may not play on every browser. A post-wedding media-processing queue could create standardized MP4 previews and video posters.
- Browser HEIC conversion is lazy-loaded and best-effort. The original still uploads when a derivative cannot be decoded; admin sees the derivative state.
- The live wall polls every 20 seconds instead of using a persistent real-time channel, which is intentionally simpler and resilient for a two-day event.
- D1/R2 changes are a recoverable saga, not one cross-service transaction. Intermediate statuses and cron reconciliation are therefore essential.
- Before the wedding, run a real-device rehearsal on iPhone Safari, Android Chrome, Samsung Internet, the venue Wi-Fi, and the actual projector. Test a maximum-size HEIC photo, a connection drop during a large batch, and the live wall's QR from the back of the hall.

Recommended later improvements are server-side image/video processing, an optional private access code if the couple wants post-event protection, offline background upload resumption where browser support is reliable, and automated pre-event load testing against a non-production bucket/database.

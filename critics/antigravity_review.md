# Antigravity Critical Review — Aleem & Nurulain Wedding Gallery

- **Branch & Commit Audited:** `main` @ `198670d` (*Golden Hour Arrivals* redesign)
- **Audit Perspectives:** Graphic Designer · Frontend Developer & Architect · End User (Wedding Guest)
- **Additional Deep Dives:** Polaroid-Only Upload Enforcement Research · Polaroid Studio 2.0 Customization & UX Blueprint
- **Target Context:** Mobile-first wedding guest photo gallery & photo booth (21–22 August 2027, Singapore), reception projector live wall (`/live`), printable table QR (`/qr`), and admin moderation console (`/admin`).

---

## Executive Summary

**Golden Hour Arrivals** has a genuinely strong creative core. Sampling the palette directly from the A&N monogram (`#033A4E` teal-navy and `#D9B472` champagne gold), pairing it with an aviation "arrivals hall" metaphor, offering bilingual English / Bahasa Melayu copy, requiring zero guest accounts, and backing uploads with private Cloudflare R2 staging + Turnstile + D1 moderation puts this far ahead of generic wedding gallery templates.

However, a deep code, visual-asset, and UX audit reveals **several severe real-world wedding-day risks** alongside **major opportunities to elevate the tactile luxury, ease of use, and Polaroid experience**:

### Scorecard

| Dimension | Score | Verdict |
|---|---:|---|
| **Graphic Design & Visual Craft** | **7.0 / 10** | Cohesive palette and lovely monogram/sky art, but held back by generic OS system body fonts, unused paper texture & buried songket heritage, Polaroid-in-Polaroid double framing, cropped 4-shot strips, and broken 7–11px admin typography. |
| **Frontend Engineering & Reliability** | **6.0 / 10** | Clean modular architecture and strong test coverage, *but* contains a **showstopper iOS Safari WebP bug** that makes iPhone uploads invisible in the gallery, a fragile 25-second visibility poll that nukes UI state on brief Wi-Fi drops, disabled HTTP caching (`no-store`), and 4.7 MB of unoptimized PNG assets. |
| **End-User (Wedding Guest) Experience** | **6.5 / 10** | Zero-login scanning is great, *but* mobile users edit Polaroids blind (preview scrolls off-screen), the camera booth has no rear-camera flip button, iPhone "Save PNG" traps photos in the Files app instead of Photos, and submitting a Polaroid dumps guests back into a generic file-picker modal. |
| **Polaroid Customization & Exclusivity** | **5.5 / 10** | Solid 3-layout canvas engine, *but* customization is minimal (3 frames, 3 basic filters, 1 font, no stickers/stamps), raw uploads still dominate every primary CTA, and there is no server-side enforcement restricting uploads to Polaroids. |

### Top 5 Issues to Address First

1. **[P0 — Showstopper Bug] iOS Safari Uploads Vanish From the Public Gallery & Live Wall:** `src/utils/files.ts:95,121-122` calls `canvas.toBlob(..., 'image/webp')` and hardcodes `mimeType: 'image/webp'`. WebKit on iOS (Safari, plus Chrome/Firefox on iOS) does **not** support WebP canvas encoding and silently outputs `image/png`. `worker/src/uploads/finalize.ts:59-60` verifies WebP magic bytes, rejects and deletes both derivatives, leaving `display_object_key = NULL` and `thumbnail_object_key = NULL`. Because `worker/src/routes/gallery.ts:69` filters out photos missing derivatives, **no iPhone upload can ever appear in the gallery or on the reception projector—even after manual approval.**
2. **[P0 — Venue Resilience] 25-Second Config Poll Tears Down Active Screens on Any Wi-Fi Blink:** `src/context/GalleryVisibilityContext.tsx:45,59` polls `/api/gallery/config` every 25 seconds and sets `config = null` on any single failure. That immediately unmounts the gallery/lightbox, blanks the live projector wall with an error screen, and disables even local **"Save PNG"** in `/photobooth`.
3. **[P0 — Mobile Polaroid Usability] Blind Mobile Editing + No Rear Camera Flip + iOS Save Friction:** On phones (`< 960px`), scrolling down to pick frames, filters, captions, or zoom scrolls the live Polaroid preview completely off screen. Inside `CameraCapture.tsx:152`, the camera is locked to `facingMode: 'user'` with no button to flip to the rear camera. And `PolaroidPage.tsx:218-221` uses `<a download>`, which buries saved keepsakes inside the iOS **Files** app instead of saving to the **Photos** camera roll via `navigator.share({ files })`.
4. **[P1 — Visual & Layout Clash] Polaroid-Inside-Polaroid Double Framing & Cropped Photo Strips:** Both `/live` (`.live-media`) and the desktop/mobile Journal view (`.memory-grid--journal`) wrap every uploaded image inside a CSS Polaroid frame. When guests upload actual Polaroids, they get nested inside a second frame. Meanwhile, the default mobile Grid view clamps `flexRatio` to `0.62` with `object-fit: cover` (`src/components/gallery/MemoryCard.tsx:20`, `src/styles/gallery.css:39`), chopping off the top and bottom photos + couple names on every `1:3` Classic Strip.
5. **[P1 — Brand Polish] Unfinished Stationery Craft:** `--paper-texture` (`cotton-paper-512.webp`) is only used on `.route-loading` (never on actual cards/pages), `render.ts:37` never loads `IBM Plex Mono` (printing dates in fallback Courier/Consolas), body copy uses generic `Roboto`/`Segoe UI`, `polaroid-clouds.png` covers its own paper plane behind the photo window, and `admin.css` renders microscopic `7.3px–11px` labels.

---

## 1. Graphic Designer Critique

### 1.1 Typography & Hierarchy

**What works:**
- **`Instrument Serif` (regular + italic)** gives hero headlines, couple names, and editorial captions an authentic *Kinfolk* / luxury-invitation elegance.
- **`IBM Plex Mono`** works wonderfully for flight codes (`AN2108`, `AN2208`), dates, and print numbers (`Memory Nº 014`).

**What weakens the feel:**
1. **Generic OS System Sans for Body & Controls (`src/styles/tokens.css:12`):**
   `--font-body: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', sans-serif;` makes buttons, descriptions, form fields, and modal flows feel like a generic OS settings sheet—especially on Android (`Roboto`) and Windows (`Segoe UI`). High-contrast editorial serifs like `Instrument Serif` shine brightest when paired with a warm, restrained humanist or neo-grotesque sans.
   - **Recommendation:** Self-host a crisp, lightweight body font in `public/fonts/` alongside your existing OFL fonts—specifically **Plus Jakarta Sans** (400, 500, 600 — ~22 KB WOFF2) for warm hospitality and refined geometry, or **DM Sans** / **Manrope** for an airy editorial magazine finish. Keep button labels at weight `500`–`600` with subtle tracking (`0.01em`).
2. **Broken Mono Font Inside Exported Polaroids (`src/features/polaroid/render.ts:37,273-287`):**
   Despite self-hosting `IBM Plex Mono` for the website, `render.ts` hardcodes:
   ```ts
   const MONO_FONT = 'Consolas, "Liberation Mono", monospace'
   ```
   and `loadSerifFont()` only loads `Instrument Serif`. On iOS and Android (which ship neither Consolas nor Liberation Mono), the date (`21 AUGUST 2027`), `OUR WEDDING`, and `SINGAPORE / FOREVER` fall back to chunky system Courier/Roboto Mono, breaking typography cohesion on the keepsake print itself.
   - **Recommendation:** Load `document.fonts.load('500 28px "IBM Plex Mono"')` inside `render.ts` and set `MONO_FONT = '"IBM Plex Mono", ui-monospace, monospace'`.
3. **Single Caption Font in the Polaroid Studio:**
   Real instant photos feel intimate because guests *write* on the chin. Offering a curated 3-font selector inside the Polaroid studio—**Editorial Serif** (`Instrument Serif`), **Handwritten Pen** (`Caveat` or `Reenie Beanie` / `Marck Script` — self-hosted Latin WOFF2 ~18 KB), and **Boarding Pass** (`IBM Plex Mono`)—immediately transforms sterile captions into personal keepsakes.
4. **Craft-Floor & Contrast Violations:**
   - `DESIGN_LANGUAGE.md:29` commits to labels `≥ 11 px` and AA contrast, yet:
     - `.hero-postmark span` (`landing.css:49`) is `0.5625rem` (**9 px**).
     - `.video-badge`, `.sample-badge`, `.studio-empty-cell small`, `.studio-shot-list button > span`, `.studio-frame-swatch > i` are `0.625rem` (**10 px**).
     - `.studio-field input::placeholder` (`polaroid.css:106`) uses `#7d8a90` on `#fffdf8` (~**3.4:1** contrast — fails WCAG AA 4.5:1). Darken to `#5e6d74` (`≥ 5.1:1`).
   - **Broken `/admin` Type Scale (`src/styles/admin.css`):** Almost every label, badge, toggle, toast, and navigation button in `/admin` uses `0.46rem`–`0.68rem` (**7.3 px to 10.8 px**—a remnant from an older enlarged root font size). On mobile, the bottom admin nav labels are `8.3 px`. Bring `admin.css` up to `0.75rem–0.9375rem` (12–15 px).

### 1.2 Tactile Stationery, Surface Materiality & Cultural Identity

1. **The Missing Cotton Paper Texture (`tokens.css:57`):**
   `DESIGN_LANGUAGE.md` highlights *"Cotton paper + one songket edge: The tactile language of the series"*, and `public/textures/cotton-paper-512.webp` (14 KB) is already in the repo. Yet grepping the entire `src/` tree reveals `--paper-texture` is **only applied to `.route-loading`** (`global.css:28`). The actual homepage, gallery cards, QR boarding pass, and Polaroid prints all sit on flat digital hex colors (`#f8f3ea`, `#fffdf8`).
   - **Recommendation:** Apply subtle cotton-paper texture (`background-blend-mode: multiply`, low opacity via pseudo-element or tiled overlay) to `.landing-page`, `.qr-card`, `.memory-mount`, and—most importantly—**bake a faint paper-fiber texture into the Polaroid canvas renderer** so exported keepsakes look like real matte stock rather than flat vector rectangles.
2. **Underused Songket (*Pucuk Rebung*) Heritage (`tokens.css:58`):**
   The custom SVG *pucuk rebung* border (`--songket-border`) is one of the most distinctive, personal cultural signatures in the project, yet it appears only once on the entire site—at the very bottom inside `.contribution-note::before` (`landing.css:70`).
   - **Recommendation:** Echo the *pucuk rebung* trim sparingly on high-visibility ceremonial touchpoints: the top/bottom hairline of the printable `/qr` boarding pass, the dark hero itinerary divider or postmark accent, and a dedicated **Songket Royale** Polaroid frame in `/photobooth`.
3. **Unused Token Cleanup:** `--gold-foil-ink` (`tokens.css:36`) is defined and never referenced. Either apply it tastefully to a ceremonial accent (such as the monogram rule or a "Gold Foil" Polaroid stamp) or remove dead tokens so `tokens.css` remains an honest spec.

### 1.3 Visual Asset & Composition Audit

Direct visual inspection of the assets in `public/` revealed three immediate opportunities:

1. **Clouds Polaroid Artwork Occlusion (`public/polaroid-clouds.png` & `public/photobooth-strip-clouds.png`):**
   The watercolor clouds, tiny top-right paper plane, and bottom-right white jasmine sprig are genuinely lovely. However, in `render.ts:21-30`, the opaque photo rectangles start at `y = 4.8%` (`single`), `y = 4.2%` (`grid`), and `y = 2.2%` (`strip`) and extend to `92%–95%` width. That **covers or slices through the illustrated paper plane and upper cloud corners**!
   - **Recommendation:** Split the Clouds frame into a subtle paper/cloud background layer PLUS small transparent foreground corner overlays (or nudge top margin slightly on `clouds` and render the paper plane + jasmine sprig cleanly in the outer corners / chin with guaranteed clearance from the photo mask).
2. **Outdated Social Preview (`public/og.png`):**
   When guests share `gallery.aleemxnurul.love` on WhatsApp or Telegram (the #1 sharing channel in Singapore), `og.png` still uses the pre-redesign dark navy (`#081B31`), omits the A&N monogram, says *"OUR WEDDING COLLECTION"* instead of *"The Wedding Journal"*, and weighs **1.55 MB** (WhatsApp's link preview crawler often fails or drops OG images over 300–600 KB!).
   - **Recommendation:** Regenerate `og.png` as an optimized `< 180 KB` JPEG/PNG matching `#033A4E`, featuring the A&N monogram and subtle Polaroid stack preview.
3. **Polaroid Print Realism (`src/features/polaroid/render.ts`):**
   - Currently each photo sits flat against a 1px `#033a4e18` hairline (`render.ts:386-388`). Real instant film has a subtle recessed aperture shadow (`inner top/left shadow` + crisp paper highlight on bottom edge) that immediately gives prints physical depth.
   - `applyPhotoFinish()` (`render.ts:229-247`) only does a flat linear luminance mix (`red * 0.88 + light * 0.12 + 9`) for `warm` and plain BT.709 desaturation for `mono`. Upgrading to gentle **filmic S-curve LUTs + subtle highlight warmth + optional fine film grain** makes smartphone photos look like real Fujifilm Instax / Kodak Portra prints instead of 2010 CSS filters.

### 1.4 Layout, Polaroid Framing & Visual Hierarchy

1. **Polaroid-Inside-a-Polaroid Double Framing:**
   - In `LivePage.tsx:320-325` (`.live-media`), every uploaded photo is wrapped in a white Polaroid border with `A & N` + `Memory Nº 001` on the chin and masking tape on top.
   - In `GalleryGrid.tsx` Journal view (`gallery.css:48-52`), every photo is wrapped in a tilted white paper frame with a bottom chin (`height: 22px / 34px`).
   - Once guests upload actual Polaroids/strips (which already contain borders, `Aleem & Nurulain`, date, and monogram), wrapping them inside *another* Polaroid frame creates nested double borders and shrinks the actual faces!
   - **Recommendation:** Track `isPolaroid` (or `polaroidLayout`) in media metadata. For Polaroids, render the image **directly as the physical print** (with realistic paper drop-shadow, optional translucent washi tape on top, and slight tilt)—no outer faux-Polaroid border or duplicate `A & N` chin!
2. **Cropped Photo Strips in Default Mobile Grid View (`MemoryCard.tsx:20`, `gallery.css:35-39`):**
   A Classic 4-Shot Strip is `900 × 2700` (aspect ratio `0.333`). `MemoryCard` clamps `flexRatio` to `Math.max(0.62, width / height)` and `.memory-grid--grid .memory-frame` enforces `aspect-ratio: var(--ratio) !important` with `object-fit: cover`. This **chops off ~46% of every 4-shot strip vertically** on mobile!
   - **Recommendation:** In Grid view, either use CSS multi-column / masonry columns (or 2-column natural-aspect waterfall on phones) so `1:3` strips, `4:5` Polaroids, and `16:19` 2×2 grids all display **100% uncropped**, honoring `DESIGN_LANGUAGE.md:14`.
3. **CTA Hierarchy & Icon Collision on Home (`Hero.tsx`, `FlightHeader.tsx`, `HomePage.tsx`):**
   - Right now, raw upload (`Share your photos`) is the primary CTA everywhere, while Photo Booth is a secondary pill—AND immediately below the hero sits a large `<PolaroidTeaser />` repeating the Photo Booth link.
   - Worse, the exact same Lucide `<Camera />` icon means **"Take a raw photo"** on the Hero (`Hero.tsx:36`), yet means **"Open Photo Booth"** in the Header (`FlightHeader.tsx:17`) and Mobile Action Bar (`HomePage.tsx:85`).
   - **Recommendation:** Use a distinct photo-strip / Polaroid frame icon for the Photo Booth everywhere. Once moving toward Polaroid-only uploads, invert the hierarchy so **"Create a Polaroid"** / **"Step into the Photo Booth"** is the unmistakable hero primary CTA.

---

## 2. Frontend Developer & Architect Critique

### 2.1 Critical & High-Severity Technical Bugs

#### Bug 1 [P0 — SHOWSTOPPER]: iOS Safari Silently Encodes Canvas Derivatives as PNG, Breaking All iPhone Uploads
- **Location:** `src/utils/files.ts:94-96,121-122`, `worker/src/security/validation.ts:23`, `worker/src/uploads/finalize.ts:59-60`, `worker/src/routes/gallery.ts:69,94`, `worker/src/routes/admin.ts:88`
- **Root Cause:**
  1. `canvasToBlob` requests `'image/webp'` from `HTMLCanvasElement.toBlob()`.
  2. **iOS Safari (and every browser on iOS, since all use WebKit) does not support encoding WebP via `<canvas>`** and silently falls back to `image/png` (`blob.type === 'image/png'`).
  3. `createImageDerivatives()` ignores `blob.type` and hardcodes `mimeType: 'image/webp'` in the upload intent.
  4. The client PUTs PNG bytes (`89 50 4E 47...`) to R2 with `Content-Type: image/webp`.
  5. `finalizeUpload()` calls `verifiedObject(..., 'image/webp')` -> `validMagic('image/webp', bytes)` expects `RIFF....WEBP` -> **fails**, deletes both staging derivatives, and stores `display_object_key = NULL`, `thumbnail_object_key = NULL`, `derivative_status = 'unavailable'`.
  6. The guest still receives a green `"Beautifully received"` screen.
  7. In `/admin`, the upload displays `"No preview"` (`thumbnailUrl: null`). Even if the couple manually approves it, `galleryRoute` (`worker/src/routes/gallery.ts:69`) executes:
     ```sql
     WHERE m.status = 'approved'
       AND (m.media_type = 'video' OR (m.display_object_key IS NOT NULL AND m.thumbnail_object_key IS NOT NULL))
     ```
     so **every iPhone photo and Polaroid is permanently excluded from both the public gallery and the `/live` projector wall.**
- **Fix Options (pick one immediately):**
  - **Fastest Fix (Client + Worker):** Check `blob.type` after `toBlob('image/webp', quality)`. If it isn't `'image/webp'`, re-encode as `'image/jpeg'` (at quality `0.85` / `0.78`), allow `'image/webp' | 'image/jpeg'` for `UploadVariantIntent.mimeType` in `shared/contracts.ts`, `worker/src/security/validation.ts`, `worker/src/routes/uploads.ts`, `finalize.ts`, and `media.ts` (storing derivative MIME or inferring from `.webp`/`.jpg` extension).
  - **Best Long-Term Fix:** Generate derivatives server-side (via Cloudflare Images binding or server-side Polaroid renderer; see Section 4).

#### Bug 2 [P0 — Venue Resilience]: 25-Second Visibility Poll Nukes Active UI on Brief Network Drops
- **Location:** `src/context/GalleryVisibilityContext.tsx:41-48,59`, `src/components/gallery/GalleryGrid.tsx:57`, `src/pages/LivePage.tsx:159`, `src/pages/PolaroidPage.tsx:82,201-214`
- **Root Cause:** Every 25 seconds, every connected guest phone and the reception projector polls `/api/gallery/config`. On any single fetch error or 10s timeout (inevitable in hotel ballrooms with 300+ guests on shared cell towers), `setState({ config: null, status: 'error' })` executes. Because child pages conditionally render `if (!config) return <ErrorState />`, a 2-second signal dip:
  - Unmounts `<ConfiguredGalleryGrid>` (losing scroll position, filters, and open lightbox photo).
  - Replaces the ballroom projector (`/live`) with `"The gallery is temporarily unavailable."`
  - Blocks local **"Save PNG"** in `/photobooth` (and `createKeepsake` ALSO forces *two* live `refresh()` calls before and after rendering—even for local offline downloads!).
- **Fix:**
  - Keep the last known valid `config` active until `validUntil` truly expires (or apply an offline grace buffer with exponential retry backoff before clearing state, except at exact midnight transition timestamps).
  - Never block **local Polaroid saving** (`Save PNG` / `Share`) on a live network call to `/api/gallery/config`. Use the last known celebration date so guests can always create and save keepsakes even in zero-signal ballrooms.

#### Bug 3 [P1 — Performance & Bandwidth]: `Cache-Control: private, no-store` Makes `ETag`/`304` Dead Code & Doubles D1 Queries
- **Location:** `worker/src/routes/media.ts:63,69,72,76-84,97,102`
- **Root Cause:** `publicMediaRoute` carefully computes `ETag`, `Last-Modified`, and `304 Not Modified` conditional logic—then sets `Cache-Control: private, no-store` on line 72. `no-store` forbids browsers from storing the response at all, so `If-None-Match` is never sent, every scroll/lightbox revisit/live-wall loop re-downloads full bytes from R2 through the Worker, AND every single image request calls `authorizeMedia()` **twice** (2× D1 queries per thumbnail!).
- **Fix:** Change `Cache-Control` to `private, no-cache` (browsers store the image locally *and* must revalidate with the Worker via `If-None-Match`; if approved, the Worker returns an instant 0-byte `304 Not Modified`, and if revoked/hidden, it returns `404` immediately!). Also deduplicate the double `readGalleryPolicy()` / `findVisibleMedia()` calls where the first read is < 50ms old.

#### Bug 4 [P1 — iOS Performance]: Eager 1.35 MB `heic2any` Load & Canvas Memory Leaks in `src/utils/files.ts`
- **Location:** `src/utils/files.ts:76-111`
- **Issues:**
  1. Unlike `polaroid/render.ts:195-204` (which tries native `createImageBitmap` first and only downloads `heic2any` as a fallback), `files.ts:79-83` **unconditionally downloads the 1.35 MB `heic2any` chunk** for HEIC files—even on iOS Safari, which decodes HEIC natively in hardware!
  2. `decodeImage()` calls `createImageBitmap(source)` without `{ imageOrientation: 'from-image' }`.
  3. `resizeDecoded()` never zeros `canvas.width = 0; canvas.height = 0` in a `finally` block. In a 20-photo batch, 40 detached canvases can accumulate in iOS Safari's strict canvas memory pool (~256–384 MB limit), risking tab crashes.
  4. `validateFile()` (`files.ts:34`) requires *both* MIME and extension to match a rigid set, rejecting valid Android/browser captures named `.jfif` or extensionless blobs with valid `image/jpeg` MIME types.

#### Bug 5 [P2 — Text/Emoji Correctness]: `fitCaptionLines` Splits Multi-Codepoint Emojis
- **Location:** `src/features/polaroid/render.ts:68,293`
- **Issue:** `Array.from(text)` splits surrogate pairs properly, but still splits grapheme clusters like flags (`🇸🇬` -> `['🇸', '🇬']`), skin-tone modifiers (`🫶🏽`), and ZWJ family/couple emojis (`👩🏻‍❤️‍👨🏻`), potentially breaking a single emoji across two lines on a Polaroid caption.
- **Fix:** Use `Intl.Segmenter(undefined, { granularity: 'grapheme' })` with an `Array.from` fallback.

#### Bug 6 [P2 — Defense-in-Depth]: Backend Still Accepts 250 MB Videos
- **Location:** `worker/src/security/validation.ts:5,7,16,19`
- **Issue:** The frontend is photos-only, but `POST /api/uploads/prepare` still allows `video/mp4`, `video/quicktime`, and `video/webm` up to 250 MB. If the couple no longer wants guest videos, reject `mediaType !== 'photo'` in `validateUploadFile()` while keeping legacy video playback intact in `gallery.ts`/`MemoryLightbox.tsx`.

### 2.2 Performance, Payload & Bundle Hygiene

Auditing `dist/` and `public/` surfaced **~5 MB of avoidable weight**:

| Asset / Chunk | Current Size | Problem | Recommended Fix |
|---|---:|---|---|
| `public/polaroid-clouds.png` | **1.63 MB** | Lossless PNG; loaded **immediately** on `/photobooth` just for a `72×86px` button swatch (`polaroid.css:97`) even if the user never picks the Clouds frame! | Convert canvas art to WebP (~120–160 KB) + tiny 160px swatch WebP (~4 KB). |
| `public/photobooth-strip-clouds.png` | **1.56 MB** | Lossless PNG downloaded on mobile data when switching to Strip + Clouds. | Convert to WebP (~120–160 KB). |
| `public/og.png` | **1.55 MB** | Oversized for WhatsApp/Telegram link crawlers; outdated navy color. | Re-export as `< 180 KB` JPEG/PNG with updated monogram design. |
| `index-*.css` | **79 KB** | `src/index.css` eagerly imports `admin.css`, `live.css`, `qr.css`, `lightbox.css`, `upload.css` into the initial homepage payload. | Scope route CSS imports inside lazy-loaded `AdminPage`, `LivePage`, `QrPage` (just like `PolaroidPage` already does for `polaroid.css`). |
| Exported Polaroid Upload Size | **3–8 MB** PNG | `exportPhotobooth()` exports lossless PNG (`1600×1900` or `900×2700`), slow to upload over congested venue cellular. | Export high-quality JPEG (`0.92`, ~350–700 KB) or WebP for gallery uploads while keeping PNG/JPEG choice for local download (or lossless PNG only if transparency is needed). |
| Unused / Dev Files in `public/` | **~360 KB** | `public/samples/*` (including `sample-video.mp4`), `monogram-original.png`, and unused `clouds-*.avif/.webp` (`CloudBackdrop.tsx`) ship into production `dist/`. | Move dev sample assets outside `public/` (import conditionally under `USE_MOCK_DATA`), and prune dead guestbook/cloud files if permanently retired. |

### 2.3 Mobile Touch, Camera & Native Sharing Engineering

1. **No Pinch-to-Zoom on Polaroid Crop (`PolaroidPage.tsx:173-193`):** Single-pointer pan works well, but phone users instinctively pinch to zoom a photo inside its frame. Tracking two active pointers (`Map<pointerId, {x, y}>`) to compute pinch distance delta + double-tap to reset crop removes 90% of the need for scrolling to range sliders.
2. **Broken iOS Share-to-Camera-Roll Flow (`PolaroidPage.tsx:218-222`):** Programmatic `<a download>` on iOS Safari downloads into **Files -> Downloads**, not **Photos**. Implementing `navigator.share({ files: [file] })` (must be invoked synchronously inside the click handler without awaiting a network round-trip—pre-render/cache the latest blob or keep `exportPhotobooth` purely synchronous/local!) lets iPhone guests tap **"Save Image"** directly to their Camera Roll or share straight to Instagram Stories & WhatsApp. Provide a fallback modal with a long-pressable `<img>` preview (*"Long-press to Save to Photos"*) plus `<a download>` for desktop.
3. **Admin Moderation Panel Needs Lightbox & Full-Strip Preview (`ModerationPanel.tsx:149`, `admin.css:79`):** `.moderation-media` forces `aspect-ratio: 4/3` with `object-fit: cover`. Moderators reviewing `900×2700` 4-shot Polaroid strips can only see the middle sliver (missing shots 1, 4, and the guest caption!). Switch to `object-fit: contain` on a subtle `--sand` matte and let moderators tap any thumbnail to inspect the full print before approving.

---

## 3. End-User (Wedding Guest) Critique

Imagine three real wedding guests scanning the table QR code during Aleem & Nurulain's solemnisation and reception in Singapore:
- **Persona A — The Gen-Z Cousin (iPhone 16 Pro, Safari):** Wants to snap a cute 4-cut strip with friends, customize it, post it to Instagram Stories, and see it pop up on the ballroom projector.
- **Persona B — Auntie Mariam (Android phone, larger system font, dim ballroom lighting):** Just wants to share 2 nice candid photos she took of the couple on the pelamin, with minimal taps and zero confusion.
- **Persona C — The Couple / Bridesmaid Moderator (Phone on `/admin`):** Quickly approving incoming Polaroids between courses so the reception projector stays lively.

### 3.1 Friction Map Across the Guest Journey

| Stage | What Happens Today | Guest Reaction | Concrete Fix |
|---|---|---|---|
| **1. Landing (`/`)** | Sees *"Share your photos"*, *"Take a photo"* (camera icon), *"Photo booth"* (3-box icon), a second giant Photo Booth banner right underneath, and a Header camera icon that goes to Photo Booth instead of Camera. | *"Wait—which button do I press? Is 'Take a photo' different from 'Photo booth'? Why are there two Photo Booth sections?"* | Unify into clear intent: when Polaroid-only launches, **one bold Hero CTA ("Create a Wedding Polaroid")** with two clear choices inside: **Take Live Photos** or **Frame Photos from Camera Roll**. |
| **2. Opening Camera Booth** | Opens front selfie camera only. No switch-camera button. Tapping "Start 4-photo session" launches `3-2-1` -> instant `3-2-1` -> `3-2-1` -> `3-2-1` with no flash, no sound, and no pause to see shot #1. | *"How do I flip the camera to take a photo of the bride and groom?!"* / *"Wait, did it take the first photo already?! I blinked!"* | Add a prominent **Flip Camera** button (`user` ↔ `environment`), **Timer toggle** (`Instant / 3s / 5s`), **white screen shutter flash** + optional subtle click sound, and a **1.2s freeze preview** between shots. |
| **3. Customizing Polaroid on Mobile** | Preview is halfway down the page. Scrolling to `03 Frame`, `04 Details`, or `05 Crop` pushes the preview off-screen. | *"What does 'Love, airmail' look like? Let me scroll up… ok scroll back down… try 'Warm film'… scroll back up…"* | **Pin the live Polaroid preview in the top ~46% of the mobile viewport** with a compact horizontal tabbed editor (`Photos · Layout · Frame · Filter · Text · Stamps`) in the thumb zone below. |
| **4. Saving to Phone** | Taps *"Save PNG"*. On iPhone, Safari prompts "Download" -> saves to Files app. Guest opens Photos app -> nothing there! | *"Where did my photo strip go?! It's not in my Photos!"* | Use **Web Share Sheet** (`Save to Photos / Share`) as primary mobile save CTA, plus a preview card where long-pressing saves directly to Photos, with direct download fallback for desktop. |
| **5. Posting Polaroid to Wedding Gallery** | Taps *"Add to gallery"*. Opens generic upload sheet at **Step 0** showing "Take a Photo / Choose Photos" buttons and a file named `aleem-nurulain-strip-ivory-1797...png`. Guest must tap Continue, optionally re-type caption + name, pass Turnstile, tap Share, then wait. | *"Why is it asking me to choose photos again? I just made my Polaroid! And why do I have to type my caption twice?"* | Skip Step 0 completely! Open a sleek **1-step "Post to Wedding Wall" sheet** displaying their Polaroid thumbnail, carrying over their Polaroid caption (or letting them add an optional guestbook note + name), silent Turnstile verification, and one **"Post to Wall"** button. |
| **6. Waiting for Approval / Live Wall** | Guest sees *"will appear after approval"* and closes tab. | *"Did it work? When will it show on the big screen?"* | Keep the celebratory boarding-pass confirmation, show their finished Polaroid right on the confirmation ticket with instant **"Share to Instagram / WhatsApp"** and **"Make Another"** buttons, and if `autoApproveUploads` is enabled, tell them *"Just boarded! Look out for it on the reception screen."* |
| **7. Bilingual (BM / EN) Polish** | Good overall translation, but several strings leak old phrasing or sit hardcoded in JSX (`HomePage.tsx`, `Hero.tsx`, `PolaroidTeaser.tsx`) instead of `src/i18n/copy.ts`. In BM, `gallery.shareTitle` still says *"Kenangan Penerbangan"*, and `preparing` says *"Menyediakan penerbangan anda…"*. | Mildly inconsistent tone between English ("Our Wedding / Arrivals") and BM ("Penerbangan"). | Consolidate all copy into `src/i18n/` and review BM wedding idioms (*"Selamat Pengantin Baru"*, *"Ruang Foto"*, *"Kenangan Majlis"*) so both languages feel equally warm and natural. |

---

## 4. Deep-Dive Research: Restricting Uploads to Polaroids Only

You want to eventually restrict the server so **only Polaroids created through your app can be uploaded** to the gallery. Below is a rigorous architectural analysis tailored specifically to your current stack (**React/Vite on GitHub Pages + Cloudflare Workers + D1 + private R2 + Turnstile**).

### 4.1 First: Define the UX Rule & Threat Model

**Critical UX Insight:** Do **not** restrict Polaroids to *live webcam shots only*. Wedding guests take their best candid photos of the nikah, couple walk-in, and family portraits with their native phone camera (Portrait Mode, telephoto zoom, low-light Night Mode). Restricting uploads to Polaroids should mean:
> **"Every photo enters the gallery through the Polaroid Studio — whether captured live in the booth OR imported from the guest's camera roll and framed in 1 tap."**

If a guest picks 1 photo from their camera roll, auto-load it into the **Single Polaroid** (or **Wide Polaroid** if landscape); if they pick 2–4 photos, auto-load them into the **Duo / Strip / 2×2 Grid**! Zero lost candids, 100% cohesive Polaroid gallery.

**Threat Model:**
1. **Tier 1 (Accidental / Honest Guests — 99.5%):** Trying to upload a raw camera photo because a raw upload button exists.
2. **Tier 2 (Casual Bypass):** A curious guest copying an API call from DevTools or hitting `POST /api/uploads/prepare` with a raw `IMG_4021.JPG`.
3. **Tier 3 (Adversarial Forgery):** Someone reverse-engineering the client JS bundle to forge headers/metadata or submit arbitrary non-Polaroid images directly to the API.

---

### 4.2 Architectural Options Compared

| Approach | Blocks Tier 1 (Accidental) | Blocks Tier 2 (API Bypass) | Blocks Tier 3 (Forged Client) | Works on Current CF Stack? | Extra Cost / Infra | Complexity |
|---|:---:|:---:|:---:|:---:|:---:|:---:|
| **1. Server-Side Polaroid Compositing** *(Recipe + Raw Inputs)* | Yes | Yes | **Yes (100%)** | Yes (with CF Containers / Browser Rendering / Queues + WASM) | Low ($0–$5/mo on Workers Paid) | High |
| **2. Deterministic Dimension + Border/Frame Pixel Verification** | Yes | **Yes** | Partial* | **Yes (Zero new services)** | **$0** | Medium |
| **3. Cloudflare Images Binding (`.draw()` Overlays)** | Yes | Yes | **Yes (100%)** | Yes (`env.IMAGES`) | ~$0.50 / 1,000 transforms | Medium |
| **4. Client-Side HMAC / PNG Watermark Only** | Yes | Partial | **No** (Secret exposed in JS) | Yes | $0 | Low |
| **5. Vision AI Classifier (Workers AI VLM)** | Yes | Partial | Partial (false positives/negatives) | Yes | Per-inference cost + latency | Medium |

*\*In Approach 2, a determined attacker would have to deliberately composite their own image into exact `1200×1500` pixels with matching frame-border pixels—a near-zero risk for a private wedding already protected by Turnstile + moderation.*

---

### 4.3 Detailed Breakdown of Each Approach

#### Option 1 (Gold Standard — Tamper-Proof): Server-Side Polaroid Compositing ("Never Trust Client Pixels")

**Core Principle:** Never let the browser upload a "final Polaroid" and ask the server to trust it. Instead:
1. The browser runs the fast live `<canvas>` preview purely for interactive UX (pinch, pan, frames, filters, captions, stickers).
2. When the guest taps **"Post to Gallery"**, the browser sends:
   - The **pre-cropped slot photo(s)** (1–4 small JPEG/WebP images resized to slot dimensions, e.g., `1056×1056` or `756×567`, ~120–250 KB each) to a private R2 `staging-inputs/` prefix.
   - A strictly validated **Polaroid Recipe JSON**:
     ```json
     {
       "layout": "strip",
       "frame": "songket_royale",
       "finish": "golden_hour",
       "caption": "Selamat Pengantin Baru!",
       "captionFont": "handwritten",
       "celebration": "solemnisation",
       "stickers": [{ "id": "wax_seal", "x": 0.85, "y": 0.9, "scale": 1, "rot": -8 }],
       "guestName": "Aisyah"
     }
     ```
3. The **backend** validates the recipe against a server-side allowlist (valid layout, frame, filter, sticker IDs, max caption length, valid celebration date), verifies raw input magic bytes, **renders the official Polaroid on the server**, generates the `display.webp` + `thumbnail.webp` derivatives (permanently eliminating the iOS Safari WebP bug!), stores the official Polaroid in R2, and purges `staging-inputs/`.

**How to execute the server-side render on Cloudflare:**
- **Sub-option 1A — Cloudflare Workers + `@resvg/resvg-wasm` + `@cf-wasm/photon` + Cloudflare Queues:**
  - *How:* Build the frame, typography (bundling `Instrument Serif`, `IBM Plex Mono`, and handwriting `.woff2`/`.ttf` font buffers), vector stripes/songket/stickers as an SVG document; embed/composite the photo slots using `@cf-wasm/photon` and rasterize the vector frame/text via `@resvg/resvg-wasm`.
  - *Constraint Warning:* Cloudflare Workers enforce a **128 MB memory limit per V8 isolate** (shared across concurrent requests!) and CPU limits (Free tier is 10ms CPU—**Workers Paid plan is mandatory** for WASM image rendering). To prevent OOM spikes during wedding rushes (e.g., 20 guests posting simultaneously after the cake cutting), **pre-crop slot inputs on the client** to exact slot size (keeping RAM < 30 MB per job) and process renders asynchronously via a **Cloudflare Queue** with `max_batch_size = 1` and controlled concurrency.
- **Sub-option 1B — Cloudflare Browser Rendering (`@cloudflare/puppeteer`) or Cloudflare Containers (Node + `sharp` / `@napi-rs/canvas`):**
  - *Why this is compelling:* You can share the **exact same `render.ts` Canvas 2D renderer** (or an HTML/SVG template) between browser preview and server render, guaranteeing **100% pixel-identical output**, effortless emoji/Unicode/RTL/Malay font shaping, zero 128 MB WASM OOM risk, and native `sharp` WebP + HEIC conversion!
  - *UX Pattern:* Return `202 Accepted` immediately ("Developing your Polaroid…"), render asynchronously in 1–2 seconds, then promote to `pending`/`approved`.

#### Option 2 (Best Pragmatic Phase-1 Implementation — Zero New Infrastructure): Deterministic Dimension + Border-Signature Verification

If you want to enforce Polaroid-only uploads **immediately on your existing Cloudflare Worker + R2 + D1 setup with $0 extra infrastructure**, combine UI unification with a fast, deterministic Worker gate:

1. **Remove Raw Upload Paths in UI:** Retire the standalone raw-photo `UploadExperience` entry points; every "Share / Add Photo" action routes into `/photobooth` (with instant camera-roll import into Single/Grid/Strip).
2. **Require Declared Polaroid Intent in `POST /api/uploads/prepare`:**
   Add `polaroid: { layout: 'strip' | 'grid' | 'single' | 'wide' | 'duo', frame: FrameId }` to `PrepareUploadRequest` (reject any prepare request without a valid `polaroid` block once enforcement is flipped on—configurable via an admin setting `polaroid_only_uploads` so you can test and toggle smoothly!).
3. **Stage 1 Verification (< 1 ms, ~64 bytes read from R2) — Exact Canonical Dimensions Check:**
   In `worker/src/r2/verify.ts`, extend the existing 32-byte magic check to parse image width & height directly from the file header:
   - **PNG:** bytes `16..23` inside the `IHDR` chunk (big-endian `uint32` width & height).
   - **JPEG:** scan `SOF0`/`SOF2` markers (`0xFF 0xC0` / `0xFF 0xC2`) in the first few KB.
   - **WebP:** parse `VP8` / `VP8L` / `VP8X` chunk header in the first 30 bytes.
   Verify `(width, height)` **strictly equals** the declared canonical canvas size (e.g., `1200×1500`, `900×2700`, `1600×1900`, `1500×1200`). Just this check alone rejects **99.9% of all raw smartphone photos and screenshots** (which are `4032×3024`, `1170×2532`, etc.) with virtually zero CPU or RAM!
4. **Stage 2 Verification (Lightweight Pixel Check during `finalizeUpload`):**
   Decode the uploaded image (or check a small downscaled display derivative) via lightweight WASM (`@cf-wasm/photon` or `upng-js`) to verify **deterministic border & frame invariants** outside the photo windows:
   - **Outer border check:** Sample 8–12 coordinates along the outer frame margin (e.g., `(12, 12)`, `(width-12, 12)`, `(12, height-12)`): must match the declared frame's signature color/pattern within ±6 RGB tolerance (e.g. `#f8f3ea` for Ivory, alternating `#033a4e`/`#c9a465` for Airmail, `#052433` for Midnight Gold, etc.).
   - **Photo-window non-emptiness check:** Verify pixel variance inside each declared `photoRect` exceeds a minimum threshold so nobody uploads a blank empty Polaroid template.
   - **Header/Aspect match:** Verify `display` and `thumbnail` derivatives match the exact aspect ratio of the Polaroid original.
5. **Persist Polaroid Metadata in D1:**
   Add `polaroid_layout TEXT` and `polaroid_frame TEXT` columns to the `media` table. This both records provenance for `/admin` AND lets `GalleryGrid` and `LivePage` automatically disable Polaroid-in-Polaroid double framing!

#### Option 3: Cloudflare Images Binding (`env.IMAGES`)
- **Pros:** Runs natively on Cloudflare outside the Worker's 128 MB RAM limit; supports `.transform()` + `.draw()` overlays and WebP output at **$0.50 per 1,000 unique transforms**.
- **Cons:** Well-suited for **Single Polaroid** frames with a fixed transparent PNG border overlay, but clunky for **4-shot strips / 2×2 grids** with dynamic serif/handwriting multi-line text wrapping and arbitrary user stickers. Better as a derivative resizer/WebP converter than a full 4-cut Polaroid layout engine.

#### Option 4 (Anti-Pattern Warning): Why Pure Client-Side Watermarking / HMAC Signing Fails
- Do **not** rely on embedding a secret HMAC inside PNG `tEXt`/`iTXt` chunks or LSB pixel steganography from the browser as your security gate. Any key shipped in frontend JavaScript is completely visible in browser DevTools, allowing trivial forgery.
- **Valid Use of PNG `iTXt` Metadata:** Great for non-security metadata (recording software version, layout, and frame ID for local re-editing or debugging), never as an enforcement gate.

#### Option 5: Vision AI / VLM Gate (Cloudflare Workers AI)
- Asking a vision model *"Is this a wedding Polaroid?"* is slow, probabilistic (can wrongly reject artistic dark frames or accept random Instagram screenshots), and costs inference units on every upload. Deterministic verification (Option 2) or server-side compositing (Option 1) is faster, cheaper, and 100% predictable.

### 4.4 Recommended Rollout Path for Polaroid-Only Uploads

1. **Step 1 (Immediate — Add Toggleable Phase-1 Enforcement):**
   - Add an admin toggle `polaroidOnlyUploads` in `settings` (`SettingsPanel.tsx` + D1).
   - Unify guest upload entry points so every photo flows through `/photobooth` (supporting both live camera and camera-roll import).
   - Add canonical dimension + frame-border verification in `worker/src/uploads/finalize.ts` + `polaroid_layout` / `polaroid_frame` D1 columns.
2. **Step 2 (Optional — Upgrade to Full Server-Side Compositing):**
   - If you want absolute cryptographic certainty that *zero* unframed pixels can ever reach R2 (even from a technical guest trying to spoof borders) AND want automatic server-side WebP + optional private raw-photo archival for the couple, migrate the upload step to **Option 1B (Cloudflare Queues + Container / Browser Rendering sharing `render.ts`)** or **Option 1A (`resvg-wasm` + `photon`)**.

---

## 5. Polaroid Studio 2.0: Customization, Designs & Experience Blueprint

To make `/photobooth` the centerpiece of the wedding—something guests genuinely line up to play with at their tables and share on Instagram Stories—here is a cohesive upgrade blueprint that stays faithful to **Golden Hour Arrivals** without turning into cluttered clip-art.

### 5.1 Mobile-First Studio Architecture (Fixing Blind Editing)

Replace the current 5-card vertical scrolling stack on mobile (`< 960px`) with a modern **app-like live-canvas studio**:

```
┌─────────────────────────────────────────┐
│ ← Gallery        A&N        EN | BM     │  Compact 52px header
├─────────────────────────────────────────┤
│                                         │
│         [ ALWAYS-VISIBLE LIVE           │  Pinned preview stage
│            POLAROID PREVIEW ]           │  (~46–50% viewport height)
│     (Tap slot to swap · Drag to pan     │  Updates instantaneously!
│      Pinch to zoom · 2x tap reset)      │
│                                         │
├─────────────────────────────────────────┤
│ [Photos] [Layout] [Frames] [Look] [Text]│  Horizontal icon+label tabs
├─────────────────────────────────────────┤
│  Visual swatches / presets / inputs     │  Compact bottom tool drawer
│  for the active tab only (~220px)       │  (zero scrolling past preview)
├─────────────────────────────────────────┤
│  [ Save / Share ]   [ Post to Wall → ]  │  Sticky thumb-zone CTA bar
└─────────────────────────────────────────┘
```

- **Instant Camera-Roll Auto-Layout:** When a guest taps *"Frame from Camera Roll"* and selects 1 landscape photo -> auto-pick **Wide Polaroid**; 1 portrait/square photo -> **Single Polaroid**; 2 photos -> **Duo Strip**; 3–4 photos -> **Classic 4-Shot Strip** or **2×2 Grid**. They can still switch layouts anytime without losing their photos!
- **Slot Interaction:** Tapping an empty slot opens a crisp inline action pill (**Take Photo** vs **Choose from Library**) instead of silently opening only the file picker. Tapping a filled slot lets them drag/pinch directly, or tap quick corner pills (`Retake`, `Swap`, `Rotate 90°`).

### 5.2 Expanded Curated Frame Collection (8 Wedding-Cohesive Designs)

Keep frames visually previewed as crisp mini-cards (~4 KB WebP swatches) grouped cleanly so guests feel delighted rather than overwhelmed:

| # | Frame Name (EN / BM) | Visual Style & Palette | Why Guests Will Love It |
|---|---|---|---|
| 1 | **Ivory Vows** *(Janji Cinta)* | Warm cotton paper `#F8F3EA` with subtle paper grain, recessed inner photo shadow, fine champagne gold rule, bottom-left whitewashed monogram. | Timeless, editorial default that suits every photo. |
| 2 | **Songket Royale** *(Songket Diraja)* | Deep teal-navy `#033A4E` or warm ivory stock framed with the wedding's gold *pucuk rebung* songket motif along top & bottom edges and gold foil names. | Unmistakably personal Malay-Singapore wedding heritage—gorgeous for nikah & reception outfits. |
| 3 | **Midnight Gold** *(Malam Emas)* | Matte dark `#052433` instant-film stock (like Fujifilm Instax Black) with champagne gold typography, subtle starry flight-path dots, and inverted ivory monogram. | Huge favorite in Korean 4-cut booths; makes bright reception flash photos pop dramatically. |
| 4 | **Boarding Pass** *(Pas Masuk)* | Cream ticket stock with semicircular side notches, perforated dashed tear line above the chin, flight code (`AN2108` / `AN2208`), `SIN → ∞`, gate/seat micro-label, and tiny vector barcode. | Deeply ties back to *Our Flight* and the printable QR card. |
| 5 | **Love, Airmail** *(Kiriman Kasih)* | Classic navy & champagne diagonal par-avion border + faint circular Singapore airmail postmark in the chin corner. | Playful, iconic, and immediately recognizable from across a room. |
| 6 | **Above the Clouds** *(Di Atas Awan)* | Upgraded watercolor clouds, paper plane, and white jasmine—re-layered so the paper plane and jasmine sit clearly visible without getting sliced by the photos. | Soft, romantic golden-hour aesthetic. |
| 7 | **Botanical Jasmine** *(Bunga Melur)* | Soft sand/sage `#EFECE3` stationery with delicate white jasmine botanical line-art in opposite corners and a double hairline border. | Refined alternative to Ivory Vows for floral/table shots. |
| 8 | **35mm Film Roll** *(Filem 35mm)* | Deep espresso-charcoal `#17191C` film strip border with authentic sprocket perforations, amber frame numbers (`01A`–`04A`), and subtle red-orange analog edge markings. | Massive nostalgic appeal for Gen-Z & candid dance-floor shots. |

*(Optional Bonus Power-User Touch: A subtle **"Border Tint"** swatch row on the Minimal/Classic frame letting guests pick from 4 curated wedding colors—Ivory, Champagne Sand, Sage Mist, Teal Navy—without breaking brand harmony!)*

### 5.3 Expanded Keepsake Layouts (5 Formats)

| Layout | Dimensions | Photo Slots | Best Use Case |
|---|---:|---|---|
| **Classic Strip (1×4)** | `900 × 2700` | 4 × (4:3) | Classic Korean 4-cut booth silliness with friends |
| **Four-Frame Grid (2×2)** | `1600 × 1900` | 4 × (1:1) | Story collage / Instagram feed friendly |
| **Single Polaroid (1×1)** | `1200 × 1500` | 1 × (1:1) | Iconic individual/couple portrait |
| **Wide Polaroid (4:3)** *(NEW)* | `1500 × 1260` | 1 × (4:3) | **Group table photos & pelamin shots** (square crops currently chop off people on the sides!) |
| **Duo Strip (1×2)** *(NEW)* | `960 × 1680` | 2 × (4:3) | Quick 2-pose keepsake for couples or shy/older relatives who find 4 poses daunting |

### 5.4 Curated Film Looks & Analog Touches

Upgrade `applyPhotoFinish()` from flat linear RGB shifts to real **256-entry lookup table (LUT) tone curves** (fast in JS—just array lookups!) plus an optional **Fine Film Grain** toggle and **Analog Date Stamp (`21 08 '27`)** corner toggle:

1. **Natural** — Clean, true-to-life color.
2. **Golden Hour** — Warm champagne highlights, gentle shadow lift, flattering skin tones (signature look matching the site theme!).
3. **Warm Film (Kodak)** — Gentle S-curve contrast, warm midtones, slightly creamy blacks + subtle grain.
4. **Soft Glow (Korean Booth)** — Lifted shadows, luminous skin brightness, soft pastel warmth—beloved by Life4Cut/PicaPica users.
5. **Editorial Mono** — Crisp high-contrast black-and-white with rich shadows (not flat grey luminance).
6. **90s Disposable** — Nostalgic slight green-shadow / amber-highlight split + gentle edge vignette.

### 5.5 Personalization: Caption Fonts, Quick Prompts & Wedding Stamps

1. **3 Caption Fonts:**
   - *Editorial* (`Instrument Serif`)
   - *Handwritten* (`Caveat` or `Reenie Beanie` — slightly tilted `-1.5deg` on the chin like real Sharpie ink!)
   - *Ticket Mono* (`IBM Plex Mono`)
2. **1-Tap Caption Chips (EN & BM):** Below the caption input, offer 5–6 scrollable chips so guests never suffer writer's block:
   - EN: `"Best day ever"`, `"From SIN to Forever"`, `"Selamat Pengantin Baru"`, `"Cheers to A & N"`, `"Happily ever after"`
   - BM: `"Selamat Pengantin Baru"`, `"Semoga kekal ke jannah"`, `"Hari penuh bermakna"`, `"Dari SIN ke Selamanya"`
3. **Curated Wedding Stamps ("Deco") — Accessible for All Ages:**
   - **Easy Mode (Corner Stamp Toggle):** One tap adds a tasteful pre-positioned corner stamp (e.g., *Gold A&N Wax Seal*, *Singapore Aug 2027 Postmark*, *Paper Plane*, *Jasmine Sprig*, *Songket Star*, *Hearts*) so older guests never struggle with tiny drag handles.
   - **Creative Mode (Free Stickers):** Tap any vector stamp to drop it onto the Polaroid border/corner, then drag, pinch-scale, rotate, or tap `×` to remove. Keep all stamps as clean vector SVG/Canvas paths so they stay razor-sharp at 2700px AND serialize trivially as JSON for future server-side rendering!

### 5.6 Camera Booth 2.0 Upgrades (`CameraCapture.tsx`)

1. **Front / Rear Camera Flip Button:** Toggle `facingMode: 'user'` ↔ `'environment'`, automatically disabling mirroring (`scaleX(-1)`) on the rear camera.
2. **Timer Selector:** `Instant` (0s) · `3s` (default) · `5s` (for group setup!).
3. **Visual Flash + Optional Shutter Sound:** Brief `180ms` bright white flash overlay on capture + soft synthesized shutter click via Web Audio API (with mute toggle, respecting silent intent).
4. **Between-Shot Freeze Frame (1.2s):** Briefly show the snapped frame (with a small "Nice!" / shot number badge) before starting the next pose countdown in 2-shot and 4-shot sessions.
5. **Live Filter Preview:** Apply a matching CSS filter approximation directly on the `<video>` viewfinder so guests see *Golden Hour*, *Soft Glow*, or *Editorial Mono* while posing!
6. **Polaroid "Developing" Reveal:** Right after completing a camera session, smoothly transition the fresh photos on the preview canvas from cool instant-film chemical grey to full color over `~1.1s` (disabled under `prefers-reduced-motion`).

### 5.7 Seamless Post-Creation Flow (Save, Share, Post)

- **Action 1 — Save / Share to Phone:**
  - On mobile supporting `navigator.canShare({ files })`: open native share sheet immediately (lets guests tap **Save Image** directly to iOS Camera Roll, or send straight to WhatsApp / Instagram Stories).
  - Fallback: `<a download>` + optional modal preview with *"Long-press image to save to Photos"*.
- **Action 2 — Post to Wedding Wall (Streamlined 1-Step Sheet):**
  - Do **not** open `UploadExperience` at Step 0.
  - Show a dedicated compact confirmation sheet with:
    1. A crisp thumbnail of their finished Polaroid (no ugly filename).
    2. Their Polaroid caption automatically linked (plus an optional longer note for the live wall card if they want).
    3. Optional **Your Name** input (persisted in `localStorage` so if Auntie Mariam posts 3 Polaroids, she only types her name once!).
    4. Quiet Turnstile widget (pre-warmed when the sheet opens).
    5. Primary button: **"Send to Wedding Wall"**.

---

## 6. Prioritized Implementation Roadmap

### Phase 0 — Wedding-Day Hotfixes (Do Immediately)
1. **Fix iOS Safari WebP derivative bug** (`src/utils/files.ts`, `shared/contracts.ts`, `worker/src/security/validation.ts`, `worker/src/routes/uploads.ts`, `worker/src/uploads/finalize.ts`, `worker/src/routes/media.ts`).
2. **Make `GalleryVisibilityContext` resilient to transient Wi-Fi drops** (retain valid `config` with stale-while-revalidate retry; never block local Polaroid saving on network calls).
3. **Fix `publicMediaRoute` caching** (`Cache-Control: private, no-cache` so `ETag` / `304` actually works, and remove redundant D1 authorization query).
4. **Fix `render.ts` `IBM Plex Mono` font loading** + grapheme-safe `Intl.Segmenter` caption splitting.
5. **Fix `admin.css` broken 7–11px font sizes** and `ModerationPanel` `4:3` cropping of vertical strips.
6. **Reject video uploads on the Worker** (`worker/src/security/validation.ts`) to match the photos-only policy.

### Phase 1 — Tactile Design, Performance & Mobile Ergonomics
1. **Add self-hosted body font (`Plus Jakarta Sans` or `DM Sans`) + handwritten Polaroid caption font (`Caveat` / `Reenie Beanie`)** in `public/fonts/`.
2. **Apply `--paper-texture` across stationery surfaces** and bake subtle cotton grain + inner aperture shadows into Polaroid prints.
3. **Optimize heavy assets:** Convert `polaroid-clouds.png` (1.63 MB) & `photobooth-strip-clouds.png` (1.56 MB) to WebP (~140 KB) with tiny 4 KB swatches; regenerate `og.png` (`< 180 KB`) in `#033A4E` with the A&N monogram; code-split route CSS (`admin.css`, `live.css`, `qr.css`); remove `public/samples/*` from production builds.
4. **Fix `files.ts` HEIC path** (try native `createImageBitmap` before loading 1.35 MB `heic2any`, pass `imageOrientation: 'from-image'`, dispose temporary canvases).
5. **Fix Mobile Grid cropping of 4-shot strips** and **remove Polaroid-in-Polaroid double framing** on `/live` and Journal view.

### Phase 2 — Polaroid Studio 2.0 & Camera Booth Upgrade
1. **Redesign `/photobooth` mobile layout** with a pinned live preview stage + tabbed thumb-zone tool dock + pinch-to-zoom on canvas.
2. **Upgrade `CameraCapture.tsx`** with Front/Rear flip, timer options (`0s / 3s / 5s`), screen flash, 1.2s between-shot preview, and live filter preview.
3. **Add new Polaroid designs & customization:** Wide Polaroid + Duo Strip layouts, 5 new frames (*Songket Royale*, *Midnight Gold*, *Boarding Pass*, *Botanical Jasmine*, *35mm Film*), 6 LUT film looks + grain toggle, 3 caption fonts + 1-tap caption chips, and curated wedding stamps.
4. **Upgrade Save & Post flow:** Native `navigator.share({ files })` for Camera Roll / Instagram Stories + streamlined 1-step "Post to Wedding Wall" sheet (remembering guest name in `localStorage` and uploading optimized high-quality JPEG/WebP instead of 6 MB PNG).

### Phase 3 — Polaroid-Only Upload Enforcement
1. **Unify Home & Header CTAs** around the Polaroid Studio (with instant camera-roll import auto-selecting the best Polaroid layout).
2. **Add Phase-1 Server Gate on Worker:** Admin-toggleable `polaroidOnlyUploads` setting, `polaroid_layout` & `polaroid_frame` D1 columns, strict canonical PNG/JPEG/WebP dimension parsing in `verify.ts`, and frame-border pixel validation in `finalize.ts`.
3. **(Optional Phase 2 Hardening):** Migrate final Polaroid rendering to a **server-side compositing pipeline** (Cloudflare Queues + Cloudflare Containers / Browser Rendering sharing `render.ts`, or `resvg-wasm` + `@cf-wasm/photon`) for 100% tamper-proof Polaroid-only enforcement and optional private raw-photo archival.

---

## 7. Pre-Wedding Physical Device Rehearsal Checklist

Before August 2027, test these exact flows on **real hardware** (not just desktop Chromium):
- [ ] **iPhone (iOS Safari, cellular 4G):** Take a live 4-shot strip (front & rear camera), customize frame/caption/emoji, save to **Photos Camera Roll** (verify it lands in Photos, not just Files), post to gallery, approve in `/admin`, and confirm it renders crisply in `/`, lightbox, and `/live`.
- [ ] **iPhone (iOS Safari, HEIC photo from Camera Roll):** Import a 48 MP HEIC portrait photo into Single Polaroid, post to gallery, verify derivatives succeed (`derivative_status = 'ready'`).
- [ ] **Android (Chrome, mid-range phone):** Test 4-shot strip + pinch-to-zoom + upload under throttled 3G/4G.
- [ ] **Airplane Mode / Flaky Wi-Fi Test:** Toggle Airplane Mode for 30 seconds while browsing `/`, editing on `/photobooth`, and displaying `/live`. Verify none of the screens wipe user edits or flash unhandled error screens, and local Polaroid saving still succeeds.
- [ ] **1080p Projector Test (`/live`):** Verify Polaroid prints (especially `1:3` Classic Strips and `4:5` Single Polaroids) are legible from 15 meters away without double-framing, and scan the projected QR code from the back row of the reception hall.
- [ ] **WhatsApp Link Preview Test:** Share `https://gallery.aleemxnurul.love` in a WhatsApp chat on iOS and Android to verify the updated `< 180 KB` `og.png` thumbnail renders properly.

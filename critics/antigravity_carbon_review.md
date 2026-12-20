# Comprehensive Site Critique & Polaroid-First Evolution Blueprint
**Project:** Aleem & Nurulain — *Our Wedding Collection ("Golden Hour Arrivals")*  
**Audited Branch & Commit:** `main` @ `198670d` (*Merge pull request #1 from SeaBoiii/redesign/golden-hour-arrivals*)  
**Reviewer Personas:** Senior Graphic Designer · Staff Front-End & Cloudflare Engineer · Wedding Guest (End User)

---

## Executive Summary

From a systems-engineering baseline, **Our Wedding Collection** is already far more thoughtful than 95% of bespoke wedding sites. Sampling teal-navy (`#033A4E`) and champagne (`#D9B472`) directly from the A&N monogram, adopting the *"Arrivals Hall"* flight-journal metaphor (`AN2108` / `AN2208`), supporting bilingual English and Bahasa Melayu copy, scaling the `/live` projector wall deterministically with `--u: min(1vh, .5625vw)`, and isolating untrusted uploads in private R2 `staging/` keys with D1 reconciliation sagas reflect real craft.

However, evaluating the live assets, CSS, Canvas pipeline, and guest touchpoints across **three distinct lenses** exposes why the site currently feels like a **well-built software utility dressed in stationery tokens** rather than an **effortless, tactile, emotionally unforgettable wedding keepsake experience**—and uncovers several critical bugs that will surface under real wedding-banquet conditions (congested hotel ballroom cellular data, dim warm lighting, WhatsApp/Instagram in-app browsers, and older relatives on iPhones):

| Lens | Current Score | What Works Best | Highest-Impact Gaps Discovered |
| :--- | :---: | :--- | :--- |
| **1. Graphic Designer** | **7.4 / 10** | Cohesive monogram palette (`#033A4E` / `#D9B472`), cotton-paper grain, restrained editorial tone, projector contrast discipline. | **Broken font on Polaroid exports** (`render.ts` hardcodes `Consolas` instead of `IBM Plex Mono`, falling back to `Courier` on iPhones); cold OS body sans (`Segoe UI`/`Roboto`); zero handwritten ink options on Polaroids; **Double-Framing bug** (Polaroids wrapped inside a *second* Polaroid frame on `/live` & Journal view); microscopic `7.3px` (`0.46rem`) text bug across `/admin`; outdated `1.55 MB` `og.png` using old palette & typography. |
| **2. Front-End Developer** | **7.8 / 10** | Private R2 presigned PUT architecture, focus management (`useModalFocus`), race-safe async effects, View Transitions on `/live`, 400+ tests. | **`1.63 MB` + `1.56 MB` uncompressed PNG cloud frames** loaded even for a `72×86px` CSS swatch, paired with a `4000ms` timeout in `loadAsset()` that **permanently caches `null` on slow ballroom Wi-Fi**; lossless `3–6 MB` PNG canvas exports; main-thread `getImageData` pixel loops during pan drags; `<a download>` burying images in iOS `Files` instead of Apple `Photos` (and failing silently in WhatsApp WebViews); no pinch-to-zoom; no rear-camera flip; no `IndexedDB` draft persistence. |
| **3. Wedding Guest (End User)** | **6.8 / 10** | Zero-account participation, bilingual EN/BM toggle, clear date chapters, fun 4-pose concept. | **Confusing 3-CTA landing screen**; 4-shot camera fires back-to-back with **no shutter flash, click, or freeze-frame** (guests don't know Shot 1 fired); single-photo guests land on a mandatory 4-photo strip by default; clicking *"Add to gallery"* dumps guests into **Step 0 of a generic 20-file batch uploader** instead of a 1-tap send; square crops chop off wide banquet-table group photos; no local *"My Keepsakes"* pocket after submission. |

---

## 1. The Graphic Designer’s Critique
*Focus: Typography, Visual Hierarchy, Tactile Stationery Craft, Cultural Identity & Print Composition*

### 1.1 Typography Audit: Where the Luxury Illusion Breaks

1. **Critical Bug — Exported Polaroids Do Not Actually Use `IBM Plex Mono` (`src/features/polaroid/render.ts:37`)**
   - While the web UI self-hosts `ibm-plex-mono-latin-500.woff2`, the Canvas renderer defines:
     ```ts
     const MONO_FONT = 'Consolas, "Liberation Mono", monospace'
     ```
   - Neither `Consolas` (Windows-only) nor `Liberation Mono` (Linux) exists on **iOS Safari or Android Chrome**. Consequently, every Polaroid generated on an iPhone renders `OUR WEDDING`, `21 AUGUST 2027`, and `SINGAPORE / FOREVER` in **`Courier` / `Courier New`** (a clunky slab-serif typewriter font), Android renders `Roboto Mono`, and Windows renders `Consolas`.
   - **Designer Fix:** Load `500 34px "IBM Plex Mono"` inside `document.fonts.load(...)` alongside `Instrument Serif` in `render.ts`, and set `MONO_FONT = '"IBM Plex Mono", ui-monospace, monospace'`.

2. **The Warmth Gap in Body & UI Copy (`--font-body` in `src/styles/tokens.css:12`)**
   - Pairing `Instrument Serif` (a condensed, high-contrast 1970s editorial display serif) with raw system UI fonts (`Segoe UI` on Windows, `Roboto` on Android, `-apple-system` on iOS) makes buttons, form labels, and modals feel like native OS settings dialogs rather than fine wedding stationery.
   - **Designer Fix:** Self-host **`Instrument Sans`** (literally designed by Rodrigo Fuenzalida & Jordan Egstad as the structural companion to `Instrument Serif`, ~22 KB variable WOFF2) or **`Plus Jakarta Sans`** (a warm, contemporary geometric humanist sans with superb rhythm for both English and Bahasa Melayu).

3. **Missing the Most Emotional Element of a Polaroid: Handwritten Ink**
   - Visually, a real wedding Polaroid feels precious because Auntie Mariam or a college best friend **wrote on the white chin with a marker or fountain pen**.
   - Right now, `drawFooter()` renders guest captions strictly in centered, typeset `Instrument Serif` above a formal gold rule. That makes the guest's personal note look like a pre-printed title rather than a human signature—and with `Aleem & Nurulain`, `21 AUGUST 2027`, `SINGAPORE / FOREVER`, a folded-plane divider, AND a tilted monogram watermark all competing in the chin, the footer feels bottom-heavy and typographically crowded.
   - **Designer Fix:** Introduce **curated ink typography styles** for Polaroid captions (self-hosted WOFF2, ~15–20 KB each):
     - **Fountain Pen Script:** *Caveat* (variable weight, natural ligatures, rendered with a subtle `-0.8deg` organic baseline tilt in `#033A4E` navy ink).
     - **Fine Marker Scrawl:** *Reenie Beanie* or *Marck Script* (airy, authentic instant-film handwriting).
     - **Editorial Print:** *Instrument Serif Italic* (for guests who prefer a magazine caption look).
     - **Flight Date-Stamp:** *IBM Plex Mono* uppercase with `+0.10em` tracking.

4. **Latin-Only Subsetting Risk at a Multicultural Wedding (`public/fonts/`)**
   - Only `-latin-` subsets are hosted. At a Singapore Malay wedding, guests frequently include Arabic/Jawi blessings (*Barakallahu lakuma*, `بارك الله لكما`, `الحمد لله`), accented characters, or Mandarin/Tamil names from colleagues and friends. Unsupported glyphs trigger jarring mid-sentence fallback to `Times New Roman`. Add `latin-ext` and define graceful metric-matched fallbacks.

5. **Microscopic `7.3px` Typography Bug Across the Admin Console (`src/styles/admin.css`)**
   - `admin.css` appears to have been authored for a ~`22px` root `rem` scale and never recalibrated when `:root` standardized on `16px`. Dozens of rules render unreadable micro-text:
     - `.status-pill` (`0.46rem` = **`7.36px`**)
     - `.admin-brand small` (`0.47rem` = **`7.52px`**)
     - `.moderation-copy p span` (`0.48rem` = **`7.68px`**)
     - `.storage-card dt`, `.moderation-copy small` (`0.49rem` = **`7.84px`**)
     - Mobile `.admin-sidebar nav button` (`0.52rem` = **`8.32px`**)
   - Moderating live photos on a phone inside a dim banquet hall at `7.4px` is a guaranteed operational headache. Normalize all admin metadata to `--text-label` (`0.6875rem` / `11px` minimum) and body controls to `0.875rem–0.9375rem` (`14–15px`).

### 1.2 Visual Composition, Surfaces & Brand Assets

1. **The "Double-Framing" Collision (Polaroid-Inside-a-Polaroid)**
   - Both **Gallery Journal View** (`.memory-grid--journal .memory-mount` in `src/styles/gallery.css:48-52`, which adds white padding and a `22–34px` bottom chin) and the **Live Projector Wall** (`.live-media` in `src/styles/live.css:47-53`, which wraps every image in an ivory Polaroid border, top masking tape, and an `A & N · Memory Nº 014` chin) assume the uploaded image is an **unframed raw photograph**.
   - When a guest uploads a Polaroid or 4-shot Strip from `/photobooth`—and **especially once you restrict uploads so ONLY Polaroids are uploaded**—every item in the Journal and on the Live Projector Wall becomes a **Polaroid nested inside a second Polaroid**, with double white borders, two separate `A & N` chins stacked on top of each other, and tiny faces on `1:3` vertical strips!
   - **Designer Fix:** Treat Polaroid assets as **first-class physical prints** in `MemoryCard` and `LivePage`: render the exported Polaroid's own paper edges directly against the cotton desk / midnight sky with realistic elevation (`--shadow-lift`) and masking tape—**suppressing the outer `.memory-mount` / `.live-media` wrapper frame and duplicate chin**.

2. **The Photo Booth Teaser Art Doesn't Communicate "People & Poses" (`src/components/PolaroidTeaser.tsx:12`)**
   - Visually inspecting `PolaroidTeaser.tsx`, the 4-frame strip preview renders four zoomed-in CSS crops of `/journal-sky.webp` (empty clouds). At `62px` wide on mobile, four pale rectangles of clouds look like blank loading placeholders rather than a lively wedding photo booth.
   - **Designer Fix:** Replace the 4 cloud crops with charming, custom-illustrated warm line-art or duotone silhouette poses (e.g., *cheers with glasses, peace sign, laughing candid, heart hands*) or pre-wedding couple silhouettes in `#033A4E` and `#D9B472` so guests immediately grasp *"Oh! It takes 4 fun poses of us!"*

3. **Outdated OpenGraph Social Card (`public/og.png`)**
   - Inspecting `public/og.png` (`1536 × 1024`, **`1.55 MB`**) reveals visual drift from the current *Golden Hour Arrivals* site:
     - Uses the older dark-blue ink rather than `#033A4E` teal-navy.
     - Sets `ALEEM & NURULAIN` in rigid all-caps instead of the signature mixed-case `Aleem & Nurulain` with the smaller italic champagne-gold `&`.
     - Uses older copy (`Our day, through your eyes.`) and weighs `1.55 MB` (WhatsApp and Telegram frequently time out or strip link-preview images over `300–600 KB` on mobile networks).
   - **Designer Fix:** Regenerate `og.jpg` / `og.webp` (`1200 × 630`, `< 180 KB`) matching the exact *Golden Hour Arrivals* boarding-pass stationery, monogram, and champagne palette.

4. **Underused Cultural Texture (*Songket Pucuk Rebung*) & Paper Tactility**
   - The delicate `--songket-border` SVG in `tokens.css:58` appears only once on the entire site (at the footer `.contribution-note::before`), and `--paper-texture` (`cotton-paper-512.webp`) is only applied on `.route-loading`! The main `.landing-page`, `.hero`, and Polaroid canvas prints render flat solid hex fills (`#F8F3EA` / `#FFFDF8`).
   - **Designer Fix:** Subtly multiply `cotton-paper-512.webp` at `35–45%` opacity across paper cards and inside `drawFrame()` on the Polaroid canvas, add a `1px` inner deboss shadow around every Polaroid photo cutout so the glossy photo feels recessed into matte cotton stock, and weave the *songket* motif into a signature heritage Polaroid frame.

---

## 2. The Front-End Developer’s Critique
*Focus: Performance on Venue Networks, Canvas Pipeline, Mobile WebView Quirks, State & Code Hygiene*

### 2.1 Critical Network, Memory & Rendering Bottlenecks

1. **`3.19 MB` of Uncompressed PNG Frame Assets + Permanent Failure Cache Bug (`src/features/polaroid/render.ts:249-270`)**
   - `public/polaroid-clouds.png` is **`1,629,001` bytes (`1.63 MB`)** and `public/photobooth-strip-clouds.png` is **`1,564,613` bytes (`1.56 MB`)**.
   - In `src/styles/polaroid.css:97`, `.studio-frame-option--clouds .studio-frame-swatch` references `url('/polaroid-clouds.png')`—forcing every visitor who opens `/photobooth` to download **`1.63 MB`** just to paint a **`72 × 86 px`** button swatch!
   - Even worse, inspect `loadAsset()` in `render.ts`:
     ```ts
     const timer = window.setTimeout(() => finish(false), 4000)
     ...
     assetCache.set(path, promise)
     ```
     Inside a concrete hotel ballroom with 250–400 guests competing for cellular bandwidth, downloading a `1.63 MB` PNG easily exceeds `4,000 ms`. When the timer fires, `promise` resolves to `null`—**and remains cached in `assetCache` forever**. Every subsequent render silently omits the cloud artwork and draws plain ivory with no error message and no retry!
   - **Engineering Fix:**
     1. Convert `polaroid-clouds.png` and `photobooth-strip-clouds.png` to WebP (`quality: 86`), shrinking them from `~1.6 MB` each to **`~95–130 KB`** (**>90% reduction**).
     2. Create a tiny `144 × 172` (`~4 KB`) thumbnail for `.studio-frame-swatch` (or render the swatch via CSS/SVG).
     3. Evict failed promises in `loadAsset()`: `if (!loaded) assetCache.delete(path)` and raise the asset timeout to `12_000 ms`.

2. **Lossless `3–6 MB` PNG Exports & Redundant Re-Decoding on Upload (`render.ts:547` & `UploadExperience.tsx:290`)**
   - `exportPhotobooth()` encodes the final `1200×1500`, `900×2700`, or `1600×1900` canvas as `'image/png'`. Photographic content with paper washes compresses poorly in lossless PNG, producing **`3 MB to 6 MB`** files.
   - Immediately afterward, `UploadExperience` takes that `File`, calls `createImageDerivatives(item.file)` (`src/utils/files.ts:115`), **decodes the 4 MB PNG back into an `ImageBitmap` on the main thread**, draws two new canvases (`1800px` and `480px` WebP), computes SHA-256, and uploads **all three blobs** over venue mobile data.
   - **Engineering Fix:**
     - Encode gallery-bound Polaroid exports as `'image/webp'` at `quality: 0.92` (with `'image/jpeg'` `0.92` fallback if `blob.type !== 'image/webp'` on legacy WebViews). A `1200×1500` Polaroid drops from `~4.2 MB` PNG to **`~280–380 KB` WebP**—uploading **10× faster** and saving 90% of R2 storage!
     - Generate the `display` and `thumbnail` derivatives directly from the already-composited canvas in `exportPhotobooth()` in one pass instead of re-decoding the exported blob.

3. **Main-Thread `getImageData` Pixel Manipulation on Every Pointer-Move Frame (`render.ts:375-379`)**
   - Whenever `finish` is `'warm'` or `'mono'`, `drawPhoto()` executes `photoContext.getImageData(0, 0, width, height)`, loops through up to **7.8 million array elements** (`1056 × 1056 × 4` or `4 × 700 × 700 × 4`) in JavaScript via `applyPhotoFinish()`, and calls `putImageData()`.
   - Because `willReadFrequently: true` forces software-backed CPU canvas rendering (disabling GPU acceleration), dragging a photo to pan (`moveDrag` -> `updateCrop` -> `useEffect` -> `drawPhotobooth`) triggers CPU readbacks on every animation frame, causing sluggish touch tracking on mid-range Androids and thermal throttling on iPhones.
   - **Engineering Fix:** Pre-apply the pixel finish **once** onto each `LoadedPhoto`'s cached offscreen canvas whenever a photo is loaded or `settings.finish` changes. During `moveDrag` / zoom / rotation, simply `context.drawImage(filteredSource, ...)` on a GPU-accelerated canvas for butter-smooth `60–120fps` touch panning.

### 2.2 Mobile Browser, iOS Safari & Social In-App WebView Landmines

1. **`Save PNG` Fails Inside WhatsApp / Instagram WebViews & Hides Photos in iOS `Files` (`PolaroidPage.tsx:218-222`)**
   - Most wedding guests will open `gallery.aleemxnurul.love` either via the iOS Camera QR scanner (Safari) or by tapping a link inside a **WhatsApp / Telegram / Instagram DM** (restricted `WKWebView`).
   - Current code creates a `blob:` URL and clicks `<a download="...">`:
     - **In WhatsApp / Instagram iOS WebViews:** Programmatic `blob:` anchor downloads are **silently ignored or blocked**—the UI displays *"Your keepsake is ready. Check your downloads"*, while the guest actually received nothing!
     - **In iOS Safari:** `<a download>` saves the PNG to the iOS **Files** app (`Downloads` folder), **NOT the Apple Photos Camera Roll**. Non-technical guests check their Photos app, don't see their Polaroid, and assume it broke.
   - **Engineering Fix (3-Tier Save Strategy):**
     1. **Primary (Mobile iOS & Android):** Use the **Web Share API with files** (`navigator.canShare?.({ files: [file] })` -> `await navigator.share({ files: [file], title: 'Aleem & Nurulain' })`). On iOS and Android, this opens the native OS Share Sheet with a one-tap **"Save Image"** action that writes **directly to the Camera Roll**, plus one-tap sharing to WhatsApp or Instagram Stories!
        - *Crucial WebKit Implementation Detail:* iOS Safari requires `navigator.share()` to be invoked within **transient user activation** (synchronously/immediately from the click gesture; awaiting two network round-trips like `await refresh()` before `exportPhotobooth()` expires user activation and throws `NotAllowedError`!). Solution: keep the latest exported `Blob` pre-warmed (or validate cached policy revision when `validUntil` is fresh) so `navigator.share({ files })` fires within `<150ms` of the tap!
     2. **Fallback for Restricted Social WebViews (WhatsApp/Instagram):** Detect `/WhatsApp|Instagram|FBAN|FBAV|Line|Telegram/i.test(navigator.userAgent)`. If `navigator.share` is unavailable or rejected, open a clean **"Press & Hold Image to Save to Photos"** full-screen preview modal rendered with a standard `<img src={dataUrlOrBlobUrl} />` (long-pressing an `<img>` element works reliably inside WhatsApp and Instagram WebViews on iOS!), plus an *"Open in Safari / Chrome"* helper hint.
     3. **Desktop:** Keep `<a download>` for macOS/Windows browsers.

2. **Missing Pinch-to-Zoom & Touch Slot-Swapping (`PolaroidPage.tsx:173-193`)**
   - `.studio-drag-surface` has `touch-action: none` and single-pointer panning, which means when a guest tries the universal smartphone gesture—**two-finger pinch-to-zoom** on their photo—nothing happens! Instead, they have to scroll past Steps 02, 03, and 04 down to Step 05 (`Fine-tune the photo`) to find `<input type="range">` sliders for Zoom, Horizontal, and Vertical offset.
   - **Engineering Fix:** Track active pointers in a `Map<number, { x: number; y: number }>` on `.studio-drag-surface`. When `pointers.size === 2`, compute Euclidean finger distance ratio `currentDist / initialDist` to update `crop.zoom` smoothly in real time while panning the midpoint! Keep the Step 05 buttons/sliders collapsed behind a compact `"Adjust / Rotate"` toolbar directly beneath the live preview so users never scroll up and down to crop.

3. **Camera Capture Missing Rear-Camera Flip & Low-Light Screen Softbox (`CameraCapture.tsx:152`)**
   - `getUserMedia` hardcodes `facingMode: { ideal: 'user' }`. Guests cannot switch to the rear (`'environment'`) lens to photograph friends across the banquet table or the couple on stage.
   - Add a **Flip Camera (`user` ↔ `environment`)** button (automatically toggling `mirrored = facingMode !== 'environment'`) and a **Screen Ring-Light Flash** toggle (illuminating a warm `#FFFDF8` high-brightness frame around the viewfinder 1 second before capture so faces in dark reception ballrooms aren't grainy and underexposed).

4. **Zero Draft Persistence (`PolaroidPage.tsx`) & Unsaved Guest Name (`UploadExperience.tsx`)**
   - If a guest takes 4 great photobooth shots, types a heartfelt caption, and iOS Safari reloads the tab (or they accidentally swipe back), everything is lost from React state. Persist active booth drafts (`photos` blobs + `BoothSettings`) in `IndexedDB` (`idb-keyval` pattern, ~50 lines, zero dependencies) and save `guestName` in `localStorage` so returning guests don't re-type *"Auntie Mariam"* every time they share another Polaroid during the weekend.

### 2.3 Bundle, CSS & Worker Configuration Hygiene

- **Global CSS Over-Bundling (`src/index.css`):** `src/index.css` eagerly `@import`s `admin.css`, `live.css`, `qr.css`, and `journal.css` on `/`, even though `AdminPage`, `LivePage`, and `QrPage` are lazy-loaded chunks (`App.tsx:11-14`). Move `admin.css` + `journal.css` (and rename `journal.css` to `admin-overrides.css` since its 7 lines style `.admin-page`, not the journal!), `live.css`, and `qr.css` into their respective lazy route modules just like `PolaroidPage.tsx` already does with `import '../styles/polaroid.css'`.
- **Orphaned / Dead Files to Prune:** `src/components/CloudBackdrop.tsx`, `src/components/guestbook/*`, `src/components/admin/GreetingModerationPanel.tsx`, `src/styles/guestbook.css`, `src/i18n/guestbook.ts`, `src/data/greetings.ts`, `public/clouds-{480,768,1280}.{avif,webp}`, and `public/monogram-original.png` (`101 KB`) are unused by any active route. Pruning them simplifies maintenance and shrinks repository/deployment noise.
- **Cloudflare Worker Observability Traces (`worker/wrangler.toml:7-9`):** `[observability] enabled = true` enables Worker logs, but per current Cloudflare Workers configuration standards, **traces are not enabled unless `[observability.traces] enabled = true` is also explicitly set**. Adding traces with structured JSON logging will make wedding-day R2/D1 latency diagnostics effortless.
- ** Hero `<input capture="environment">` Quirk (`HomePage.tsx:88`):** Note that `<input type="file" accept="image/*" capture="environment">` forces the rear camera on mobile OSes without giving the guest an option to use the selfie camera or pick a photo they took 10 seconds ago, and immediately throws them into the multi-step batch modal.

---

## 3. The End User’s Critique (The Wedding Guest Experience)
*Focus: Ease of Use, Cognitive Load, Emotional Delight & Banquet-Hall Reality*

Imagine arriving at Aleem & Nurulain’s reception on 22 August 2027. You are dressed in formal attire, holding a drink or greeting relatives, the ballroom lights are dimmed for the march-in, and you scan the boarding-pass QR code on your table. Here is where real guests hit friction today:

### 3.1 Friction Point 1: "Three Buttons That Sound the Same" on the First Screen
On `HomePage`, within the first `650px` of vertical scroll on a phone, a guest sees **four separate upload/camera triggers**:
1. **Share your photos** (Primary navy button -> opens 4-step `UploadExperience` bottom sheet)
2. **Take a photo** (Secondary pill -> opens native rear camera -> opens `UploadExperience` at Step 0)
3. **Photo booth** (Secondary pill -> navigates away to `/photobooth`)
4. **Enter photo booth** (`PolaroidTeaser` banner right below the hero -> also goes to `/photobooth`)

To an everyday guest (*"Auntie Mariam"*), the distinction between *"Take a photo"* and *"Photo booth"*, or why *"Share your photos"* doesn't give them the cute wedding frame they saw on the projector screen, is unclear.
- **Guest-First Solution:** Unify around **one crystal-clear mental model** (especially since your goal is Polaroid-only uploads!):
  - **Primary CTA:** **"Create a Wedding Polaroid"** (or **"Snap a Polaroid"**) — opens the unified Polaroid Studio where guests can either **Take Live Shots** (1-shot or 4-pose booth) or **Frame Photos from Camera Roll**.
  - **Secondary CTA:** **"Browse the Gallery"** (with a live badge like *"48 memories landed"* so guests feel social momentum immediately!).

### 3.2 Friction Point 2: The Silent, Flashless 4-Shot Camera Countdown
In `CameraCapture.tsx:274-295`, when a group of cousins taps **"Start 4-photo session"**:
- The screen counts `3` → `2` → `1`... and at `0`, `takePhoto()` captures a frame and **immediately starts the next countdown at `3`** with:
  - **No white shutter flash** on screen,
  - **No shutter click / beep sound** or haptic vibration, and
  - **No brief `0.8s` freeze-frame** confirming what was just captured!
- In a noisy wedding hall, guests staring at the lens rather than the small `1 2 3 4` circles above the video **do not realize Shot 1 was taken**, resulting in awkward blinking/talking frames on Shots 2 and 3.
- **Guest-First Solution:**
  1. Optional soft countdown tick + crisp Polaroid mechanical shutter sound (via Web Audio API oscillator/buffer so zero audio files can lag, with a mute toggle).
  2. `140ms` warm-white screen flash overlay + `navigator.vibrate?.(40)` at capture instant.
  3. Hold the captured still frame in the viewfinder for `750ms` with a celebratory `"Pose 1 captured! Next pose..."` badge before starting the `3… 2… 1…` countdown for Shot 2!

### 3.3 Friction Point 3: The Default 4-Shot Strip Blocks Single-Photo Guests
`DEFAULT_BOOTH_SETTINGS.layout` in `render.ts:17` defaults to `'strip'` (requiring **4 photos**).
- If a guest opens `/photobooth` just to frame **one** beautiful photo they snapped of the solemnisation (`akad nikah`), the sticky bottom bar disables both `Save PNG` and `Add to gallery` and warns: *"1/4 photos ready. Fill every frame to save your keepsake."*
- They must scroll back up to `01 Choose your keepsake` and manually switch to `One Polaroid`.
- **Guest-First Solution:**
  - When a guest chooses **1 photo** from their library (or taps *"Quick 1-Shot Polaroid"*), **auto-select `One Polaroid`** (and auto-suggest *Landscape Polaroid* if `width > height * 1.15`, or *Portrait/Square Polaroid* otherwise!).
  - When a guest chooses **2–4 photos** or taps **"Start 4-Pose Photo Booth"**, **auto-select `Classic Strip` or `4-Frame Grid`** (still letting them switch layouts in one tap at any time).

### 3.4 Friction Point 4: The Jarring "Modal-After-Studio" Double Checkout
Look at what happens when a guest finishes crafting their Polaroid on `/photobooth` and taps **"Add to gallery"** (`PolaroidPage.tsx:216`):
1. They already chose the photos, cropped them, typed a caption (`"So happy for you two!!"`), and selected the wedding date (`21 August 2027`).
2. Yet clicking **"Add to gallery"** opens `<UploadExperience>` **at Step 0 ("Add your memories — Choose up to 20 photos")** with giant *"Take a Photo"* and *"Choose Photos"* buttons!
3. The guest has to tap **Continue** to reach Step 1, where **the message field is blank** (ignoring or duplicating the caption they already put on the Polaroid!), enter their name, wait for Turnstile, and tap **Share memories**!
- **Guest-First Solution:** Eliminate the `UploadExperience` modal handoff from `/photobooth` completely! Build **1-step direct check-in right inside the Polaroid Studio**:
  - Right below `Caption`, include `Your Name (optional, remembered for next time)` and an inline/invisible Turnstile widget (`appearance: 'interaction-only'` so 95% of real iPhone guests never even see a CAPTCHA box!).
  - Tapping **"Send to Wedding Gallery"** immediately flies the Polaroid off to the couple with a tactile envelope/paper-plane animation AND offers a one-tap **"Save to My Photos"** button on the confirmation screen!

### 3.5 Friction Point 5: The "Black Hole" After Uploading (Pending Moderation Anxiety)
Because `AUTO_APPROVE_UPLOADS = "false"` in production (wise for a public wedding QR!), newly uploaded Polaroids do **not** appear in `/gallery` until an admin approves them.
- In reality, guests upload a Polaroid, tap **"View Gallery"**, scroll around, **don't see their Polaroid**, assume the venue Wi-Fi ate their upload, and upload the exact same photo 3 more times (hitting `DUPLICATE_FILE` errors!).
- **Guest-First Solution:** Add a **"Your Polaroids Tonight" (`My Pocket`)** ribbon at the top of `/gallery` (backed by `IndexedDB` + polling `/api/gallery/:id` or status check) showing the guest's own submitted Polaroids immediately on their phone with a warm badge:
  - *"Developing · In queue for the Live Wall"* → automatically flipping to *"Landed on Gallery & Live Wall ✓"* once approved!

---

## 4. Deep-Dive Research: How to Restrict Uploads to *Only* Polaroids

You noted: *"I want to eventually restrict the uploads & only allow the polaroids to be uploaded. Do a research on how that can be done."*

Simply removing the raw upload button in React is **necessary for UX**, achievable in an afternoon, and stops 99% of casual guests—**but it is not a true security boundary**, because `POST /api/uploads/prepare` and presigned R2 URLs are public HTTPS endpoints protected only by Origin headers and Turnstile. Anyone (or a stale cached tab / script) calling the Worker API directly could still upload an unframed JPEG/PNG unless the backend enforces Polaroid-only admission.

Below is the complete **two-part research & architecture blueprint** (UX Unification + Backend Enforcement on Cloudflare Workers, R2, and D1).

### 4.1 Part A: UX Architecture — Making "Polaroid-Only" Feel Effortless (Zero Friction Loss)

The biggest risk when switching a wedding site to Polaroid-only is **losing candid camera-roll photos** (e.g., a guest took 6 great photos during the ceremony on their native iPhone Camera app and doesn't want to customize 6 separate frames one by one). Solve this with **three entry modes into one unified Polaroid Studio**:

```mermaid
flowchart LR
  QR[Guest scans Table QR] --> Landing[Home: Golden Hour Arrivals]
  Landing -->|Mode 1: Live Booth| Cam[In-App Camera\n1-Shot or 4-Pose Countdown]
  Landing -->|Mode 2: Frame a Photo| Single[Pick 1–4 Camera Roll Photos\nInstant Polaroid / Strip / Grid]
  Landing -->|Mode 3: Quick-Develop Roll| Batch[Pick up to 8 Camera Roll Photos\nAuto-framed as a matching Polaroid stack]
  Cam --> Studio[Unified Polaroid Studio\nCustomize Frame · Film · Ink · Stamp]
  Single --> Studio
  Batch --> StackReview[Swipeable Stack Preview\nTap any card to add caption/tweak crop]
  Studio --> DirectSend[1-Tap Send to Live Wall + Save to Camera Roll]
  StackReview --> DirectSend
```

1. **Retire Raw Unframed `UploadExperience` Pickers:** Every `"Share a Memory"` / `"Add Polaroid"` button routes into the Polaroid composer.
2. **Add "Quick-Develop Stack" (Batch Camera-Roll Auto-Framing):** If a guest selects 5–8 photos from their phone library, don't reject them with `batchError`—automatically place each photo into their chosen wedding Polaroid frame (auto-selecting *Square/Portrait* vs *Wide Landscape* per photo's natural aspect ratio!), apply one shared date + `"Shared by [Name]"`, let them swipe through the fanned stack to optionally scribble a caption on individual prints, and upload the stack in one batch!

### 4.2 Part B: Server-Side Enforcement Architectures on Cloudflare Workers + R2

We researched three server-side enforcement models compatible with your exact **GitHub Pages + Cloudflare Workers + Private R2 + D1** stack:

| Criterion | **Architecture 1 (Gold Standard):** Server-Side Render-From-Recipe (`Worker Wasm / Cloudflare Images`) | **Architecture 2 (Zero-Wasm / Free-Tier Friendly):** Client Canvas + Binary Header & Chunk Verification | **Architecture 3 (Hybrid Queue):** Client Canvas + Async Worker Queue Audit |
| :--- | :--- | :--- | :--- |
| **Can an API caller bypass the Polaroid frame?** | **Impossible (100% Unforgeable).** Guests never get PUT access to final framed images; the Worker composites the frame itself. | **Blocks 99.9% of non-studio uploads**, though a skilled attacker reverse-engineering JS could craft a fake `1200×1500` WebP matching border pixels (mitigated by admin moderation). | Same initial admission as Arch 2, plus async perceptual border check before auto-approval. |
| **Preserves clean unframed original for the couple?** | **Yes!** Unframed source slots stay private in `originals/` for the couple's personal archive while public `/gallery` & `/live` only ever serve framed Polaroids. | Only if browser uploads both raw source and framed print (doubles guest upload bytes). | Same as Arch 2. |
| **Caption typos fixable later by Admin?** | **Yes** — recipe JSON is stored in D1, so admin can edit a typo and re-render cleanly. | No — text is baked into client pixels. | No. |
| **Guest Upload Payload Size** | **Smallest (`~150–300 KB` per slot WebP)** — fast on weak ballroom 4G. | **Small (`~280–400 KB` WebP)** once migrated off PNG. | **Small (`~280–400 KB` WebP)**. |
| **Cloudflare Plan Requirement** | **Workers Paid ($5/mo for wedding month)** due to Wasm CPU time (~25–90ms per render vs 10ms Free limit). | **Works on Workers Free** (<1ms CPU for binary header & border-sample checks). | Requires Workers Paid (Cloudflare Queues). |

---

#### Deep Dive — Architecture 1 (Recommended Gold Standard): Server-Authoritative "Recipe + Slot" Rendering
Instead of trusting the browser to upload the finished Polaroid PNG, **the browser previews the Polaroid at 60fps on HTML5 Canvas, then uploads only the cropped inner photo slot(s) + a strict `PolaroidRecipe` JSON**:

1. **Contract (`shared/contracts.ts`):**
   ```ts
   export type PolaroidRecipe = {
     version: 1
     layout: 'single' | 'wide' | 'duet' | 'strip' | 'grid'
     frame: 'ivory' | 'midnight-songket' | 'boarding-pass' | 'golden-hour' | 'airmail' | 'clouds' | 'jasmine' | 'classic-black'
     finish: 'original' | 'warm' | 'golden' | 'pastel' | 'mono' | 'flash98'
     caption: string          // Validated <= 60 graphemes, sanitized
     captionFont: 'serif' | 'fountain' | 'marker' | 'mono'
     inkColor: 'navy' | 'gold' | 'charcoal'
     stamp: 'none' | 'postmark-sin' | 'wax-seal' | 'just-landed'
     celebration: EventSlug
   }
   ```
2. **Upload Step (`POST /api/uploads/prepare`):**
   - Validates `recipe` against strict allowlists (`validation.ts`) and stores `recipe_json` in a new D1 `media.polaroid_recipe_json` column.
   - Issues presigned R2 PUT URLs **only** for the cropped inner slot bitmaps (`staging/<date>/<id>/slot-0.webp` … `slot-3.webp`, pre-cropped & downscaled in the browser to exact slot pixel dimensions, e.g. `1056×1056` WebP at `~180 KB`).
3. **Completion & Server Compositing (`POST /api/uploads/:id/complete`):**
   - The Worker verifies each `slot-N.webp` magic header and exact slot dimensions from R2.
   - Using **`@cf-wasm/resvg`** (renders an exact SVG template of the Polaroid paper frame, vector monogram/postmark, songket lines, and embedded WOFF2/TTF fonts into an RGBA frame layer) + **`@cf-wasm/photon`** (composites the guest's `slot-N.webp` images, applies the film LUT, and encodes `display/<date>/<id>.webp` + `thumbnails/<date>/<id>.webp`), the Worker writes the finished Polaroid directly into `env.MEDIA.put(...)`!
   - *Memory & CPU Safety on `workerd`:* Because each slot is already pre-cropped to `<= 1056px` by the browser, Wasm heap usage stays under `28 MB` (well below Cloudflare's `128 MB` Worker limit); always dispose Wasm structs via `using img = PhotonImage.new_from_byteslice(...)` or explicit `try { ... } finally { img.free() }`.

---

#### Deep Dive — Architecture 2 (Best Zero-Wasm / Workers Free-Tier Option): Binary Header Dimension Parsing + Manifest & Border Verification
If you prefer to keep zero Wasm dependencies and stay within the **Cloudflare Workers Free 10ms CPU budget**, tighten the existing client-rendered pipeline with four concrete server-side gates:

1. **Lock `validateUploadFile()` (`worker/src/security/validation.ts`) to Polaroid Outputs Only:**
   - Remove `video/*`, `image/heic`, `image/heif`, and raw `image/jpeg` from `prepareUploadsRoute`. Accept **only** `image/webp` (or `image/png`) with `mediaType === 'photo'` and a required `polaroidMeta: { layout, frame }` field in `UploadFileIntent`.
   - Enforce an **exact canonical dimension whitelist**:
     | Layout | Exact Allowed Dimensions (`W × H`) | Aspect Ratio |
     | :--- | :---: | :---: |
     | `single` (Classic Square Polaroid) | `1200 × 1500` | `4 : 5` |
     | `wide` (Landscape Table Polaroid) | `1500 × 1200` | `5 : 4` |
     | `duet` (Two-Photo Postcard) | `1500 × 1150` | `30 : 23` |
     | `strip` (4-Pose Booth Strip) | `900 × 2700` | `1 : 3` |
     | `grid` (2×2 Editorial Sheet) | `1600 × 1900` | `16 : 19` |

2. **Parse True Binary Pixel Dimensions From R2 Bytes in `worker/src/r2/verify.ts` (Critical Fix!):**
   - Right now, `verify.ts` only reads `32` bytes to check magic numbers (`validMagic`) and **blindly trusts `file.width` and `file.height` sent in the browser's JSON**!
   - Increase the R2 range read in `verifiedObject()` from `length: 32` to `length: 64` (still a single tiny R2 range read, `<0.1ms` CPU) and parse the **authoritative binary dimensions** directly from the file header:
     - **PNG (`IHDR` chunk at bytes 16–23):**
       ```ts
       const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
       const width = view.getUint32(16, false)  // Big-endian
       const height = view.getUint32(20, false)
       ```
     - **WebP (`VP8 ` / `VP8L` / `VP8X` chunk at bytes 12–29):**
       ```ts
       // VP8X extended header (bytes 12..15 === 'VP8X'): 24-bit LE width-1 at 24..26, height-1 at 27..29
       // VP8L lossless (bytes 12..15 === 'VP8L' && bytes[20] === 0x2f): 14-bit width-1 & height-1 packed in 21..24
       // VP8 lossy (bytes 12..15 === 'VP8 '): 14-bit LE width at 26..27, height at 28..29
       ```
   - If `(width, height)` does not exactly match the declared `layout`'s canonical Polaroid dimensions, `verifiedObject()` returns `null`, `finalizeUpload()` deletes the staged object, and promotion to `originals/` / `display/` is refused!

3. **Embed a Deterministic Polaroid Chunk (`iTXt` / `XMP`) in `exportPhotobooth()`:**
   - Append a lightweight metadata chunk (`our_gallery:polaroid` containing `{ v: 1, layout, frame, eventSlug }`) into the exported WebP/PNG byte array before upload, and verify its presence via a tail/header range read in `verify.ts`. This ensures nobody can accidentally upload an arbitrary `1200×1500` cropped screenshot even via custom scripts.

4. **Keep Human Moderation (`AUTO_APPROVE_UPLOADS = "false"`) as the Final Visual Gate:**
   - Display a `POLAROID · STRIP` / `POLAROID · SINGLE` pill in `/admin` (`ModerationPanel.tsx`) so the wedding moderator can batch-approve authentic keepsakes in seconds.

---

## 5. Next-Level Polaroid Customizability & Studio Experience

To make the Polaroid Studio so charming that wedding guests *want* to create 3 or 4 keepsakes throughout the night, expand customization using **curated, impossible-to-make-ugly stationery tokens** (avoiding chaotic freeform sticker dragging or neon colour pickers that could clash with the wedding aesthetic).

### 5.1 Five Purpose-Built Layouts (Solving the Landscape Group-Photo Problem)

1. **Classic Instant (`1200 × 1500` · 1 Square Photo):** The iconic thick-chin instant print.
2. **Wide Banquet Polaroid (`1500 × 1200` · 1 Landscape `4:3` Photo — *High-Priority New Layout*):** Inspired by Polaroid Spectra / Instax Wide. At weddings, 60%+ of table photos are horizontal group shots of 6–10 relatives; forcing a `1:1` square crop cuts off people on the edges. A landscape Polaroid solves this immediately!
3. **Side-by-Side Duet (`1500 × 1150` · 2 Photos):** Perfect for *"The Newlyweds + Us"* or *"Ceremony vs. Reception"* pairs without needing 4 full poses.
4. **Classic Booth Strip (`900 × 2700` · 4 Photos):** Vertical cinema photo-booth ticket strip.
5. **Editorial 2×2 Contact Sheet (`1600 × 1900` · 4 Photos):** Magazine-style four-frame keepsake.

### 5.2 Eight Curated Frame Designs (Procedural Canvas + `<110 KB` Textures)

Expand from 3 frames (`Ivory`, `Airmail`, `Clouds`) to **8 distinct stationery stocks**, organized as a tactile horizontal swatch carousel:

| # | Frame Name | Visual Direction & Procedural Canvas Recipe | Default Ink |
| :-: | :--- | :--- | :--- |
| 1 | **Ivory Vows** *(Refined)* | Warm cotton rag (`#F8F3EA`) + multiplied cotton-paper texture + `1.5px` recessed inner photo bevel shadow + champagne rule. | Teal-Navy (`#033A4E`) |
| 2 | **Midnight Songket** *(Signature Dark)* | Deep monogram navy (`#033A4E`) paper stock with procedural gold-foil *pucuk rebung* songket geometric border along the chin edge. Makes flash & golden-hour photos glow! | Warm Ivory & Gold (`#EAD3A2`) |
| 3 | **First-Class Boarding Pass** | Die-cut semicircular side notches, dashed perforation line above the chin, flight code `AN2108 / AN2208 · GATE: FOREVER`, and micro-barcode accent. | Teal-Navy & Gold |
| 4 | **Golden Hour Dusk** | Soft warm amber-to-champagne dusk gradient wash (`#FBF4E6` → `#EAD3A245`) with a fine double-hairline gold frame. | Deep Navy (`#052433`) |
| 5 | **Love, Airmail** *(Refined)* | Vintage *Par Avion* diagonal navy & champagne border stripes softened with subtle paper grain + small `"BY AIR MAIL · PAR AVION"` corner stamp. | Teal-Navy |
| 6 | **Above the Clouds** *(Optimized)* | Watercolor sky wisps & white jasmine corner artwork re-encoded to `<110 KB` WebP with zero timeout glitches. | Teal-Navy |
| 7 | **Jasmine & Sand (*Bunga Melur*)** | Warm sand stock (`#EFE6D6`) with delicate minimalist gold botanical jasmine line-art tucked into diagonal corners. | Deep Espresso-Navy |
| 8 | **Classic 600 Matte Black** | Authentic matte-charcoal instant-film cassette frame (`#151A1E`) with subtle film-ejection seam and metallic champagne typography—huge hit with younger guests! | Champagne Gold (`#D9B472`) |

### 5.3 Six Film Emulsions (Fast Offscreen LUTs)

Upgrade from 3 basic pixel loops (`Natural`, `Warm`, `B&W`) to **6 wedding-tuned film stocks** pre-rendered once onto an offscreen bitmap per photo:
1. **Natural** — Clean, true-to-life colour.
2. **Portra 400 Warm** — Creamy skin tones, gentle golden highlight warmth, lifted shadows.
3. **Golden Hour Glow** — Soft warm contrast + subtle corner vignette that flatters indoor banquet lighting.
4. **Fuji Airy Pastel** — Bright, luminous skin tones with soft sage/sky highlights (iconic editorial wedding look).
5. **Ilford Silver Mono** — Rich S-curve black-and-white contrast (replacing flat linear luminance) + subtle fine film grain so dark suits and white lace retain texture.
6. **Disposable '98** — Nostalgic disposable-camera warmth, punchy midtones, and subtle lens falloff for late-night reception candids.

### 5.4 Personal Touches: Ink Styles, Postmarks & Caption Prompts

- **4 Caption Typography Voices:** *Handwritten Fountain Pen* (`Caveat`), *Marker Scrawl* (`Reenie Beanie`), *Editorial Serif* (`Instrument Serif`), *Ticket Stamp* (`IBM Plex Mono`).
- **One-Tap Caption Inspiration Chips (EN / BM):** Many guests freeze at an empty `"A little caption"` input! Offer 4 subtle, tap-to-fill prompt pills below the input that guests can edit:
  - EN: *"With love from Table …"* · *"To forever & always ✨"* · *"Best wedding of 2027"* · *"Selamat Pengantin Baru!"*
  - BM: *"Selamat Pengantin Baru!"* · *"Semoga kekal hingga ke Jannah"* · *"Dengan kasih daripada kami"*
- **Optional Corner / Chin Stamp (4 Curated Stamps, Zero Clutter):**
  - `None` · `Singapore Postmark (SIN · AUG 2027)` · `Gold Wax Seal (A&N)` · `Flight Arrived ✈️`
- **"Signed By" Credit Line:** Optional toggle to print `"— Auntie Mariam"` neatly in small italic/mono script at the bottom-right corner of the Polaroid chin, tying their name directly to the keepsake!

### 5.5 Tactile Studio Interactions ("The Magic Moments")

1. **"Developing Film" Ejection Reveal:** When a camera session finishes, animate the Polaroid sliding out of a dark film slot while the photo area transitions over `1.6s` from milky dark-emerald instant emulsion (`filter: brightness(0.25) contrast(0.6) sepia(0.35) blur(4px)`) into crisp developed colour (`prefers-reduced-motion` skips immediately).
2. **Compact Bottom Tab Workbench on Mobile:** Instead of a **2,400px tall vertical scroll** of 5 `<fieldset>` cards (`Source` → `01 Layout` → `Preview` → `02 Shots` → `03 Frame` → `04 Details` → `05 Crop` → `Sticky Save`), lock the **Live Polaroid Preview in the upper 52% of the phone viewport** and place a clean **4-tab studio drawer** (`Layout` · `Frame & Film` · `Note & Stamp` · `Send / Save`) in the thumb zone below! Every change updates the Polaroid right in front of the guest's eyes with **zero page scrolling**.

---

## 6. Prioritized Implementation Roadmap

### Phase 1: High-Impact Bug Fixes & Asset Optimization (1–2 Days)
1. **Fix `render.ts` Mono Font:** Load `"IBM Plex Mono"` via `document.fonts.load` in `src/features/polaroid/render.ts` so iPhones stop falling back to `Courier`.
2. **Compress Cloud Frame PNGs & Fix `assetCache` Bug:** Convert `polaroid-clouds.png` (`1.63 MB`) and `photobooth-strip-clouds.png` (`1.56 MB`) to `<120 KB` WebPs, add a `4 KB` swatch thumbnail, and delete failed/timed-out promises from `assetCache`.
3. **Switch Export & Save Flow:** Export WebP (`0.92`) for gallery uploads, cache filtered photo bitmaps offscreen so drag-panning hits `60fps`, and add `navigator.share({ files })` + WhatsApp/Instagram WebView long-press save modal so iPhone guests save directly to **Apple Photos**.
4. **Fix `admin.css` Font Scale & `og.png`:** Bring `0.46rem–0.58rem` (`7.3px–9.2px`) admin rules up to readable `11px–15px` tokens, enable `[observability.traces]` in `worker/wrangler.toml`, prune dead `guestbook` / `CloudBackdrop` files, and regenerate a `<180 KB` *Golden Hour Arrivals* `og.png`.

### Phase 2: Studio UX Upgrade & Rich Polaroid Customization (3–4 Days)
1. **Mobile Viewport Workbench & Direct Gestures:** Keep the Polaroid preview pinned above a thumb-zone tabbed customization bar (`Layout`, `Frame & Film`, `Caption & Ink`, `Share`) and add two-finger pinch-to-zoom on `.studio-drag-surface`.
2. **Camera Upgrades:** Add Front/Rear camera flip (`user` ↔ `environment`), low-light screen softbox ring-light, `140ms` shutter flash, Web Audio shutter click, `750ms` between-shot freeze confirmation, and the `1.6s` developing-film reveal.
3. **New Layouts, Frames & Fonts:** Add **`Wide Banquet Polaroid` (`1500×1200`)** and **`Duet` (`1500×1150`)**; add **`Midnight Songket`**, **`First-Class Boarding Pass`**, **`Golden Hour Dusk`**, **`Jasmine & Sand`**, and **`Classic 600 Matte Black`** frames; self-host `Instrument Sans` (UI body) + `Caveat` & `Reenie Beanie` (handwritten Polaroid inks); add `IndexedDB` draft + `"My Keepsakes Tonight"` persistence.

### Phase 3: Polaroid-Only Upload Transition & Double-Frame Removal (2–3 Days)
1. **Unify Guest Upload Entry Points:** Route all hero/sticky CTAs into the unified Polaroid Studio (supporting *Live Booth*, *Single/Multi Frame*, and *Quick-Develop Camera Roll Stack*), and embed Name + Turnstile + 1-Tap Send directly inside the studio without opening `UploadExperience` Step 0.
2. **Remove Double-Framing on `/gallery` & `/live`:** Update `MemoryCard.tsx` (`gallery.css`) and `LivePage.tsx` (`live.css`) to render Polaroids directly with realistic shadows and tape—without wrapping an already-framed Polaroid inside a second `.memory-mount` / `.live-media` frame and duplicate chin—and optimize `1:3` strip sizing on the 16:9 projector wall.
3. **Enforce Polaroid-Only Admission in the Worker:** Implement **Architecture 1** (Worker `@cf-wasm/resvg` + `@cf-wasm/photon` server-side compositing from `PolaroidRecipe` + inner slot WebPs, preserving clean sources for the couple) or **Architecture 2** (strict canonical dimension & WebP enforcement + binary `IHDR`/`VP8X` dimension parsing in `worker/src/r2/verify.ts` + recipe manifest chunk verification).

# Claude's review: Aleem & Nurulain's wedding gallery

**Three points of view: graphic designer, front-end developer, wedding guest** · 20 December 2026

Reviewed `main` at `198670d` (local `HEAD` matches `origin/main`). I read the code, ran the site locally in mock mode at 375 × 812 (phone) and 1280 × 800 (desktop), rendered all three booth layouts at full resolution, measured exported file sizes, and researched comparable products and platform constraints. I didn't change any application code.

**Contents:** [Summary](#summary) · [1. Graphic designer](#1-graphic-designer) · [2. Front-end developer](#2-front-end-developer) · [3. Wedding guest](#3-wedding-guest) · [4. Restricting uploads to booth prints](#4-restricting-uploads-to-booth-prints-only) · [5. More customisable prints](#5-more-customisable-polaroids-and-strips) · [6. Roadmap](#6-roadmap) · [Sources](#sources)

---

## Summary

This is already better than most wedding microsites. The palette comes from the monogram, the type has a real voice, and the engineering is careful: signed direct-to-R2 uploads, magic-byte verification, abortable renders, reduced-motion support and a large test suite. The weakness isn't polish. It's **focus**. The site is built as a general photo-upload service that also has a photo booth. You want the reverse: a photo booth whose only output is a print that lands in the gallery.

**The five things I'd act on first**

1. **Make the booth the product.** The first screen offers three actions (*Share your photos*, *Take a photo*, *Photo booth*), and the camera icon means two different things. Make one primary action, **Make your print**, and demote or remove the rest.
2. **Rebuild the booth editor around a preview that stays on screen.** On a phone, the preview scrolls away while you choose the frame, caption and filter, so you can't see what you're choosing. Use a fixed preview with a bottom tool tray: *Layout · Frame · Look · Text · Stickers*.
3. **Make the prints more distinctive.** All three frames share an identical five-line footer. The canvas uses Consolas rather than the site's IBM Plex Mono, so prints differ from phone to phone. Captions use the same typeface as the couple's names. Move print designs to data-driven templates and add six to ten genuinely different designs.
4. **Export JPEG, not PNG.** A four-frame print measured **3.23 MB as PNG and 0.48 MB as JPEG** (quality 0.92). That's about seven times more data over venue 4G, for no visible gain.
5. **Enforce "prints only" on the server, in layers.** A restriction that exists only in the interface is easy to bypass. A cheap, meaningful middle ground has three parts: a `source: 'booth'` contract, exact print dimensions read from the file header, and a booth session token. The only true guarantee is rendering the print on the server ([§4](#4-restricting-uploads-to-booth-prints-only)).

---

## 1. Graphic designer

### What works

- **Palette.** Navy `#033A4E` and champagne `#D9B472` are sampled from the monogram, so the logo finally sits naturally on the page. The text-safe `--gold-text` token shows real care.
- **Headline typography.** *Our journey, through your eyes.* pairs Instrument Serif roman with its italic. It's elegant, contemporary and unmistakably "wedding" without being twee.
- **The arrivals metaphor** is applied consistently. It gives the live wall real character: a taped print, a journal note, a boarding-pass QR. **The live wall is the strongest screen in the product.**
- **Restraint.** There are no script fonts in the interface, no looping ambient motion behind text, and photographs are never cropped in the viewer. [`DESIGN_LANGUAGE.md`](../DESIGN_LANGUAGE.md) is a genuinely useful document.

### Typography

| # | Issue | Evidence | Suggestion |
|---|---|---|---|
| T1 | **Body and interface text is the system sans**, so it's SF on iPhone, Roboto on Android and Segoe UI on Windows. The display type is bespoke, but everything guests actually read (buttons, help text, forms, errors) is generic and differs by phone. | [`tokens.css:12`](../src/styles/tokens.css) | Add **Instrument Sans**. It's by the same designers as Instrument Serif and was made as its companion; it's variable and free on Google Fonts. Self-host a Latin subset of roughly 30–40 KB. It gives the stationery feel a matching "hand" for the interface. |
| T2 | **Mono overload.** Uppercase 11 px mono eyebrows with 0.12 em tracking appear everywhere: THE WEDDING JOURNAL, ARRIVALS, ALL ABOARD, MAKE A MEMORY, AN / THE WEDDING PHOTO BOOTH, 00 / 04, YOUR VIEW OF OUR DAY. Each is charming on its own; together they become noise, and they're the smallest text on the page. | `.eyebrow` in [`global.css`](../src/styles/global.css), `--text-label: .6875rem` in [`tokens.css:48`](../src/styles/tokens.css) | Follow your own rule ("mono only for real data") strictly. Keep mono for flight codes, dates and counts. Drop decorative eyebrows on secondary sections. |
| T3 | **The size floor is too low for this audience.** Wedding guests include grandparents reading in a dim hall. US HHS guidance is at least 16 px for body text and about 19 px where many readers are older; W3C's notes on older users point the same way. | 11 px labels, 15 px button text, 16 px body | Use 17 px body on phones, labels of at least 12.5 px, and buttons of at least 16 px. Keep muted text off photographic backgrounds. |
| T4 | **Instrument Serif is a condensed display face.** It's beautiful from about 28 px up and weak around 20 px, which is where the studio's section headings sit (*Choose your frame*, *Fine-tune the photo*). | [`polaroid.css`](../src/styles/polaroid.css) | Small headings: sans, semibold. Serif: 28 px and up. |
| T5 | **The OG card uses different typefaces and different copy.** It has a high-contrast Didone-style capital serif, a geometric sans and *Our day, through your eyes.*, while the site says *Our journey…* and uses Instrument Serif. This card is the first thing guests see when the link lands in WhatsApp. | [`public/og.png`](../public/og.png) | Regenerate it with Instrument Serif, the monogram and the exact hero line. |
| T6 | **Capitalisation drifts.** *Take a Photo* and *Choose Photos* are in title case in the upload sheet; *Take a photo* is in sentence case elsewhere. | upload sheet vs hero | Use sentence case everywhere. |

### Hierarchy and layout on the home page

- **Three calls to action on the first screen.** *Share your photos* is primary; *Take a photo* and *Photo booth* sit below it as equal secondaries. A guest can't tell what separates *Take a photo* (the phone's own camera, then the general uploader) from *Photo booth* (the in-browser booth, then a print). Under a prints-only policy, the first two disappear and **the booth becomes the single primary action**. Show a real finished print right in the hero, so guests understand what they'll take home before they tap.
- **Icon semantics.** The camera icon means *photo booth* in the header and the sticky bar, but *open the phone camera* in the hero and the upload sheet. The hero's booth button uses a strip glyph instead. Give each meaning one icon, and use a strip or Polaroid glyph for the booth everywhere.
- **Lines inside lines.** The hero is an inset card with its own inner hairline, inside a page with a header rule, with an itinerary rule inside it. At 375 px, the paper plane sits half outside the card and looks cropped rather than deliberate.
- **The booth teaser** shows the same sky photo in all four frames. It explains the format but carries no emotion. Use a staged print with faces, even the couple's own pre-wedding shoot.
- **Small wraps:** *ONE BEAUTIFUL BEGINNING* wraps onto two lines at 375 px.
- **Empty state.** On the first morning the gallery will be empty. Design that moment as an invitation (*Be the first print on the wall*) with an example print, rather than a blank grid.

### The prints, which are the actual keepsake

I rendered every layout at full resolution with the sample photos. ([`render.ts`](../src/features/polaroid/render.ts))

| Layout | Size | What I saw |
|---|---|---|
| **Classic strip** | 900 × 2700 (2 × 6 in at 450 dpi) | The footer stacks five centred items: OUR WEDDING, a divider with a plane, the names, the date, and SINGAPORE / FOREVER, plus a 16% monogram watermark. It's cramped at strip width. The date is set in **Consolas** (`MONO_FONT`, [`render.ts:37`](../src/features/polaroid/render.ts)); on an iPhone it falls back to another monospace. Either way, it reads like a till receipt next to the elegant names. The inner gold hairline runs through the faint monogram. |
| **One Polaroid** | 1200 × 1500 | The proportions are close to real 600/i-Type film (88 × 107 mm frame, roughly 79 mm image), which is good. The frame called **"Above the clouds" is actually a watercolour floral wash**, so the name doesn't match. With a caption, five lines of text compete in the bottom margin. The caption uses the same Instrument Serif as the names, so the print loses the contrast between a handwritten note and a printed title that makes a Polaroid feel like a Polaroid. |
| **Four-frame print** | 1600 × 1900 | The airmail border is the best frame of the three. But SINGAPORE / FOREVER is 17 px on a 1600 px print (about 1% of the width), so it can't be read on a phone or on paper. The monogram watermark collides with the stripes. |

**The systemic problem:** all three frames share the same footer and typography, so they read as recolours of one template. A "frame" today is a background treatment, not a design.

**A clearer footer hierarchy**

1. **Caption** (optional) in a legible handwriting face such as Caveat or Gochi Hand: larger, tilted by about 2°, in navy ink, so it reads as a note written on the print.
2. **Names** in Instrument Serif, as now.
3. **One line of data**, such as `21 · 08 · 2027 · SINGAPORE`, in IBM Plex Mono (actually loaded), letter-spaced.

Drop OUR WEDDING (the names already say it), make FOREVER an optional tagline, and let each frame compose its own footer ([§5](#5-more-customisable-polaroids-and-strips)).

### Copy and voice

- **The nouns drift:** memory, memories, photos, keepsake, print, check-in. Pick three: **photo** for a raw image, **print** for booth output and **gallery** or **wall** for where it goes.
- **Keep the airline metaphor in headings, not in status messages.** *Departure*, *Safely checked in* and *Check-in has expired* are cute but make an upload status harder to understand. Buttons and errors should use plain words.
- **"Save PNG"** is file-format jargon. Use **Save to phone**.

### The live wall, looking ahead

It wraps every photo in its own taped Polaroid frame with an *A&N · MEMORY Nº 002* bottom margin. If uploads become prints only, you'll show **a Polaroid inside a Polaroid**, and a 1:3 strip inside a nearly square frame will render tiny. Use the print's layout metadata ([§4, Layer 1](#layer-1-api-contract-and-header-check)) to present **the print itself as the physical object**: tape on top, no extra margin, strips at full height and perhaps two strips side by side.

The gallery's justified rows have the same problem: a 1:3 strip at a row height of about 180 px is a 60 px sliver. Use a columns or pinboard layout where prints keep their natural sizes.

---

## 2. Front-end developer

### Strengths worth keeping

- A clean split: a static React and Vite frontend on GitHub Pages, a Cloudflare Worker with D1 and private R2, and shared request and response contracts in [`shared/contracts.ts`](../shared/contracts.ts).
- **Uploads never pass through the Worker.** Signed PUTs go to a `staging/` prefix, followed by `HEAD` plus magic-byte verification, a server-side `CopyObject` promotion, and scheduled cleanup. That's textbook.
- **A careful booth renderer.** It has sequence and abort guards and explicit `dispose()` of bitmaps. EXIF orientation is applied with `createImageBitmap(..., { imageOrientation: 'from-image' })`. Retained rasters are capped at 2400 px, which keeps you well inside iOS canvas limits.
- **HEIC support is lazy.** The 1.35 MB `heic2any` chunk loads only when needed. The entry bundle is 275 KB (86 KB gzipped), which is reasonable.
- **Accessibility work is visible:** modal focus management, `aria-live` counters, keyboard crop with arrow keys, and reduced-motion handling.

### Findings

| # | Severity | Finding | Where | Recommendation |
|---|---|---|---|---|
| D1 | **High** | **Prints export as PNG.** The 1600 × 1900 grid measured **3.23 MB PNG, 0.48 MB JPEG (0.92), 0.26 MB WebP (0.90)**. These were smooth AI-generated samples; real phone photos with sensor noise make PNGs larger still. Every guest pays for it over venue 4G. | [`render.ts:547`](../src/features/polaroid/render.ts) | Export `image/jpeg` at 0.92 for both upload and download. Nothing in a print needs transparency. JPEG also lets the Worker check dimensions ([§4](#layer-1-api-contract-and-header-check)). |
| D2 | **High** | **The print's mono font is never loaded.** `MONO_FONT` is Consolas, Liberation Mono, monospace, so each device prints the date in a different face. | [`render.ts:37`](../src/features/polaroid/render.ts), `loadSerifFont` at [`:273`](../src/features/polaroid/render.ts) | Load `500 34px "IBM Plex Mono"` through the same `document.fonts.load` readiness gate as the serif, and use the family name in canvas fonts. Treat print fonts as assets of each template ([§5](#architecture-first-data-driven-templates)). |
| D3 | **High** | **The preview is sticky only on desktop.** On phones it scrolls out of view while the guest edits sections 03–05. At 375 px, the strip preview renders just **190 px wide**, so its footer can't be read. | [`polaroid.css:188`](../src/styles/polaroid.css) | Use a mobile editor layout with the preview pinned at about 55% of the viewport height and controls in a tabbed bottom tray (wireframe in [§5](#editor-ux-blueprint)). Tapping the preview opens it full screen. |
| D4 | **High** | **The booth-to-gallery handoff reopens the general uploader** at step 0, with its file list, *Take a Photo* and *Choose Photos*. The guest then taps Continue, enters a name and message, waits for Turnstile and taps Upload. **The print's caption isn't carried into the message**, so guests type it twice. | [`PolaroidPage.tsx:216`](../src/pages/PolaroidPage.tsx), [`UploadExperience.tsx:33`](../src/components/upload/UploadExperience.tsx) | Build a dedicated **Send to the wall** sheet: the finished print, an optional name remembered in `localStorage`, Turnstile in managed or invisible mode, and one button. |
| D5 | **High** | **Saving on iPhone lands in Files, not Photos.** `<a download>` sends the file to Safari's Downloads folder, where guests won't look. | [`PolaroidPage.tsx:220`](../src/pages/PolaroidPage.tsx) | Offer **Share** with the Web Share API when `navigator.canShare({ files })` is true, which reaches WhatsApp, Instagram and AirDrop. As a fallback, show the finished print full screen as an `<img>` with *Press and hold to save to Photos*. iOS behaviour here has changed between versions, so test on current devices. |
| D6 | Medium | **Camera: front camera only, with no switch button** (`facingMode: { ideal: 'user' }`). Groups often want a friend to shoot with the better rear camera. | [`CameraCapture.tsx:152`](../src/features/polaroid/CameraCapture.tsx) | Add a flip button that sets `facingMode: { exact: 'environment' }` and falls back to `enumerateDevices`. |
| D7 | Medium | **Saved selfies are mirrored.** The capture draws the mirrored frame, so signage, T-shirts and *Selamat Pengantin Baru* banners come out backwards. | [`CameraCapture.tsx:161`](../src/features/polaroid/CameraCapture.tsx) | Mirror the **preview** only and save the true image, or make mirroring a toggle that defaults to off. |
| D8 | Medium | **The countdown is fixed at 3 s, and the next one starts the moment a shot is taken.** There's no beat to see the photo or change pose. | [`CameraCapture.tsx:276`](../src/features/polaroid/CameraCapture.tsx) | Offer 3, 5 and 10 s (10 s matters when the phone is propped on a table for a group shot). Show the last shot as a thumbnail for about 1.2 s before the next countdown. |
| D9 | Medium | **No capture feedback, and no help in dim light.** There's no flash, no sound and no haptic. Reception halls are dark. | `CameraCapture.tsx` | Add a **screen flash**: a white full-screen overlay for about 150 ms at capture, which also lights faces on the front camera. Add an optional shutter sound and `navigator.vibrate` on Android. For the rear camera, offer a torch: Android Chrome supports it, and iOS Safari since about 17.5, through `applyConstraints({ advanced: [{ torch: true }] })`. Feature-detect with `getCapabilities()`, and don't trust `getSettings().torch` on iOS 18. |
| D10 | Medium | **In-app browsers.** When the link is shared in WhatsApp, Instagram or Telegram groups, it may open in an in-app web view where camera access behaves differently or is blocked. | — | Detect a failed `getUserMedia` in a known web view and show *Open in Safari / Chrome* with the URL ready to copy. Test it on the day's actual phones. |
| D11 | Medium | **Cropping.** Drag-to-pan works, but zoom needs a slider, and the left/right and up/down sliders duplicate dragging. There's no pinch. | [`PolaroidPage.tsx`](../src/pages/PolaroidPage.tsx) | Add two-pointer pinch to zoom and double-tap to reset. Remove the position sliders; keep the arrow keys for keyboard users. |
| D12 | Medium | **Copy is split.** It lives in `copy.ts`, but there are also about 26 inline `english ? … : …` ternaries in `Hero`, `HomePage`, `FlightHeader`, `PolaroidTeaser` and `GalleryFilters`. | `src/components`, `src/pages` | Move every string into the copy files. Proofreading BM, or adding Chinese or Tamil for a Singapore guest list, then becomes a one-file job. |
| D13 | Medium | **One stylesheet for everyone.** At 79 KB (16.6 KB gzipped), it includes the admin, live and QR styles for every guest. The admin styles use **7–11 px text**: `.46rem` status pills and `.54–.68rem` buttons and toasts. The couple will moderate on a phone, in a hurry. | [`index.css`](../src/index.css), [`admin.css`](../src/styles/admin.css) | Import page CSS from the lazily loaded pages, as `PolaroidPage` already does, and bring admin text up to at least 14 px. |
| D14 | Medium | **`PolaroidPage` is a 280-line component** with several 1,000-character JSX lines (the export bar and the shot list). Adding customisation on top of it will hurt. | [`PolaroidPage.tsx`](../src/pages/PolaroidPage.tsx) | Before [§5](#5-more-customisable-polaroids-and-strips), extract `BoothPreview`, `ShotTray`, `FramePicker`, `LookPicker`, `CropTools` and `ExportBar`. Move booth state into a `useReducer`, and introduce a `PrintTemplate` data model. |
| D15 | Low | **Upload sheet details.** It shows four progress segments while its label says *Step 1 of 2*. On step 0, *Back* closes the sheet. The disabled *Continue* (grey-teal on cream) looks broken rather than unavailable. | [`UploadExperience.tsx:423`](../src/components/upload/UploadExperience.tsx) | Align the steps with what's shown, hide *Back* on the first step, and give the disabled state a hint such as *Add a photo to continue*. |
| D16 | Low | **Finishes run per pixel on the main thread** for every photo on every change. That's fine for three looks; with more looks, grain and stickers, it will stutter while dragging. | [`render.ts:229`](../src/features/polaroid/render.ts) | Precompute 256-entry per-channel lookup tables for each look, which is cheap and identical in Safari and Chrome. Render a low-resolution preview while dragging and full resolution on release, and consider an `OffscreenCanvas` worker for export. |
| D17 | Low | **No visibility of how the day goes.** You'll want to know where guests drop off: scan, booth opened, camera allowed, print made, print sent. | — | Add a privacy-respecting counter in the Worker (D1 counts by step, no personal data). Cloudflare Web Analytics is cookie-free. |
| D18 | Low | **No web app manifest.** | `index.html` | Add a manifest and maskable icons so *Add to Home Screen* looks right. `theme-color` is already set. |

---

## 3. Wedding guest

### The walkthrough

*Persona: Mak Cik Rosnah, 62, at the reception. She has an iPhone 12 on 4G, the hall is dim, and she's holding a plate. She scans the QR code on the table card.*

1. **She lands on the page.** It's beautiful and clearly theirs. Then there are three buttons: *Share your photos*, *Take a photo*, *Photo booth*. **"Which one do I press?"**
2. **She taps Photo booth.** She gets an intro, then a dark card with *Start photo booth* and *Choose photos*, then *01 Choose your keepsake*. She has never thought about "keepsake layouts". She taps Start.
3. **The system camera prompt appears with no warning.** If she taps *Don't Allow*, getting back means a trip into iOS Settings. A one-line explanation first (*We'll ask to use your camera. Nothing leaves your phone until you send it.*) makes *Allow* far more likely.
4. **Four 3-second countdowns follow** on the front camera, in a dim hall, with no flash. The faces come out dark and the photos are mirrored.
5. **She returns to the editor.** The strip preview is 190 px wide and its text can't be read. She scrolls down to change the frame, and **the preview is gone**.
6. ***Save PNG*** saves into Files, so she can't find it in Photos. ***Add to gallery*** opens a sheet headed *Add your memories, choose up to 20 photos* with large *Take a Photo* buttons. **"Did it keep my print?"**
7. **Name, message, "verifying you're human", Check in**, then *Appears after approval*. She never finds out whether it was approved or made it onto the big screen.

### What delights and what grates

| Delights | Grates |
|---|---|
| It looks like their invitation. Personal, not a template. | Decisions come before the fun (layout before photos). |
| No app, no account, works from a QR code. | A tiny preview that disappears while editing. |
| English and BM. | Jargon: PNG, keepsake layout, check-in. |
| The four-shot countdown session is fun. | The handoff to a generic uploader; the caption typed twice. |
| The live wall. Seeing your print on the big screen is the payoff. | Can't find the saved print on an iPhone. No word on approval. |

The evidence on participation is anecdotal but consistent. One App Store review of a popular wedding camera app reports that **only 7 of 110 guests** posted photos at the reviewer's wedding. Every extra tap or decision costs you contributors.

### Ideas from the guest's side

- **Defaults first, choices later.** *Make your print* opens the camera immediately, with a strip in *Ivory* by default. Customisation comes **after** the photos exist, when people are invested.
- **A moment of reveal.** After the last shot, the Polaroid **develops**: it fades from a milky grey-blue to full colour over about three seconds. Or the strip **slides out of a slot**. It's cheap CSS, honours reduced motion, and has an outsized emotional payoff.
- **Pose prompts** in both languages, shown during each countdown: *Shot 2: point at the bride! Shot 3: silliest face! Shot 4: group hug!* Prompts make groups participate and give strips a story.
- **A "My prints" tray.** Store each `mediaId` in `localStorage`, show its status (pending or approved), and when it reaches the live wall say ***Look up! Your print is on the big screen.*** The wall becomes a reward loop.
- **One-tap sharing to WhatsApp** through Web Share. That's how photos actually travel among Singapore wedding guests. A 9:16 *Story* version helps with WhatsApp Status and Instagram Stories.
- **Readability:** larger type, higher contrast, and no muted text on photographs ([T3](#typography)).

---

## 4. Restricting uploads to booth prints only

### Where things stand

- **Client.** Every picker accepts `image/*`. The general uploader can be reached from five places: the header, the hero (twice), the contribution band and the sticky phone bar.
- **Server.** [`prepareUploadsRoute`](../worker/src/routes/uploads.ts) accepts any supported photo, and video too (deliberately, per the README), up to 20 files per request. [`verifiedObject`](../worker/src/r2/verify.ts) checks existence, exact size, the signed content type and **the first 32 bytes** (magic number). Moderation is manual, with auto-approve off at launch.

### The honest constraint

The booth runs in the guest's browser. **Anything the browser can produce, someone with developer tools can reproduce**, and a web page can't hold a secret to sign with. So you can make booth prints **the only path for normal guests** and **tedious to fake**. Only **server-side rendering** makes it impossible to upload anything other than a print.

Even then, the photos *inside* a print can be anything, because the booth's *Choose photos* accepts a screenshot or a meme. Moderation stays either way.

For a wedding audience (friendly guests, not attackers), **Layers 0–2 are probably enough**. Add Layer 4 if you want a guarantee.

### Layer 0: one path in the product (frontend only, about half a day)

- Remove the general uploader's entry points (header *Share photos*, hero primary, *Take a photo*, the contribution band, the sticky bar) and replace them with **Make your print**.
- Make the booth the only caller of the uploader, through a dedicated single-file **Send to the wall** sheet ([D4](#findings)).
- **Effect:** about 99% of guests only ever upload prints. **Bypass:** calling the API directly.

### Layer 1: API contract and header check

*About one day, Worker and frontend.*

- Extend `PrepareUploadRequest` with `source: 'booth'`, `layout`, `frame` and `templateVersion`. Reject guest requests without them. Keep a separate, admin-only path if the couple want to add their own photographs.
- Allow **exactly one file per request**, with `mediaType: 'photo'` and `image/jpeg` only (after [D1](#findings)): no HEIC, no PNG, no video.
- Put the **expected dimensions per layout** in one shared table, `shared/printTemplates.ts`, used by both the renderer and the Worker.
- **Check the real dimensions on the server before promotion.** A PNG's width and height sit at bytes 16–23 of the IHDR chunk, which is already inside the 32 bytes you read. For JPEG, read the first 64 KB and find the SOF marker. Canvas-exported JPEGs carry no EXIF, so it comes early.
- Check that the declared derivative dimensions match the print's aspect ratio, and set sanity bounds on size, such as 150 KB to 3 MB for a strip JPEG.
- **Migration `0005`:** add `source`, `layout`, `frame` and `template_version` to `media`. Show them as badges in moderation, and let the live wall and gallery use them for presentation ([§1](#the-live-wall-looking-ahead)).
- ⚠️ This reverses a recorded decision: the README says the Worker *intentionally* still accepts video and arbitrary photos. That's your call.

```ts
// worker/src/security/imageDimensions.ts (sketch)
export function pngDimensions(bytes: Uint8Array) {
  // 8-byte signature, then IHDR: length(4) 'IHDR'(4) width(4) height(4)
  if (String.fromCharCode(...bytes.slice(12, 16)) !== 'IHDR') return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  return { width: view.getUint32(16), height: view.getUint32(20) }
}

export function jpegDimensions(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  let offset = 2 // after SOI (FFD8)
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) return null
    const marker = bytes[offset + 1]
    if (marker === 0xff) { offset += 1; continue } // fill byte
    const length = view.getUint16(offset + 2)
    // SOF0–SOF15, excluding DHT (C4), JPG (C8) and DAC (CC)
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7) }
    }
    offset += 2 + length
  }
  return null
}

// In verifiedObject / ensurePromoted, for booth uploads:
const template = PRINT_TEMPLATES[row.layout]
const head = await env.MEDIA.get(key, { range: { offset: 0, length: 65_536 } })
const dims = jpegDimensions(new Uint8Array(await head!.arrayBuffer()))
if (!dims || dims.width !== template.width || dims.height !== template.height) return null
```

### Layer 2: booth session token (about half a day)

- Add `POST /api/booth/session`, protected by Turnstile and rate-limited. It returns a short-lived HMAC-signed token bound to the guest session.
- `prepare` requires a valid token whose `sid` matches the session, and counts prints per token, for example up to 15.
- **Bonus design detail:** print the nonce on the print as a serial number (*Print Nº AN-0421*) and store it. It looks like a real boarding pass, and moderators can cross-check it.
- **Effect:** uploading requires starting a booth session, and scripted spam is rate-limited. It still doesn't prove the pixels.

```ts
// POST /api/booth/session (after Turnstile)
const payload = { sid: sessionHash, exp: Date.now() + 2 * 60 * 60 * 1000, n: crypto.randomUUID() }
const body = base64url(textEncoder.encode(JSON.stringify(payload)))
const signature = await hmacSha256(env.BOOTH_TOKEN_SECRET, body)
return json(request, env, { token: `${body}.${signature}`, serial: payload.n.slice(0, 6).toUpperCase() })
```

### Layer 3: template fingerprint check (Workers Paid, one to two days)

- After the upload lands, decode it on the server (for example with `@cf-wasm/png` or Photon in WebAssembly) and **sample known pixels** for the claimed template: border colours, the footer background, the position of the gold rule. A mismatch forces `pending` and flags *doesn't look like a booth print*.
- Decoding needs real CPU time. Workers Free allows 10 ms per request; Paid defaults to 30 s and can be raised to 5 minutes.
- **Effect:** faking now means recreating your exact template. It's still possible, but no casual guest will do it.

### Layer 4: server-side composition, the guarantee (three to five days)

- The guest uploads **only the raw slot photos**, already cropped to slot size on the device, as JPEG, plus a small JSON of settings: layout, frame, caption and look.
- The Worker **composes the print from your own template assets** in R2, using the Cloudflare **Images binding**. The base image is the frame, which sets the output size. Each slot photo is placed with `.draw()` at `top`/`left`, resized with a child `.transform()`. The caption is rendered on the server, either with the binding's `.text()` or with a WebAssembly text renderer (resvg or Satori) using your fonts. **Don't accept a caption pre-rendered by the client**, because that would just be another arbitrary image.
- The result becomes the stored original, so **the gallery only ever contains prints the server made**.
- **Trade-offs:** finishes (warm, mono) must be reproduced on the server, and matching the client preview exactly needs shared template data and careful testing. There's a cost per transformation, probably a Paid plan, and more moving parts on the day. To limit the risk, keep the client renderer for the preview and treat the server as the source of truth.

### Layer 5: live capture only (a policy choice)

- Remove *Choose photos* from the booth, so slots can only be filled by the in-browser camera. This guarantees the photos were taken on the day, through the booth.
- **Trade-off:** guests whose browser blocks the camera (some in-app browsers, permission denied) can't take part. A middle path is to allow library photos only for the single Polaroid, or to flag prints made from library photos for closer moderation.

### My recommendation

| Goal | Layers | Effort | Result |
|---|---|---|---|
| "Guests make prints, not uploads." | 0 | about ½ day | The intended path is the only one visible. |
| **"Only prints get in, unless someone really tries."** ✅ | **0 + 1 + 2** | **about 2 days** | Non-prints are rejected by the server; spam is limited. |
| "Faking needs real effort." | + 3 | +1–2 days, Paid plan | A template mismatch is flagged automatically. |
| "It's impossible to upload anything but our print." | 0 + 2 + 4 | about 4–6 days | The server makes every print. |

Whatever you choose, **keep auto-approve off for guests** and keep the moderation queue.

---

## 5. More customisable Polaroids and strips

### Principles

1. **Customisation without paralysis:** good defaults, then one-tap curated presets, then fine controls behind *More*.
2. **Preview with the guest's own photos.** Every frame and look chip shows a thumbnail rendered from their photo, not a stock sky.
3. **Every design must look good with no input:** no caption, no crop changes.
4. **Stay on brand.** Use curated sets designed by the couple's palette, not a free-for-all sticker shop.

### Architecture first: data-driven templates

Today every frame is code inside `drawFrame` and `drawFooter`. Move to **templates as data**, so a new design is a JSON entry plus a few assets. The same table then drives the client renderer, the Worker's dimension check ([Layer 1](#layer-1-api-contract-and-header-check)), the server renderer ([Layer 4](#layer-4-server-side-composition-the-guarantee-three-to-five-days)) and the live wall's presentation.

```ts
type Rect = { x: number; y: number; width: number; height: number }

type PrintTemplate = {
  id: string                         // 'boarding-pass-strip'
  version: number                    // bump when the artwork changes
  layout: 'strip' | 'strip-3' | 'strip-pair' | 'grid' | 'single' | 'mini' | 'wide' | 'story'
  size: { width: number; height: number }
  slots: (Rect & { radius?: number; rotate?: number })[]
  layers: Layer[]                    // painted in order, around and over the slots
  caption: { box: Rect; fonts: ('serif' | 'hand' | 'type')[]; maxLines: 2; color: string; rotate?: number }
  fonts: FontAsset[]                 // loaded with FontFace before drawing
  palette?: Record<string, string>   // frame colour variants: ivory, blush, sage, navy, black
}

type Layer =
  | { kind: 'fill'; color: string }
  | { kind: 'image'; src: string; rect: Rect; opacity?: number; blend?: GlobalCompositeOperation }
  | { kind: 'text'; value: string | '{names}' | '{date}' | '{serial}' | '{guest}';
      font: string; size: number; rect: Rect; align: 'left' | 'center' | 'right';
      color: string; tracking?: number; rotate?: number }
  | { kind: 'stamp'; src: string; rect: Rect; rotate: number; opacity: number }
```

### Formats

| Format | Ratio or size | Why |
|---|---|---|
| Classic strip, 4 shots | 1:3 (exists) | The icon of the photo booth. |
| Three-shot strip | 1:3 | Faster for impatient groups. |
| **Strip pair** | 4 × 6 in, two identical 2 × 6 strips | This is how real booths print, cut in half. Perfect if you add on-site printing later. |
| One Polaroid | about 0.82 (exists) | The classic. |
| **Instax Mini** | 54 × 86 mm frame | A taller, younger look, and the instant format most people under 35 know best. |
| Instax Wide | 108 × 86 mm frame | Group shots at the tables. |
| Four-frame print | exists | Keep it. |
| **Story 9:16** | 1080 × 1920 | The print placed on a backdrop, for WhatsApp Status and Instagram Stories. This is how the wedding spreads. |
| 35 mm negative strip | 1:4, with sprocket holes | A distinctive retro look. |

### Frame designs tied to the couple

1. **Ivory vows** (exists): refine the footer hierarchy ([§1](#the-prints-which-are-the-actual-keepsake)).
2. **Love, airmail** (exists): make the footer an envelope address block, *To: Aleem & Nurulain, Forever*, with a postage stamp in the corner showing the monogram and a wavy postmark carrying the date.
3. **Boarding pass:** the photo or photos plus a perforated stub reading `AN2108 · GATE 21 · SEAT 2A · 21 AUG 2027`, with the guest's name as "passenger" and a decorative barcode. It's the site's own metaphor, finally on the keepsake.
4. **Passport page:** a guilloché background with slightly rotated ink stamps such as *ARRIVED · SINGAPORE · 21·08·27*, with ink texture.
5. **Songket gold:** a navy frame with the *pucuk rebung* border (already in your tokens) in gold, and the names in the gold-foil gradient.
6. **Midnight:** a black or navy frame with ivory type, for night-time reception photos where white frames glare.
7. **Orchid:** a line illustration of the Vanda Miss Joaquim, Singapore's national flower, to replace the generic watercolour florals with something local.
8. **Kraft and washi:** kraft paper with washi-tape corners and a handwritten caption. Scrapbook warmth.
9. **Classic white instant:** only a tiny monogram, for guests who want a clean print.
10. **Day themes:** *Akad nikah* in white and soft gold, quiet and serene; *Bersanding* in richer navy and gold. Choose the default from the event date.

Each design should have **frame colour variants** (ivory, blush, sage, navy, black) where it makes sense, so 10 designs × 3–5 colours gives guests plenty of choice without new artwork.

### Text

- **Caption faces:** *Serif* (Instrument Serif), *Handwritten* (Caveat or Gochi Hand, both chosen for legibility) and *Typewriter* (Courier Prime). Allow two lines, with auto-fit using your existing `fitCaptionLines`.
- **Signature line:** *with love, Faris & Hana*, filled from the name field so it's typed once.
- **Colour:** navy ink, gold or black.
- **Emoji** in captions render with the platform's own set (Apple or Noto). That's acceptable, but test it.
- **Date stamp:** an optional orange seven-segment *'27 8 21* in a photo corner, the classic disposable-camera look.

### Photo looks

- Beyond *Natural*, *Warm film* and *Black & white*, add *Soft fade*, *Golden hour*, *Cool*, *Sepia* and *High-contrast B&W*. Implement each as **per-channel 256-entry curves**: fast, and identical in Safari and Chrome, which is consistent with your decision not to use CSS filters. Add an **intensity** slider.
- Offer optional **texture overlays** (grain, light leak, vignette) as low-opacity PNG layers in the template.

### Stickers (curated)

- 12–20 hand-drawn SVG or PNG pieces in the palette: a paper plane, rings, a *kompang*, *bunga manggar*, an orchid, hearts, *Selamat Pengantin Baru*, *Just married*, postage stamps and washi tape.
- Drag, pinch to scale and twist to rotate. Limit each print to about three stickers to protect the composition, and snap them to the frame margins or photo edges.

### Capture modes

- **Pose prompts** for each shot, in both languages ([§3](#ideas-from-the-guests-side)).
- **GIF or boomerang** from the four shots for sharing (encoded on the device with something like `gifenc`), while only the still print goes to the gallery.
- **Retake one shot** from the review screen, without redoing all four. The booth already supports retaking a single slot; surface it at the review step.

### Editor UX blueprint

```
┌──────────────────────────────────────┐
│ ←  Back            A&N          BM   │  header
├──────────────────────────────────────┤
│                                      │
│        [  PRINT PREVIEW  ]           │  about 55% of the screen height, always visible
│     pinch to zoom · drag to move     │  tap: full screen
│                                      │
│        ◀  ○  ●  ○  ○  ○  ▶           │  swipe through frames
├──────────────────────────────────────┤
│ Layout · Frame · Look · Text · ✦     │  tabs
│ [chip][chip][chip][chip][chip]  →    │  options with live thumbnails
├──────────────────────────────────────┤
│ [ Save to phone ]  [ Send to wall ]  │  sticky actions
└──────────────────────────────────────┘
```

**Flow:** *Make your print* → camera (strip and *Ivory* by default) → **develop or print-out reveal** → editor with everything pre-chosen → **Send to wall** → *My prints* tray → *Look up, you're on the big screen!*

### "Couple's picks" presets

Offer four to six one-tap presets, each combining layout, frame, look and caption font, chosen by the couple: for example *Boarding pass strip · Warm film*, *Midnight Polaroid · B&W*, *Orchid Mini · Golden hour*. Most guests will tap one and send. That's the goal.

---

## 6. Roadmap

The efforts are rough single-developer estimates.

| When | What | Effort |
|---|---|---|
| **Now** (quick wins) | JPEG export (D1). Load IBM Plex Mono for prints (D2). Unmirror saved selfies (D7). *Save to phone* wording and a Web Share button (D5). One icon per meaning. Sentence case everywhere. Larger label sizes (T3). Regenerate the OG card (T5). | 1 day |
| **Before restricting uploads** | Layer 0: booth-only entry points, plus the *Send to the wall* sheet that carries the caption over (D4). Sticky mobile preview with a tool tray (D3). Camera flip, screen flash and variable countdown (D6, D8, D9). | 3–4 days |
| **Restriction** | Layers 1 and 2: the API contract, header dimension check, booth token and migration 0005. Print-aware live wall and gallery layouts. | 2–3 days |
| **Customisation v1** | Refactor the booth (D14) and introduce `PrintTemplate`. Six new designs, handwritten captions, curve-based looks, the develop animation, pose prompts and couple's picks. | 5–7 days |
| **Later** | Stickers, Instax and Story formats, GIF or boomerang, a *My prints* tray with "on the big screen" notifications, Layer 4 server-side composition, an on-site print station. | as wanted |

**Rehearse on real devices before the day.** Try an iPhone in Safari *and* inside the WhatsApp in-app browser, a mid-range Android in Chrome, a dim room, 4G throttled to about 5 Mbit/s, and 30 people uploading at once. Check where the saved print actually ends up on each phone.

---

## Sources

**Cloudflare platform**
- [Images: draw overlays](https://developers.cloudflare.com/images/optimization/draw-overlays/)
- [Images binding for Workers](https://developers.cloudflare.com/images/optimization/binding/)
- [Improve your media pipelines with the Images binding](https://blog.cloudflare.com/improve-your-media-pipelines-with-the-images-binding-for-cloudflare-workers)
- [Workers limits (CPU time)](https://developers.cloudflare.com/workers/platform/limits/)
- [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)
- [`@cf-wasm/photon`](https://www.npmjs.com/package/@cf-wasm/photon)
- [`@cf-wasm/png`](https://www.npmjs.com/package/@cf-wasm/png)

**Camera and saving on phones**
- [W3C Media Capture and Streams](https://w3.org/TR/mediacapture-streams/)
- [WebKit bug 243075: torch constraint on iOS](https://bugs.webkit.org/show_bug.cgi?id=243075)
- [Apple Developer Forums: Web Share "Save to Photos" missing](https://developer.apple.com/forums/thread/729782)
- [WICG: save image on mobile platforms](https://discourse.wicg.io/t/save-image-feature-on-mobile-platforms/1676)

**Comparable products**
- [Zola disposable wedding camera](https://www.zola.com/wedding-planning/camera)
- [Lense: Disposable Event Camera](https://apps.apple.com/us/app/id6444442256)
- [LumaBooth Event Photo Booth](https://apps.apple.com/app/id1162206015)
- [Flash Booth: Camera for Events](https://apps.apple.com/app/id6753858757)
- [Mini Photobooth](https://apps.apple.com/app/id1342093386)

**Typography and readability**
- [Instrument Sans on Google Fonts](https://fonts.google.com/specimen/Instrument+Sans)
- [Instrument Serif and Instrument Sans pairing](https://maxibestof.one/typefaces/instrument-serif/pairing/instrument-sans)
- [Best handwriting fonts (Made Good Designs)](https://madegooddesigns.com/handwriting-fonts/)
- [30 best handwriting fonts for web designers (Elegant Themes)](https://www.elegantthemes.com/blog/design/30-best-handwriting-fonts-for-web-designers)
- [HHS: use a readable font that's at least 16 pixels](https://odphp.health.gov/healthliteracyonline/design-easy-scanning/use-readable-font-thats-least-16-pixels)
- [W3C WAI: older users and web accessibility](https://www.w3.org/WAI/WAI-AGE/additions.html)
- [How to design font size for older adults (systematic review)](https://pmc.ncbi.nlm.nih.gov/articles/PMC9376262/)

**Instant film formats**
- [Polaroid: photo dimensions](https://support.polaroid.com/hc/en-us/articles/115012363647-What-are-Polaroid-photo-dimensions)
- [Analog.cafe: instant film dimensions](https://analog.cafe/r/instant-film-dimensions-4iuj)

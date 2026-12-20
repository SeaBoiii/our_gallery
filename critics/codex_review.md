# Aleem & Nurulain’s wedding gallery

**Design, front-end and guest experience review · 20 December 2026**

Reviewed [`main` at `198670d`](https://github.com/SeaBoiii/our_gallery/commit/198670dfc69d0846d18a4f410be2d75b5211e865). Local HEAD matched GitHub’s default branch and remote `main`.

[Design and frames](#1-as-a-graphic-designer) · [Guest walkthrough](#2-as-a-wedding-guest) · [Front-end review](#3-as-a-front-end-developer) · [Upload rules](#4-how-to-enforce-polaroid-only-uploads) · [Rehearsal](#rehearsal-checklist)

## The decision I’d make first

**Let a guest turn one photo into a finished Polaroid as soon as they scan the QR.** Keep the couple’s monogram, paper plane and navy stationery. Put a real example of the finished print where the guest can see it. Give them two ways to start, a camera and their photo library. Both should lead to the same framed preview.

The most convincing part of this site is the moment a guest sees their picture with Aleem and Nurulain’s names on it. The least convincing part comes one tap later. I made a print, tapped **Add to gallery** and got a much larger **Take a Photo** button above a tiny preview of my work. The screen invited me to add 20 photos and promised to preserve my originals. I had to decide whether the site had even kept my edit.

**Working definition for this review.** The site calls one layout “One Polaroid”. I would allow that single 1200 × 1500 print into the gallery, keep strips and grids available to save privately, and let guests pick a favourite shot from a set to share. Camera roll photos stay useful as ingredients. If all three booth layouts should qualify, the same policy can list three templates. No application behaviour has been changed.

| Priority | Change | How to tell it worked |
|---|---|---|
| Before restricting uploads | Connect every contribution button to one single-photo editor. Fix entry position and the sticky bar. | A guest coming from the gallery can reach the shutter without scrolling up or choosing a layout. |
| Before restricting uploads | Replace the second picker with a final review and enforce the print rule on the server. | One approved print has the same frame, date and caption in the gallery, on the projector and in the download. |
| Before printing signs | Update the QR invitation, clear space, visibility notice and recovery messages in both languages. | A first-time guest can scan, make a print, explain who sees it and recover from a dropped connection. |
| After the flow works | Add a small collection of distinctive frames and preview each with the guest’s photo. | Guests can compare designs without losing the crop or scrolling back to the image. |

## 1. As a graphic designer

### Show the finished print on arrival

The desktop sky, postmark and folded plane make this feel like correspondence from the couple. On a phone, the plane still works at a glance. The hero then spends most of its space on a romantic headline, a second poetic passage, three actions and the itinerary. The next strip repeats the **same sky four times**. I understand the travel theme before I understand what I’ll take home.

Use the couple’s own approved example, ideally a candid with faces, or the bundled rings and flowers until one is available. Show it inside the actual default frame, with a short caption such as “Table 12, all together”. Keep the plane’s trail pointing toward the print. Cut the itinerary on small screens, move the day beside the names and replace the [strip promotion](../src/components/PolaroidTeaser.tsx) with a quiet **Try a four-photo strip** link. On desktop, put the print beside the invitation.

### Keep the typefaces and change their jobs

| Element | Direction |
|---|---|
| Invitation and names | Keep locally hosted Instrument Serif. Aim for 40–44 px on phones and 64–76 px on desktop. The desktop “Our journey” looks tightly joined. Try changing [the hero](../src/styles/landing.css) from 0.92 to 1.05 line height and from −0.03em to −0.01em tracking. Keep the italic for the invitation. |
| Decisions and instructions | Use the existing system sans at 16 px with 24 px line height, 16 px semibold for buttons and 14 px minimum for important help. Give the layout choices the same weight and clarity as the shutter. Keep sentence case consistent from “Take a photo” through confirmation. |
| Flight details | Reserve IBM Plex Mono for the date, flight number and photo count. Raise useful labels from 11 to 12–13 px. Retire “All aboard, make a memory” and the extra numbered legends where the action already explains itself. |
| Printed caption | Make the guest’s line the first thing the eye finds under the image. Then use one smaller line for the names and date. Remove the miniature “Singapore / Forever” line and redundant divider. At a 300 px preview width, the current 17 px artwork type is about **4.25 px** on screen. |

**Colour check.** Using [the actual tokens](../src/styles/tokens.css), navy `#033A4E` on paper `#FFFDF8` measures **12.02:1**. Dark gold `#7F5F2C` on ivory `#F8F3EA` measures **5.31:1**. Champagne `#D9B472` on ivory gives **1.77:1**. Keep champagne for trim or put it on navy. The caption field’s `#C9BBA3` border on paper gives **1.86:1**. Darken essential control edges and keep the check mark on selected frames. These calculations use flat colours. Check text over clouds and textures separately against [WCAG text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) and [control contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html).

### Make the frame choice worth making

I rendered the same rings photo and caption in all three current designs. **Love, airmail** reads instantly at phone size. **Ivory vows** and **Above the clouds** become hard to distinguish in the small swatches. All three use essentially the same footer. Keep Ivory as the quick default, keep Airmail, and move the clouds’ flowers into a more visible corner of the paper. Give each new print its own composition.

| New frame | Art direction | Guest choice |
|---|---|---|
| **Postmarked in Singapore** | A blue cancellation mark crosses the right paper edge. Left-align the caption like a postcard. Stamp AN2108 or AN2208 from the permitted wedding day. | Plane or heart stamp |
| **Songket** | Extend the site’s existing woven motif into a narrow gold band below the picture. Set the names in an open field beneath it. | Ivory or midnight paper |
| **Table portrait** | Plain white stock with a large line written by the guest and a small table number at the edge. Leave the image completely clear. | Optional table number and caption |
| **After dark** | Deep navy border, warm white lettering and a small constellation tracing the plane’s route. Pair it with a black-and-white preview. | Natural colour or monochrome |
| **Pressed flowers** | Echo the pale blue and white flowers in the sample photography. Keep the botanical illustration in two corners, with a clear central caption area. | Blue or cream petals |

Ship two new frames first, **Songket** and **Postmarked in Singapore**. Both borrow details already in this wedding. Put real miniatures of the guest’s crop in a horizontal chooser, with a visible name, check mark and “All frames” option. Keep **Frame**, **Adjust** and **Caption** within reach of the same preview. Offer undo, reset crop and an optional date stamp style. Preserve the chosen day and initials across styles. Keep stickers inside the paper margin and out of faces.

## 2. As a wedding guest

### What happened on a phone-sized screen

| Where I started | What I saw | What I’d change |
|---|---|---|
| Home after scanning | “Share your photos” and “Take a photo” both lead to ordinary uploads. Only “Photo booth” leads to a keepsake. | Put “Take a photo” first, “Choose a photo” second and “View gallery” underneath. Both photo actions start a single print. |
| Fresh booth, 390 × 844 CSS px | All three layout tiles began at y=739. The sticky bar began at y=740. The preview began at y=949 and the frame choices at y=2060. | Default to one print. Show the bottom actions only after a photo exists. Collapse optional controls under the preview. |
| Fresh booth, 320 × 568 CSS px | The first camera button started at y=492, underneath the disabled export area. The library button started at y=560. | Fit the two source buttons before any description of the four-shot mode. Let the example shrink on short screens. |
| Gallery, then the bottom camera icon | After “Back to gallery”, I tapped the camera. The new page retained an 830 px scroll offset and opened on four empty slots. “Start photo booth” was 363 px above the viewport. | On a new booth visit, scroll to the start and focus the source heading. Restore my gallery position on Back. Give the shortcut a visible label. |
| One Polaroid selected | The camera action changed, but the heading and introduction still promised four photographs. Changing a frame or typing the caption scrolled the print out of sight. | Make copy follow the selected layout. Show the result of every change beside or above the control. |
| Finished print | “Add to gallery” reopened selection. “Continue” asked for another caption. “Add More Memories” returns to the generic picker. | Keep one print, one caption and one optional name. “Make another” should return to the camera or library. |

### A shorter route from table to gallery

Proposed phone screens, with the print centred and the controls aligned to the same edges.

```text
After scanning             After choosing              Before sending
Aleem & Nurulain     BM    Back               BM       Back to edit
21 August 2027             ┌─────────────────────┐     [Finished print]
                           │                     │
Make a Polaroid            │      Your photo     │     Name (optional)
[Example print]            │                     │     [               ]
                           ├─────────────────────┤
[ Take a photo    ]        │ Table 12, together  │     Who can see it
[ Choose a photo  ]        └─────────────────────┘     [Short notice]
                           Frame  Adjust  Caption
View gallery               [Review for gallery]        [Send Polaroid]
Try a four-photo strip     Save to phone               Keep editing
```

**Tell me what happens before I send.** “Anyone with the link can see approved prints. Yours may appear on the wedding screen. Downloads open on 23 August 2027.” Read the actual release date from the server. A local save should be labelled “Save to phone” and should never start a gallery transfer. After sending, show a receipt with my print and “Received · Awaiting approval”, or “In the gallery” when actually approved and visible.

| Moment | English | Bahasa Melayu |
|---|---|---|
| QR invitation | Scan to make a Polaroid | Imbas untuk menghasilkan Polaroid |
| Photo source | Take a photo · Choose a photo | Ambil foto · Pilih foto |
| Local save | Save to phone | Simpan ke telefon |
| Visibility | Anyone with the link can see approved prints. Yours may appear on the wedding screen. | Sesiapa yang mempunyai pautan ini boleh melihat Polaroid yang diluluskan. Polaroid anda mungkin dipaparkan pada skrin di majlis ini. |
| Final action | Send Polaroid | Hantar Polaroid |
| Pending | Received. We’ll show it once approved. | Foto diterima. Kami akan memaparkannya selepas diluluskan. |
| Interrupted | Your print is still here. Try again. | Polaroid anda masih di sini. Cuba lagi. |

If camera access fails, offer **Choose a photo** in the error panel alongside retry. Let me switch between the back camera for the couple and the front camera for our table. Keep the three-second timer for group poses and offer an instant shutter for a fleeting moment. When switching a four-shot session to one print, let me tap my favourite. Today the editor returns to slot one.

## 3. As a front-end developer

Keep the shared preview/export renderer, date checks around asynchronous export, keyboard crop controls, reduced-motion styles, modal focus handling, progress and individual retries. These solve real wedding-day problems. The highest-value engineering work is at the handoffs.

| Area | Finding and proposed change |
|---|---|
| Entry and navigation | [HomePage](../src/pages/HomePage.tsx), [Hero](../src/components/Hero.tsx) and [FlightHeader](../src/components/FlightHeader.tsx) split the paths. Replace raw-upload handlers across the header, hero, empty gallery, footer and floating bar with one editor entry point. Keep `/polaroid` working. Handle new navigation separately from Back and `#gallery` restoration. Remove the unused `onChooseMedia` prop and hidden multi-picker when retiring the old flow. |
| Editor | [PolaroidPage](../src/pages/PolaroidPage.tsx) defaults to a strip and mixes capture, crop, export and submission. Split those concerns around a single draft. In [polaroid.css](../src/styles/polaroid.css), reserve space for the actual action bar, safe area and keyboard. Avoid a second fixed surface on short screens. Show selection errors next to the source button. |
| Camera and saving | [CameraCapture](../src/features/polaroid/CameraCapture.tsx) prefers the front camera and mirrors the captured image too. Offer a flip and an unmirrored save for signs and lettering. Stop the previous track when switching, as [MDN describes](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia). Offer the phone’s share sheet for an already prepared file when [file sharing is supported](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), with a fresh tap and a download fallback. |
| Rendering | [render.ts](../src/features/polaroid/render.ts) redraws full output canvases and processes pixels for warm and mono. A four-photo replacement can briefly retain eight sources. At the 2400 px square cap that is about **176 MiB** of RGBA pixels alone in the worst case. Profile on a modest phone. Use a preview sized to the display, cache unchanged layers, and reserve full resolution for export. |
| Assets | The Clouds swatch in [polaroid.css](../src/styles/polaroid.css) references the 1.63 MB full print PNG. Use a small thumbnail for each swatch, load full artwork on selection and cache it. If the asset fails, show a retry or offer Ivory explicitly. A guest who picked flowers should see when they disappeared. |
| Language and storage | The Malay view still shows “AN / THE WEDDING PHOTO BOOTH”. Printed dates use “AUGUST” and the print uses a fallback mono stack. Localise the preview, date and footer together and load IBM Plex Mono for export. Guard [locale storage](../src/context/LocaleContext.tsx) reads and writes so a [blocked storage policy](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage) can fall back to memory. |
| Recovery and receipt | Even **Save PNG** currently refreshes the day policy twice. A network loss can block a private save. Keep the existing date protection and offer a clearly labelled undated local copy when offline. Retain edits during retry and warn before discarding an unsaved draft. [UploadExperience](../src/components/upload/UploadExperience.tsx) discards the completion status. Use the returned `pending` or `approved` value for the receipt. |

### Carry the print through the venue

**Gallery and projector.** [MemoryCard](../src/components/gallery/MemoryCard.tsx) clamps portrait ratios to at least 0.62. The [grid](../src/styles/gallery.css) uses that ratio with `cover`, so a 1:3 strip can lose the first and last shots. A 4:5 single fits. For identified prints, contain the full artwork, keep the caption accessible as text and remove the extra white mount and second A&N footer on [the live wall](../src/pages/LivePage.tsx). Keep the taped-paper treatment for legacy unframed photos. Make the guest’s caption legible in the adjacent note from the back of the hall.

**Printed QR.** The [printable card](../src/components/QRCodeCard.tsx) uses one module of built-in margin. The live wall already uses four. With the measured 35-unit SVG, [90 mm print width and 14 px padding](../src/styles/qr.css), the clear band to the frame works out to roughly **2.4 modules** at print size. Set `marginSize={4}` on the card, retain the readable URL and test the actual paper under venue lighting. [DENSO WAVE specifies four clear modules on every side](https://www.qrcode.com/en/howto/code.html). A card printed while one date is visible will keep that date. For a sign reused both days, print a date-neutral version.

**Accessibility.** The 48–58 px primary controls are a strength. Keep a 44 px design target for new frame choices and retake controls. WCAG 2.2 AA’s [minimum is 24 CSS px with exceptions](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Check [reflow at 320 CSS px](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html), keyboard access and [focused controls behind sticky bars](https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html). The first-screen overlap above is a usability finding, separate from a formal accessibility audit.

## 4. How to enforce Polaroid-only uploads

**Recommended rule.** Only the finished print leaves the normal guest editor. The server validates that print, rebuilds its frame and stores only the resulting print and its own smaller copies. A public website can control what it accepts, retains and publishes. It cannot guarantee that all bytes anyone attempts to send came from this camera or that a picture inside a valid frame was taken at the wedding. Retain human approval.

### Where the current path allows other files

1. [The booth](../src/pages/PolaroidPage.tsx) exports a PNG and passes it into the ordinary uploader. `lockedEventSlug` locks the day. The selection screen still lets a guest remove the PNG, add unrelated files or start over from the success screen.
2. [Browser validation](../src/utils/files.ts) rejects video. [Worker validation](../worker/src/security/validation.ts) still accepts ordinary camera files and MP4, MOV and WebM. [Prepare](../worker/src/routes/uploads.ts) allows 1–20 files and signs separate private staging writes for the original and optional display and thumbnail files.
3. [Verification](../worker/src/r2/verify.ts) checks stored length, content type and a 32-byte sample. [Finalisation](../worker/src/uploads/finalize.ts) promotes the supplied objects. [Scheduled cleanup](../worker/src/scheduled/cleanup.ts) also calls finalisation. A check on the upload button or the completion route alone leaves other paths open.

| Option | What it achieves | Trade-off |
|---|---|---|
| Hide raw pickers and accept PNGs of the expected dimensions | Prevents many honest mistakes | A same-size PNG can contain anything. A filename, client flag or fingerprint cannot establish a frame. |
| Send a cropped photo and let the server add a frame | Guarantees a framed gallery when all outputs come from the compositor | An unframed crop reaches the server. Use only if the policy concerns publication alone. |
| **Send a finished print, validate and rebuild it** | Guests send the framed PNG. The server rejects invalid templates and owns every stored output. | Adds processing and requires a versioned template shared between preview and server. Best fit for the stated goal. |

### A practical design for this React, Worker, D1 and R2 project

1. **Define a shared print specification.** Extend [the contracts](../shared/contracts.ts) with a server-controlled upload mode and allowlist. Start with `single-v1`, **1200 × 1500**, one **1056 × 1056** photo at **(72, 72)**, a known frame ID and version, the authorised event, locale and at most 60 caption characters. Match the existing [geometry](../src/features/polaroid/render.ts). Keep the 900 × 2700 strip and 1600 × 1900 grid save-only unless explicitly enabled. Reject unknown values on the server. The renderer’s current fallback to a strip is unsuitable for validation.
2. **Submit one immutable result.** Replace the booth’s generic picker with a confirmation that receives one finished PNG and its settings. Bind the event, template version, caption, session and request ID at preparation. Keep origin checks, rate and storage limits, the date recheck and [server-validated Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/). A fresh authorisation needs a fresh token. Repeated attempts for the same accepted request should return its receipt.
3. **Validate before writing guest bytes to R2.** For strict storage, route one bounded PNG body through a Worker-controlled endpoint to a private image processor. Issue no direct guest R2 URLs in this mode. Enforce a measured byte limit while reading, restrict decoding to a static PNG, reject animation, malformed files, unexpected dimensions and excess pixels. Require a full decode. The [OWASP upload guide](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html) covers layered checks and safe image rewriting.
4. **Make the border verifiable.** Pre-render each approved frame into a versioned, lossless sRGB asset with a fixed photo opening. Use it in both renderers. Compare decoded pixels in the fixed border against that version, excluding the photo, variable lettering and antialiased edges. Test colour conversion on Safari and Chrome before setting tolerances. Reject mismatches. Comparing whole PNG files would reject valid prints encoded differently by different browsers.
5. **Control every published pixel outside the photo.** Extract only the defined photo rectangle. Place it on a fresh server-owned frame, typeset the validated caption as plain text and derive the date from the authorised event. Discard incoming metadata and any other pixels. Save the rebuilt full-size print and generate its display and thumbnail WebPs from that same output. Never accept guest-supplied derivatives. Show the final version in moderation, including the printed words. Keep automatic approval off at launch.
6. **Make retries safe.** Record the version, render outcome, measured sizes, dimensions and canonical object keys in D1. Expose a print for approval only after all outputs exist. Keep private R2 keys and existing approval, day and download checks in [gallery](../worker/src/routes/gallery.ts) and [media](../worker/src/routes/media.ts). For these rows, “Download original” becomes “Download full-size print”. Keep temporary failures retryable without duplicating the entry. Purge orphaned outputs. Never fall back to storing the guest file after a renderer failure.

**Implementation choice.** For strict pixel inspection, prototype a small private Node service using Sharp’s [input limits](https://sharp.pixelplumbing.com/api-constructor/), [decoded pixel output](https://sharp.pixelplumbing.com/api-output/), [extraction](https://sharp.pixelplumbing.com/api-resize/) and [compositing](https://sharp.pixelplumbing.com/api-composite/). It can run separately or in [Cloudflare Containers on Workers Paid](https://developers.cloudflare.com/containers/). Keep it accessible only through the Worker. Bound processing time and concurrency and disable request-body logging. Do not assume native Sharp runs in the Worker itself.

For the simpler publication-only option, the [Cloudflare Images binding](https://developers.cloudflare.com/images/optimization/binding/) can inspect dimensions, draw a trusted overlay and text, then generate output from private bytes. Its documented metadata and drawing methods alone do not verify the existing border pixels. Check [transformation quotas](https://developers.cloudflare.com/images/pricing/) against the expected guest count, number of renders and derivatives. Test with a separate development resource before relying on it at the venue.

### Adding designs without rewriting the booth

Frame names and IDs are currently repeated across [types](../src/features/polaroid/types.ts), [translations](../src/features/polaroid/copy.ts), the page, CSS and renderer. Use one versioned catalogue with a preview image, approved artwork, translations, photo opening, caption bounds, compatible layouts and allowed accents for each design. Store the selected version with the print. Generate the swatch, export and server reference from that catalogue. A future change to Songket should leave a previously approved print untouched.

### Switch over without losing existing photos

- Deploy the additive schema and new endpoint first. A separate print request table lets the strict path avoid the legacy requirement for a staging key. Write compatible media records only from the trusted renderer, with a migrated nullable staging key or a reserved unused internal key. Label old rows as legacy. Keep existing approved media and the original download schedule.
- Release the editor, align the QR card and live wall wording and rehearse. Stop new generic authorisations. Let the existing 30-minute authorisation window drain before enforcing the new rule, or explicitly expire outstanding requests. Clean up late staging writes. [R2 presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/) can remain usable until expiry. The current conditional write protects an existing key but cannot cancel an issued URL.
- At cutover, reject generic prepare **including reissued requests**, refresh and completion for unconverted uploads. Apply the rule to scheduled reconciliation and admin approval too. Give stale tabs a clear “Reopen the photo booth” response. If rendering breaks after cutover, keep local saves available and pause gallery submissions.

## Rehearsal checklist

| Test | Pass condition |
|---|---|
| Five first-time guests, including someone who prefers Malay | At least four can make and submit one print unaided in 45 seconds on venue Wi-Fi. All can tell a local save from a gallery submission. This is a proposed target. |
| iPhone Safari, Android Chrome and a QR scanner’s in-app browser | Camera allowed, denied and unavailable paths all lead to a usable result. HEIC, portrait orientation, a group at the image edges, large text and an open keyboard preserve the controls and crop. |
| Every frame with a short, long and blank caption | The preview, receipt, approved gallery, projector and download match. Check Malay dates, accented names, emoji and the longest permitted text. No missing flowers, clipped lettering or extra frame. |
| Slow connection, interrupted transfer, double tap and retry | Preserve the draft, explain what remains, and produce exactly one receipt. An unavailable renderer leaves no public media. |
| Admission and recovery tests in development | Reject plain JPEG, video, a same-size unframed PNG, wrong frame or day, extra files, supplied variants and obsolete generic requests. No manual approval or scheduled task can promote a failed print. Previously approved photos still open. |
| Event changes at midnight Singapore time | Rehearse 21 → 22 August and the 23 August both-days transition plus an admin override. No silent relabelling. Only approved prints for visible days appear. Test QR signs at actual distance and projector brightness. |

### Evidence and limits

I reviewed the local React app in mock mode on desktop and at phone widths, including 320 and 390 usable CSS pixels. I switched languages, used a bundled sample, compared all three single-print frames, followed a captioned print through simulated submission and receipt, and inspected the gallery, QR page and live wall. The project’s **45 test files and 411 tests passed** with `node node_modules/vitest/vitest.mjs run --configLoader runner --no-cache --maxWorkers=3`.

This is a walkthrough and source review. The phone sizes were simulated in a desktop browser. I did not use a physical camera, upload to production, test the venue network or projector, or interview guests. The stricter server path and new frames are proposals for a later implementation.

# Image assets

## Current wedding journal assets — September 2026

- **Social preview (current):** `public/og.jpg`, 1200 × 630 JPEG (about 120 KB), drawn in code from the site's fonts and artwork by `src/dev/drawOgCard.ts`. To change it, run `npm run dev`, open `/dev/og` and press *Save to public/og.jpg*, then bump the `?v=` query in `index.html` so link previews refresh. It stays date-free.
- **Social preview (retired):** `og.png`, 1536 × 1024 PNG, generated with the built-in OpenAI imagegen tool. The tool does not expose a selectable model version.
- **Generation source:** `C:/Users/seabo/.codex/generated_images/01a0cca6-3964-70b0-9be2-81fbfb8c21d7/exec-9dfde279-780a-4b53-a67d-0bfded92d17a.png`.
- **Journal sky:** `public/journal-sky.avif` and `public/journal-sky.webp`, copied unchanged from the user-owned sibling Our Flight sky-landscape assets.
- **Fonts:** Instrument Serif regular and italic, copied with `OFL-InstrumentSerif.txt` into `public/fonts/`.
- The original monogram is unchanged. Generated wedding sample imagery is used only in development previews.

### Current social-card prompt (verbatim)

```text
Use case: ads-marketing.
Asset type: wedding gallery social sharing card, landscape 1536x1024.
Create one refined wedding travel-journal sharing card with a unified luxurious wedding album aesthetic. Left 60% tactile warm ivory stationery (#f7f2e8); right 40% a restrained atmospheric photograph of sunlit clouds viewed from above, open sky, subtle faded film warmth. No people. Use exceptionally legible midnight navy (#081b31) editorial typography, elegant Instrument Serif-like serif letterforms, and a thin muted gold (#c4a367) divider. Clean flat print design, ample margins, excellent readability at sharing-thumbnail size.
Text exact, verbatim, once each:
"ALEEM & NURULAIN"
"OUR WEDDING COLLECTION"
"Our day, through your eyes."
"21 — 22 AUGUST 2027"
Typography hierarchy: names are the principal element, the sentence headline is large serif italic, collection label and date are small clean sans serif. Keep all lettering within the ivory stationery area, confidently composed with generous breathing room. Preserve the exact spelling of NURULAIN: N U R U L A I N. The sentence ends with a period. The date uses an em dash.
No additional words, no QR code, no logos, no invented monogram, no barcode, no watermark, no mock browser, no surrounding scene.
```


## Aleem & Nurul monogram

- `public/monogram-original.png` is the exact transparent 768 × 512 PNG supplied by the user.
- `public/monogram.png` is the display-ready 599 × 381 crop used throughout the interface. It was copied from the user-owned `our_flight` visual reference without modifying that sibling project.
- `public/favicon.png` is the square ivory favicon treatment of the same mark.
- The monogram is presented as supplied: intertwined deep-teal A/N letterforms with the gold ampersand and flourish. No generated reinterpretation is used in the site.

## Generated gallery artwork

The project uses one original image generated with OpenAI's built-in image-generation mode. It was visually inspected at 1536 × 1024 before being copied and cropped into the repository.

## Saved files

- Original generation: `C:\Users\seabo\.codex\generated_images\01a052b7-f1cd-70e2-baa5-9ba136a5f2bd\exec-aeee4557-7ca3-4bf8-a9a2-b518b4d10d93.png`
- Original social card: replaced by the wedding journal card below; its development crops remain unchanged.
- Development-only crops: `public/samples/sample-1.webp` through `public/samples/sample-4.webp`
- Development video preview: `public/samples/sample-video.mp4` — a 4-second, silent H.264 baseline motion clip derived locally from generated `sample-4.webp`; no additional image-generation call or third-party footage was used.

The soft cloud files in `public/` were copied from the user-owned sibling `our_flight` project to preserve the established wedding design language. That source repository was not modified.

## Exact generation prompt

```text
Use case: ads-marketing
Asset type: 1536×1024 landscape Open Graph social card, with the right-side imagery also designed for four independent development-gallery thumbnail crops.

Primary request: Create one sophisticated branded social card for a Singapore wedding guest gallery, blending the quiet luxury of a premium airline lounge, refined wedding editorial styling, and luminous soft-cloud atmosphere.

Scene/backdrop and composition: Exact 3:2 landscape canvas, 1536×1024. Divide the canvas vertically with a crisp straight seam: the left 40% is warm ivory premium boarding-pass-inspired stationery, and the right 60% is a precise borderless 2×2 contact sheet of four distinct photorealistic wedding still-life vignettes. The four right-side panels must be exactly equal rectangular crops, aligned edge-to-edge with clean straight boundaries, absolutely no gutters, borders, frames, rounding, overlap, or text. Each panel must read as a complete, individually crop-ready photograph:
1. top-left: ivory and pale-blue wedding florals beside exactly two restrained gold wedding rings, authentic petal and metal texture;
2. top-right: elegant champagne coupes and warm candlelight, intimate reflective glass and natural flame glow;
3. bottom-left: elegant reception-table place setting with deep-teal stationery, refined linen, porcelain and cutlery;
4. bottom-right: soft evening dance-floor bokeh lights with pale clouds visible through a window, dreamy but photorealistic, no people.

Left stationery panel: Warm ivory #fbfaf7 with subtle natural paper grain and paper highlights #fffefa, ample negative space, perfectly centered typographic hierarchy. Use only the four exact text strings below, each rendered once. “ALEEM × NURUL” is the principal large deep-teal elegant editorial serif line. “FLIGHT MEMORIES” is small uppercase deep-teal sans-serif microtype. “OUR DAY, THROUGH YOUR EYES.” is a refined deep-teal editorial serif headline with balanced line breaking if needed. “21 — 22 AUGUST 2027” is small uppercase deep-teal sans-serif microtype. Add one thin restrained metallic-gold horizontal rule, purely decorative and without labels. No other marks, symbols, numbers, captions, or microtext.

Text (verbatim, exact):
"ALEEM × NURUL"
"FLIGHT MEMORIES"
"OUR DAY, THROUGH YOUR EYES."
"21 — 22 AUGUST 2027"

Typography and spelling requirements: Render every quoted line exactly as written, with fully readable spelling and punctuation. Preserve the multiplication sign × between the names, the comma and period in the headline, and the em dash — between the dates. Do not substitute hyphens, ampersands, extra punctuation, or extra words.

Style/medium: Premium photoreal wedding editorial photography integrated with tactile luxury stationery; sophisticated advertising art direction; authentic natural textures; clean, restrained layout.
Lighting/mood: Calm, luminous, expensive, intimate; soft diffused daylight on paper and florals, warm candle glow, quiet airy cloud softness; no dark heavy vignette.
Color palette: ivory #fbfaf7, paper #fffefa, deep teal #173c44, muted sky blue #6b9bab, restrained metallic gold #cfad64.
Materials/textures: finely grained cotton paper, delicate flowers, polished gold rings, crystal glass, linen, porcelain, brushed cutlery, gentle window reflections.

Constraints: one single finished image; no logos; no watermark; no brand names; no cartoon aircraft; no aircraft illustration; no boarding gate codes; no barcode; no QR code; no ticket numbers; no extra text anywhere; no identifiable people, faces, silhouettes, hands, or bodies; no dark heavy vignette; no visible trademarks. Keep the left-to-right 40/60 split exact in appearance. Keep the right 2×2 image area strictly borderless and gutterless.
```

## Photo booth artwork — December 2026

Generated by the couple with Gemini Nano Banana Pro from the prompts below (Appendix A of the Polaroid plan), saved as PNG in `assets-src/generated/` (git-ignored; keep a copy). `npm run assets` ([`scripts/optimize-assets.mjs`](../scripts/optimize-assets.mjs)) writes the web versions to `public/print-assets/`:

| Source | Output | Processing |
|---|---|---|
| `clouds-corner.png` 2048² | `clouds-corner.webp` | White → transparency (colour-to-alpha), trimmed to the artwork. Top corner of *Above the clouds*. |
| `jasmine-corner.png` 2048² | `jasmine-corner.webp` | Colour-to-alpha, trimmed. Bottom corners of *Jasmine* (mirrored on the right). |
| `orchid-corner.png` 2048² | `orchid-corner.webp` | Colour-to-alpha, trimmed. Top-left corner of *Orchid*. |
| `kraft-paper.png` 4096² | `kraft-paper.webp` 1024² | Resized; tiled as the *Kraft & washi* paper. |
| `midnight-paper.png` 4096² | `midnight-paper.webp` 1024² | Resized; tiled as the *Midnight gold* paper. |
| `washi-tapes.png` | `washi-1/2/3.webp` | White → opaque cut-out, split into its three strips. Tape on *Kraft & washi* prints and on the live wall. |
| `wax-seal.png` 2048² | `wax-seal.webp` | Opaque cut-out, trimmed. The real A&N monogram is composited on it at render time. |
| `light-leak.png` | `light-leak.webp` | Resized; screened over photos when *Light leak* is on. |
| `booth-pose-1…4.png` | `booth-pose-1…4.webp` 640 × 480 | Resized. The booth start screen and the home page teaser strip. |

Every ornament prompt asked for pure white `#FFFFFF` (or pure black for the light leak) so the background can be removed exactly; no prompt asked for text, logos or a monogram. Palette: navy `#033A4E`, champagne `#D9B472`, deep gold `#A9834A`, ivory `#F8F3EA`.

<details><summary>Prompts</summary>

- **clouds-corner** (1:1): Delicate wedding-stationery watercolor on a perfectly flat pure white #FFFFFF background. A soft cluster of pale blue-grey cloud wisps with faint warm champagne-gold edges sweeps in from the top-right corner, with one small folded-paper airplane in ivory and pale gold gliding above them and a very fine dotted flight path curving away toward the centre-left. All artwork stays inside the top-right third of the canvas; the remaining two-thirds are untouched pure white. Light, airy, soft wet watercolor edges, no hard outlines. No text, letters, numbers, logos, borders, frames, paper texture, shadows or vignette.
- **jasmine-corner** (1:1): Fine botanical illustration of a single sprig of white jasmine (bunga melur) with five or six open star-shaped flowers, two buds and slender leaves, growing diagonally out of the bottom-left corner. Thin deep-gold #A9834A ink linework with the softest sage-green and ivory watercolor wash. Perfectly flat pure white #FFFFFF background everywhere else; the sprig occupies only the bottom-left 40% of the canvas. Elegant, sparse, wedding-invitation quality. No text, no border, no shadow, no paper texture.
- **orchid-corner** (1:1): Refined line-art illustration of a Vanda Miss Joaquim orchid spray, two open blooms and a bud on a curved stem, entering from the top-left corner. Fine champagne-gold #A9834A ink lines with a very soft muted mauve and violet watercolor wash on the petals. Pure flat white #FFFFFF background; artwork confined to the top-left 40% of the canvas. Luxurious, minimal wedding stationery style. No text, no border, no shadow, no paper texture.
- **kraft-paper** (1:1, 4K): Straight-on macro texture of natural brown kraft paper with fine fibres and gentle tonal variation, evenly lit, completely flat, no folds, creases, stains, vignette or objects. Even texture edge to edge, suitable for seamless tiling.
- **midnight-paper** (1:1, 4K): Straight-on texture of matte deep navy #052433 cotton paper with very subtle lighter fibres and faint speckles, evenly lit, completely flat, no vignette, no objects, even edge to edge for tiling.
- **washi-tapes** (3:2): Three separate short strips of washi tape laid flat and slightly rotated on a pure white #FFFFFF background, well spaced and not touching. Strip 1: champagne-gold with a tiny navy paper-airplane pattern. Strip 2: pale ivory with fine navy pinstripes. Strip 3: soft sage plain. Slightly translucent paper look with torn ends, viewed straight from above, no shadows, no text.
- **wax-seal** (1:1): A single round champagne-gold wax seal viewed straight from above, centred on a pure white #FFFFFF background, irregular organic wax edge, with a smooth, completely blank recessed circular centre (no letters or emblem). Soft realistic wax sheen, no cast shadow, no text.
- **booth-pose-1…4** (4:3): Charming flat duotone illustration in deep navy #033A4E and champagne #D9B472 on an ivory #F8F3EA background, like a photo-booth frame from a joyful Malay wedding in Singapore. Three friends: a woman in baju kurung with a hijab, a man in baju Melayu with a songkok, and a woman in a modern dress. Panel 1: making heart hands together (2: peace signs and laughing; 3: squishing cheek to cheek; 4: a big group hug). Simple, friendly faces, clean shapes, consistent characters and style across panels, centred composition with even margins. No text, no logos, no drinks.
- **light-leak** (4:3): A soft warm analog film light leak: amber, orange and faint rose glow bleeding in from the right edge and fading smoothly into a perfectly pure black #000000 background. No objects, no text, no grain, no hard edges.

</details>

The *Above the clouds* background (`assets-src/frames/polaroid-clouds.png`, `photobooth-strip-clouds.png`, September 2026, see [`POLAROID_ASSETS.md`](POLAROID_ASSETS.md)) is now served as `clouds-single.webp` / `clouds-strip.webp` (about 25 KB instead of 1.6 MB). The original monogram moved to `assets-src/brand/monogram-original.png`; it is not deployed.

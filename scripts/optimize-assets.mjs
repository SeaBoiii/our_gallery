#!/usr/bin/env node
/**
 * Turns source artwork in `assets-src/` into small, web-ready files in `public/print-assets/`.
 *
 *   npm run assets
 *
 * Sources stay out of `public/`, so only the optimised copies are deployed. Each job below
 * names its source; a missing optional source (artwork not generated yet) is skipped.
 * See docs/IMAGE_ASSETS.md for the prompts and provenance of every source.
 */
import { mkdir, stat } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const out = (name) => resolve(root, 'public/print-assets', name)
const src = (name) => resolve(root, 'assets-src', name)

/** width/height: the maximum box; artwork keeps its aspect ratio and is never enlarged. */
const jobs = [
  // Above the Clouds v1 backgrounds (generated September 2026; see docs/POLAROID_ASSETS.md).
  { input: 'frames/polaroid-clouds.png', output: 'clouds-single.webp', width: 1200, height: 1500, quality: 84 },
  { input: 'frames/photobooth-strip-clouds.png', output: 'clouds-strip.webp', width: 900, height: 2700, quality: 84 },
  { input: 'frames/polaroid-clouds.png', output: 'clouds-swatch.webp', width: 160, height: 200, quality: 70 },

  // Nano Banana Pro artwork (Appendix A of the Polaroid plan). Optional until generated.
  // Ornaments were painted on pure white. `alpha` turns that white into real transparency and
  // trims to the artwork: 'wash' for watercolour (colour-to-alpha), 'solid' for opaque objects.
  { input: 'generated/clouds-corner.png', output: 'clouds-corner.webp', width: 900, height: 900, quality: 86, optional: true, alpha: 'wash' },
  { input: 'generated/jasmine-corner.png', output: 'jasmine-corner.webp', width: 900, height: 900, quality: 86, optional: true, alpha: 'wash' },
  { input: 'generated/orchid-corner.png', output: 'orchid-corner.webp', width: 900, height: 900, quality: 86, optional: true, alpha: 'wash' },
  { input: 'generated/kraft-paper.png', output: 'kraft-paper.webp', width: 1024, height: 1024, quality: 80, optional: true },
  { input: 'generated/midnight-paper.png', output: 'midnight-paper.webp', width: 1024, height: 1024, quality: 80, optional: true },
  // Three strips in one picture: split into washi-1/2/3.webp, one tape piece each.
  { input: 'generated/washi-tapes.png', output: 'washi-{n}.webp', width: 900, height: 300, quality: 86, optional: true, alpha: 'solid', split: 3 },
  { input: 'generated/wax-seal.png', output: 'wax-seal.webp', width: 600, height: 600, quality: 88, optional: true, alpha: 'solid' },
  { input: 'generated/light-leak.png', output: 'light-leak.webp', width: 1600, height: 1200, quality: 80, optional: true },
  { input: 'generated/booth-pose-1.png', output: 'booth-pose-1.webp', width: 640, height: 480, quality: 82, optional: true },
  { input: 'generated/booth-pose-2.png', output: 'booth-pose-2.webp', width: 640, height: 480, quality: 82, optional: true },
  { input: 'generated/booth-pose-3.png', output: 'booth-pose-3.webp', width: 640, height: 480, quality: 82, optional: true },
  { input: 'generated/booth-pose-4.png', output: 'booth-pose-4.webp', width: 640, height: 480, quality: 82, optional: true },
]

/**
 * White → transparency. 'wash' is GIMP-style colour-to-alpha, so soft watercolour keeps its
 * edges and can sit over a photograph or dark paper. 'solid' keeps objects fully opaque and
 * only fades the last few near-white levels, for an antialiased edge.
 */
async function whiteToAlpha(input, mode) {
  const { data, info } = await sharp(input).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const out = Buffer.alloc(info.width * info.height * 4)
  for (let source = 0, target = 0; source < data.length; source += 3, target += 4) {
    const r = data[source], g = data[source + 1], b = data[source + 2]
    let alpha
    if (mode === 'wash') alpha = Math.max(255 - r, 255 - g, 255 - b) / 255
    else alpha = Math.min(1, Math.max(0, (250 - Math.min(r, g, b)) / 18))
    if (alpha <= 0.004) { out[target + 3] = 0; continue }
    const unmix = (value) => mode === 'wash' ? Math.round(255 - (255 - value) / alpha) : value
    out[target] = unmix(r); out[target + 1] = unmix(g); out[target + 2] = unmix(b)
    out[target + 3] = Math.round(alpha * 255)
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
}

async function exists(path) {
  try { await stat(path); return true } catch { return false }
}

await mkdir(resolve(root, 'public/print-assets'), { recursive: true })
let written = 0
for (const job of jobs) {
  const input = src(job.input)
  if (!await exists(input)) {
    if (job.optional) { console.log(`skip  ${job.input} (not generated yet)`); continue }
    throw new Error(`Missing required source ${job.input}`)
  }
  if (job.split) {
    // Find the horizontal bands that hold artwork, then write each band as its own trimmed piece.
    const cutout = await (await whiteToAlpha(input, job.alpha)).png().toBuffer()
    const { data, info: meta } = await sharp(cutout).extractChannel(3).raw().toBuffer({ resolveWithObject: true })
    const rows = Array.from({ length: meta.height }, (_, y) => { let sum = 0; for (let x = 0; x < meta.width; x += 4) sum += data[y * meta.width + x]; return sum > 0 })
    const bands = []
    rows.forEach((filled, y) => { if (filled && !rows[y - 1]) bands.push({ top: y, bottom: y }); if (filled) bands[bands.length - 1].bottom = y })
    const pieces = bands.filter((band) => band.bottom - band.top > 20).slice(0, job.split)
    for (const [index, band] of pieces.entries()) {
      const name = job.output.replace('{n}', String(index + 1))
      const piece = await sharp(cutout).extract({ left: 0, top: band.top, width: meta.width, height: band.bottom - band.top + 1 }).png().toBuffer()
      const info = await sharp(piece).trim({ background: '#00000000', threshold: 4 })
        .resize({ width: job.width, height: job.height, fit: 'inside', withoutEnlargement: true })
        .webp({ quality: job.quality, alphaQuality: 90, effort: 6 }).toFile(out(name))
      written += 1
      console.log(`wrote ${name}  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(0)} KB`)
    }
    continue
  }
  let image = job.alpha ? await whiteToAlpha(input, job.alpha) : sharp(input).rotate()
  if (job.alpha && job.trim !== false) image = sharp(await image.png().toBuffer()).trim({ background: '#00000000', threshold: 4 })
  const info = await image
    .resize({ width: job.width, height: job.height, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: job.quality, alphaQuality: 90, effort: 6, smartSubsample: true })
    .toFile(out(job.output))
  written += 1
  console.log(`wrote ${job.output}  ${info.width}×${info.height}  ${(info.size / 1024).toFixed(0)} KB`)
}
console.log(`${written} asset(s) written to public/print-assets/`)

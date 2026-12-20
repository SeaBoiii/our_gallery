import type { PrintLookId } from '../../../shared/printTemplates'

/**
 * Film looks as per-channel 256-entry tone curves. Lookup tables are fast, need no GPU,
 * and give the same pixels in Safari and Chromium (CSS canvas filters do not).
 */
type LookRecipe = {
  /** Control points (input → output, 0–255) per channel; channels without points use `all`. */
  all?: [number, number][]
  r?: [number, number][]
  g?: [number, number][]
  b?: [number, number][]
  /** 1 keeps colour, 0 is black and white, above 1 adds colour. */
  saturation: number
  /** Monochrome after the curves (a toned black and white). */
  mono?: boolean
}

const recipes: Record<PrintLookId, LookRecipe> = {
  original: { saturation: 1 },
  // Warm champagne highlights and gently lifted shadows: flattering indoor skin tones.
  golden: { all: [[0, 10], [64, 70], [128, 136], [192, 202], [255, 252]], r: [[0, 14], [128, 142], [255, 255]], b: [[0, 8], [128, 118], [255, 232]], saturation: 1.04 },
  // A soft S-curve with warm mids and creamy blacks, like consumer colour negative film.
  warm: { all: [[0, 18], [60, 56], [128, 132], [196, 206], [255, 246]], r: [[0, 20], [128, 138], [255, 252]], g: [[0, 14], [128, 130], [255, 244]], b: [[0, 16], [128, 116], [255, 226]], saturation: 0.96 },
  // Lifted shadows and luminous skin with a pastel cast, as in modern photo booths.
  soft: { all: [[0, 34], [64, 88], [128, 150], [192, 212], [255, 250]], r: [[0, 38], [255, 252]], b: [[0, 40], [255, 246]], saturation: 0.88 },
  // Rich black and white with real contrast rather than flat greys.
  mono: { all: [[0, 6], [48, 34], [128, 128], [208, 222], [255, 250]], saturation: 0, mono: true },
  // Late-night disposable camera: punchy mids, green-leaning shadows and amber highlights.
  disposable: { all: [[0, 12], [70, 58], [128, 134], [190, 214], [255, 248]], r: [[0, 8], [128, 136], [255, 255]], g: [[0, 18], [128, 132], [255, 240]], b: [[0, 20], [128, 112], [255, 214]], saturation: 1.12 },
}

/** Monotone cubic interpolation keeps curves smooth without overshooting. */
function curve(points: [number, number][] | undefined): Uint8ClampedArray {
  const table = new Uint8ClampedArray(256)
  if (!points?.length) { for (let i = 0; i < 256; i += 1) table[i] = i; return table }
  const xs = points.map(([x]) => x)
  const ys = points.map(([, y]) => y)
  const n = xs.length
  const slopes: number[] = []
  const deltas: number[] = []
  for (let i = 0; i < n - 1; i += 1) deltas.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]))
  slopes[0] = deltas[0] ?? 0
  slopes[n - 1] = deltas[n - 2] ?? 0
  for (let i = 1; i < n - 1; i += 1) slopes[i] = deltas[i - 1] * deltas[i] <= 0 ? 0 : (deltas[i - 1] + deltas[i]) / 2
  for (let value = 0; value < 256; value += 1) {
    let k = 0
    while (k < n - 2 && value > xs[k + 1]) k += 1
    if (value <= xs[0]) { table[value] = ys[0]; continue }
    if (value >= xs[n - 1]) { table[value] = ys[n - 1]; continue }
    const h = xs[k + 1] - xs[k]
    const t = (value - xs[k]) / h
    const t2 = t * t
    const t3 = t2 * t
    table[value] = (2 * t3 - 3 * t2 + 1) * ys[k] + (t3 - 2 * t2 + t) * h * slopes[k] + (-2 * t3 + 3 * t2) * ys[k + 1] + (t3 - t2) * h * slopes[k + 1]
  }
  return table
}

export type LookTables = { r: Uint8ClampedArray; g: Uint8ClampedArray; b: Uint8ClampedArray; saturation: number; mono: boolean }
const tableCache = new Map<string, LookTables>()

/** Strength 0 is the untouched photo; 1 is the full look. */
export function lookTables(look: PrintLookId, strength = 1): LookTables {
  const key = `${look}:${strength.toFixed(2)}`
  const cached = tableCache.get(key)
  if (cached) return cached
  const recipe = recipes[look] ?? recipes.original
  const all = curve(recipe.all)
  const mix = (channel?: [number, number][]) => {
    const own = curve(channel)
    const table = new Uint8ClampedArray(256)
    for (let i = 0; i < 256; i += 1) table[i] = i + (own[all[i]] - i) * strength
    return table
  }
  const tables = { r: mix(recipe.r), g: mix(recipe.g), b: mix(recipe.b), saturation: 1 + (recipe.saturation - 1) * strength, mono: Boolean(recipe.mono) && strength >= 0.5 }
  tableCache.set(key, tables)
  return tables
}

/** Applies a look in place; alpha is untouched. */
export function applyLook(pixels: Uint8ClampedArray, look: PrintLookId, strength = 1) {
  if (look === 'original' || strength <= 0) return
  const { r, g, b, saturation, mono } = lookTables(look, strength)
  for (let index = 0; index < pixels.length; index += 4) {
    let red = pixels[index]
    let green = pixels[index + 1]
    let blue = pixels[index + 2]
    const light = red * 0.2126 + green * 0.7152 + blue * 0.0722
    if (mono) { red = light; green = light; blue = light }
    else if (saturation !== 1) {
      red = light + (red - light) * saturation
      green = light + (green - light) * saturation
      blue = light + (blue - light) * saturation
    }
    pixels[index] = r[red < 0 ? 0 : red > 255 ? 255 : red | 0]
    pixels[index + 1] = g[green < 0 ? 0 : green > 255 ? 255 : green | 0]
    pixels[index + 2] = b[blue < 0 ? 0 : blue > 255 ? 255 : blue | 0]
  }
}

/** Fine, deterministic film grain (the same print always gets the same grain). */
export function applyGrain(pixels: Uint8ClampedArray, amount = 9, seed = 2108) {
  let state = seed >>> 0
  for (let index = 0; index < pixels.length; index += 4) {
    state = (state * 1664525 + 1013904223) >>> 0
    const noise = ((state >>> 24) / 255 - 0.5) * amount * 2
    pixels[index] += noise
    pixels[index + 1] += noise
    pixels[index + 2] += noise
  }
}

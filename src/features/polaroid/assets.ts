import '@fontsource-variable/caveat'
import type { CaptionFontId } from '../../../shared/printTemplates'

/** Every decorative file the print renderer may request. Local photos never leave the browser. */
export type PrintAsset =
  | '/monogram.png'
  | '/textures/cotton-paper-512.webp'
  | '/print-assets/clouds-single.webp'
  | '/print-assets/clouds-strip.webp'
  | '/print-assets/clouds-corner.webp'
  | '/print-assets/orchid-corner.webp'
  | '/print-assets/jasmine-corner.webp'
  | '/print-assets/kraft-paper.webp'
  | '/print-assets/midnight-paper.webp'
  | '/print-assets/washi-1.webp'
  | '/print-assets/washi-2.webp'
  | '/print-assets/wax-seal.webp'
  | '/print-assets/light-leak.webp'

const assetCache = new Map<string, Promise<HTMLImageElement | null>>()
/** Slow venue Wi-Fi: allow a long first load, and never cache a failure, so the next render retries. */
const ASSET_TIMEOUT_MS = 12_000

export function loadAsset(path: PrintAsset) {
  const cached = assetCache.get(path)
  if (cached) return cached
  const promise = new Promise<HTMLImageElement | null>((resolve) => {
    const image = new Image()
    const finish = (loaded: boolean) => {
      window.clearTimeout(timer)
      image.onload = null
      image.onerror = null
      if (!loaded) { image.src = ''; assetCache.delete(path) }
      resolve(loaded ? image : null)
    }
    const timer = window.setTimeout(() => finish(false), ASSET_TIMEOUT_MS)
    image.onload = () => finish(image.naturalWidth > 0 && image.naturalHeight > 0)
    image.onerror = () => finish(false)
    image.src = new URL(path, window.location.origin).href
  })
  assetCache.set(path, promise)
  return promise
}

export type PrintFonts = { serif: string; italic: string; mono: string; caption: string; captionItalic: boolean }

const SERIF = '"Instrument Serif"'
const SERIF_FALLBACK = 'Georgia, "Times New Roman", serif'
const MONO = '"IBM Plex Mono"'
const MONO_FALLBACK = 'ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace'
const HAND = '"Caveat Variable"'
const FONT_TIMEOUT_MS = 4000

const faceCache = new Map<string, Promise<boolean>>()
function faceReady(descriptor: string) {
  const cached = faceCache.get(descriptor)
  if (cached) return cached
  const promise = new Promise<boolean>((resolve) => {
    if (!document.fonts?.load) { resolve(false); return }
    const timer = window.setTimeout(() => resolve(false), FONT_TIMEOUT_MS)
    document.fonts.load(descriptor).then((faces) => { window.clearTimeout(timer); resolve(faces.length > 0) }, () => { window.clearTimeout(timer); resolve(false) })
  })
  faceCache.set(descriptor, promise)
  return promise
}

/**
 * Prints must look the same on every phone, so the fonts are loaded before drawing. A face
 * that fails falls back consistently: the names' regular and italic runs always match.
 */
export async function loadPrintFonts(captionFont: CaptionFontId = 'serif'): Promise<PrintFonts> {
  const [regular, italic, mono, hand] = await Promise.all([
    faceReady(`400 48px ${SERIF}`),
    faceReady(`italic 400 48px ${SERIF}`),
    faceReady(`500 34px ${MONO}`),
    captionFont === 'hand' ? faceReady(`400 48px ${HAND}`) : Promise.resolve(false),
  ])
  const serif = regular && italic ? `${SERIF}, ${SERIF_FALLBACK}` : SERIF_FALLBACK
  const monoFamily = mono ? `${MONO}, ${MONO_FALLBACK}` : MONO_FALLBACK
  const caption = captionFont === 'hand' ? (hand ? `${HAND}, ${serif}` : serif) : captionFont === 'type' ? monoFamily : serif
  return { serif, italic: serif, mono: monoFamily, caption, captionItalic: captionFont === 'hand' && !hand }
}

import { CAPTION_FONT_IDS, frameSupportsLayout, isPrintFrame, isPrintLayout, PAPER_TINT_IDS, PRINT_LAYOUTS, PRINT_LOOK_IDS, STAMP_IDS } from '../../../shared/printTemplates'
import { derivativesFrom, type PreparedDerivative } from '../../utils/files'
import { loadAsset, loadPrintFonts, type PrintAsset } from './assets'
import { frameUnit, paintAperture, paintFinishingTouches, paintFrameBackground, paintFrameFooter, paintFrameOverlay, paintLightLeak, paletteFor, type FrameAssets, type FrameContext } from './frames'
import { applyGrain, applyLook } from './looks'
import { graphemes } from './text'
import type { BoothLayout, BoothLayoutGeometry, BoothPhoto, BoothSettings, LoadedPhoto, PhotoCrop, PhotoGeometry, PhotoRect, PolaroidSettings } from './types'

export { fitCaptionLines, graphemes } from './text'

export const POLAROID_WIDTH = PRINT_LAYOUTS.single.width
export const POLAROID_HEIGHT = PRINT_LAYOUTS.single.height
export const PHOTO_RECT = Object.freeze({ ...PRINT_LAYOUTS.single.slots[0] })
export const MAX_PHOTO_BYTES = 25 * 1024 * 1024
// A four-photo replacement can briefly retain eight sources; bound retained rasters
// while keeping enough source detail for 3× cropping in the strip and grid layouts.
export const MAX_PHOTO_DIMENSION = 2400
export const MAX_CAPTION_LENGTH = 60
export const MAX_SIGNATURE_LENGTH = 32
/** Gallery prints are JPEG: a four-frame print is about 0.5 MB instead of 3+ MB as PNG. */
export const PRINT_JPEG_QUALITY = 0.92
export const DEFAULT_POLAROID_SETTINGS: PolaroidSettings = {
  frame: 'ivory', caption: '', celebration: null, finish: 'original',
  zoom: 1, positionX: 0, positionY: 0, rotation: 0,
}
export const DEFAULT_PHOTO_CROP: PhotoCrop = { zoom: 1, positionX: 0, positionY: 0, rotation: 0 }
export const DEFAULT_BOOTH_SETTINGS: BoothSettings = {
  layout: 'strip', frame: 'ivory', paper: 'ivory', caption: '', captionFont: 'serif', signature: '', celebration: null,
  finish: 'original', strength: 1, grain: false, leak: false, stamp: 'none', dateStamp: false, locale: 'en', serial: '',
}

export function getBoothLayout(layout: BoothLayout): BoothLayoutGeometry {
  const template = PRINT_LAYOUTS[isPrintLayout(layout) ? layout : 'strip']
  return { width: template.width, height: template.height, photoRects: template.slots.map((slot) => ({ ...slot })) }
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value))
const finite = (value: number, fallback: number) => Number.isFinite(value) ? value : fallback
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'])
const extensionTypes: Record<string, string> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif',
}
const oneOf = <T extends string>(values: readonly T[], value: unknown, fallback: T): T => (values as readonly unknown[]).includes(value) ? value as T : fallback
const cleanText = (value: unknown, limit: number) => graphemes(String(value ?? '').replace(/\s+/gu, ' ').trim()).slice(0, limit).join('')

export class PolaroidError extends Error {
  readonly code: 'format' | 'size' | 'decode' | 'canvas' | 'export' | 'incomplete' | 'date'

  constructor(code: PolaroidError['code'], message: string) {
    super(message)
    this.name = 'PolaroidError'
    this.code = code
  }
}

export function normalizePhotoCrop(crop: PhotoCrop): PhotoCrop {
  return {
    zoom: clamp(finite(crop.zoom, 1), 1, 3),
    positionX: clamp(finite(crop.positionX, 0), -1, 1),
    positionY: clamp(finite(crop.positionY, 0), -1, 1),
    rotation: [0, 90, 180, 270].includes(crop.rotation) ? crop.rotation : 0,
  }
}


export function normalizeBoothSettings(settings: Partial<BoothSettings>): BoothSettings {
  const layout = isPrintLayout(settings.layout) ? settings.layout : 'strip'
  const requestedFrame = isPrintFrame(settings.frame) ? settings.frame : 'ivory'
  const frame = frameSupportsLayout(requestedFrame, layout) ? requestedFrame : 'ivory'
  return {
    layout,
    frame,
    paper: oneOf(PAPER_TINT_IDS, settings.paper, 'ivory'),
    caption: cleanText(settings.caption, MAX_CAPTION_LENGTH),
    captionFont: oneOf(CAPTION_FONT_IDS, settings.captionFont, 'serif'),
    signature: cleanText(settings.signature, MAX_SIGNATURE_LENGTH),
    celebration: settings.celebration === 'solemnisation' || settings.celebration === 'reception' ? settings.celebration : null,
    finish: oneOf(PRINT_LOOK_IDS, settings.finish, 'original'),
    strength: clamp(finite(Number(settings.strength ?? 1), 1), 0, 1),
    grain: settings.grain === true,
    leak: settings.leak === true,
    stamp: oneOf(STAMP_IDS, settings.stamp, 'none'),
    dateStamp: settings.dateStamp === true,
    locale: settings.locale === 'ms' ? 'ms' : 'en',
    serial: typeof settings.serial === 'string' && /^[A-Z0-9-]{0,16}$/.test(settings.serial) ? settings.serial : '',
  }
}

export function normalizeSettings(settings: PolaroidSettings): PolaroidSettings {
  const { frame, caption, celebration, finish } = normalizeBoothSettings({ ...settings, layout: 'single' })
  return { frame, caption, celebration, finish, ...normalizePhotoCrop(settings) }
}

/** Center-cover geometry; panning always remains inside the rotated image. */
export function getPhotoGeometry(width: number, height: number, settings: PhotoCrop, rect: PhotoRect = PHOTO_RECT): PhotoGeometry {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    throw new PolaroidError('decode', 'This photo has invalid dimensions. Please choose another image.')
  }
  if (!Number.isFinite(rect.width) || !Number.isFinite(rect.height) || rect.width <= 0 || rect.height <= 0) {
    throw new PolaroidError('canvas', 'The selected photo layout has invalid dimensions.')
  }
  const normalized = normalizePhotoCrop(settings)
  const sideways = normalized.rotation === 90 || normalized.rotation === 270
  const rotatedWidth = sideways ? height : width
  const rotatedHeight = sideways ? width : height
  const scale = Math.max(rect.width / rotatedWidth, rect.height / rotatedHeight) * normalized.zoom
  const rotatedDrawWidth = rotatedWidth * scale
  const rotatedDrawHeight = rotatedHeight * scale
  const panLimitX = Math.max(0, (rotatedDrawWidth - rect.width) / 2)
  const panLimitY = Math.max(0, (rotatedDrawHeight - rect.height) / 2)
  const cropWidth = Math.min(rotatedWidth, rect.width / scale)
  const cropHeight = Math.min(rotatedHeight, rect.height / scale)
  return {
    scale,
    imageDrawWidth: width * scale,
    imageDrawHeight: height * scale,
    rotatedDrawWidth,
    rotatedDrawHeight,
    panLimitX,
    panLimitY,
    offsetX: normalized.positionX * panLimitX,
    offsetY: normalized.positionY * panLimitY,
    sourceCrop: {
      x: (rotatedWidth - cropWidth) * (1 - normalized.positionX) / 2,
      y: (rotatedHeight - cropHeight) * (1 - normalized.positionY) / 2,
      width: cropWidth,
      height: cropHeight,
    },
  }
}

/** Positive deltas move the photograph right/down, measured in the 1200×1500 output. */
export function positionDelta(photo: LoadedPhoto, settings: PolaroidSettings, dx: number, dy: number) {
  return boothPositionDelta(photo, settings, PHOTO_RECT, dx, dy)
}

/** Panning is independent per slot, in output-canvas pixels, after rotation. */
export function boothPositionDelta(photo: LoadedPhoto, crop: PhotoCrop, rect: PhotoRect, dx: number, dy: number) {
  const normalized = normalizePhotoCrop(crop)
  const geometry = getPhotoGeometry(photo.width, photo.height, normalized, rect)
  return {
    positionX: geometry.panLimitX > 0.0001 ? clamp(normalized.positionX + finite(dx, 0) / geometry.panLimitX, -1, 1) : 0,
    positionY: geometry.panLimitY > 0.0001 ? clamp(normalized.positionY + finite(dy, 0) / geometry.panLimitY, -1, 1) : 0,
  }
}

function contextFor(canvas: HTMLCanvasElement, readFrequently = false) {
  const context = canvas.getContext('2d', { willReadFrequently: readFrequently })
  if (!context) throw new PolaroidError('canvas', 'Your browser could not open the photo editor. Please try another browser.')
  return context
}

function makeCanvas(width: number, height: number) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function decodeWithImage(blob: Blob): Promise<LoadedPhoto> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    const url = URL.createObjectURL(blob)
    let disposed = false
    const dispose = () => {
      if (disposed) return
      disposed = true
      image.onload = null
      image.onerror = null
      image.src = ''
      URL.revokeObjectURL(url)
    }
    const timer = window.setTimeout(() => { dispose(); reject(new Error('Image decode timed out.')) }, 8000)
    image.onload = () => {
      window.clearTimeout(timer)
      if (!image.naturalWidth || !image.naturalHeight) { dispose(); reject(new Error('Empty image.')); return }
      resolve({ source: image, width: image.naturalWidth, height: image.naturalHeight, dispose })
    }
    image.onerror = () => {
      window.clearTimeout(timer)
      dispose()
      reject(new Error('Image decode failed.'))
    }
    image.src = url
  })
}

async function decodeNative(blob: Blob): Promise<LoadedPhoto> {
  if (typeof createImageBitmap === 'function') {
    try {
      // EXIF orientation is applied by the decoder, before our explicit quarter turns.
      const bitmap = await createImageBitmap(blob, { imageOrientation: 'from-image' })
      if (!bitmap.width || !bitmap.height) { bitmap.close(); throw new Error('Empty image.') }
      let disposed = false
      return {
        source: bitmap, width: bitmap.width, height: bitmap.height,
        dispose: () => { if (!disposed) { disposed = true; bitmap.close() } },
      }
    } catch { /* Safari may support an image through its native <img> decoder. */ }
  }
  return decodeWithImage(blob)
}

export async function loadPolaroidPhoto(file: File): Promise<LoadedPhoto> {
  const type = file.type.trim().toLowerCase() || extensionTypes[file.name.split('.').pop()?.toLowerCase() ?? '']
  if (!allowedTypes.has(type)) throw new PolaroidError('format', 'Please choose a JPEG, PNG, WebP or HEIC photo.')
  if (file.size === 0 || file.size > MAX_PHOTO_BYTES) throw new PolaroidError('size', 'Please choose a photo smaller than 25 MB.')
  let photo: LoadedPhoto
  try {
    try {
      photo = await decodeNative(file)
    } catch (error) {
      if (type !== 'image/heic' && type !== 'image/heif') throw error
      const { default: heic2any } = await import('heic2any')
      const converted = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.95 })
      const first = Array.isArray(converted) ? converted[0] : converted
      if (!first) throw new Error('HEIC contains no image.')
      photo = await decodeNative(first)
    }
  } catch {
    throw new PolaroidError('decode', 'This photo could not be opened. Please try a JPEG, PNG or another photo.')
  }
  if (Math.max(photo.width, photo.height) <= MAX_PHOTO_DIMENSION) return photo
  const scale = MAX_PHOTO_DIMENSION / Math.max(photo.width, photo.height)
  const canvas = makeCanvas(Math.max(1, Math.round(photo.width * scale)), Math.max(1, Math.round(photo.height * scale)))
  try {
    const context = contextFor(canvas)
    context.imageSmoothingEnabled = true
    context.imageSmoothingQuality = 'high'
    context.drawImage(photo.source, 0, 0, canvas.width, canvas.height)
  } catch {
    canvas.width = 0
    canvas.height = 0
    throw new PolaroidError('decode', 'This photo is too large to open on this device. Please choose a smaller photo.')
  } finally {
    photo.dispose()
  }
  const width = canvas.width
  const height = canvas.height
  return { source: canvas, width, height, dispose: () => { canvas.width = 0; canvas.height = 0 } }
}

/** Portable pixel treatment: Safari and Chromium export the same look without CSS filters. */
export function applyPhotoFinish(pixels: Uint8ClampedArray, finish: PolaroidSettings['finish'], strength = 1) {
  applyLook(pixels, finish, strength)
}

type SlotCacheEntry = { key: string; layer: HTMLCanvasElement }
/** A slot's looked photo is reused while only the frame, caption or other slots change. */
const slotCache = new WeakMap<LoadedPhoto, SlotCacheEntry>()

function slotKey(crop: PhotoCrop, rect: PhotoRect, scale: number, settings: BoothSettings) {
  return [crop.zoom, crop.positionX, crop.positionY, crop.rotation, rect.width, rect.height, scale.toFixed(3), settings.finish, settings.strength.toFixed(2), settings.grain].join('|')
}

function photoLayer(entry: BoothPhoto, rect: PhotoRect, scale: number, settings: BoothSettings, cache: boolean) {
  const crop = normalizePhotoCrop(entry.crop)
  const key = slotKey(crop, rect, scale, settings)
  const cached = cache ? slotCache.get(entry.photo) : undefined
  if (cached && cached.key === key) return { layer: cached.layer, owned: false }
  const width = Math.max(1, Math.round(rect.width * scale))
  const height = Math.max(1, Math.round(rect.height * scale))
  const layer = makeCanvas(width, height)
  const shaded = settings.finish !== 'original' || settings.grain
  const context = contextFor(layer, shaded)
  const geometry = getPhotoGeometry(entry.photo.width, entry.photo.height, crop, rect)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  context.scale(scale, scale)
  context.translate(rect.width / 2 + geometry.offsetX, rect.height / 2 + geometry.offsetY)
  context.rotate(crop.rotation * Math.PI / 180)
  context.drawImage(entry.photo.source, -geometry.imageDrawWidth / 2, -geometry.imageDrawHeight / 2, geometry.imageDrawWidth, geometry.imageDrawHeight)
  if (shaded) {
    const pixels = context.getImageData(0, 0, width, height)
    applyLook(pixels.data, settings.finish, settings.strength)
    if (settings.grain) applyGrain(pixels.data, 8, Math.round(rect.x + rect.y))
    context.putImageData(pixels, 0, 0)
  }
  if (!cache) return { layer, owned: true }
  if (cached) { cached.layer.width = 0; cached.layer.height = 0 }
  slotCache.set(entry.photo, { key, layer })
  return { layer, owned: false }
}

function drawSlot(context: CanvasRenderingContext2D, entry: BoothPhoto | null, rect: PhotoRect, scale: number, settings: BoothSettings, cache: boolean) {
  context.fillStyle = '#e9e5dd'
  context.fillRect(rect.x, rect.y, rect.width, rect.height)
  if (!entry) return
  const { layer, owned } = photoLayer(entry, rect, scale, settings, cache)
  try {
    if (scale === 1) context.drawImage(layer, rect.x, rect.y)
    else context.drawImage(layer, rect.x, rect.y, rect.width, rect.height)
  } finally {
    if (owned) { layer.width = 0; layer.height = 0 }
  }
}

async function loadFrameAssets(settings: BoothSettings): Promise<FrameAssets> {
  const optional = (enabled: boolean, path: PrintAsset) => enabled ? loadAsset(path) : Promise.resolve(null)
  const { frame } = settings
  const light = paletteFor(frame, settings.paper).tone === 'light'
  const [monogram, cotton, clouds, cloudsCorner, orchid, jasmine, kraft, midnight, washiOne, washiTwo, seal, leak] = await Promise.all([
    loadAsset('/monogram.png'),
    optional(light && frame !== 'kraft', '/textures/cotton-paper-512.webp'),
    optional(frame === 'clouds', settings.layout === 'strip' ? '/print-assets/clouds-strip.webp' : '/print-assets/clouds-single.webp'),
    optional(frame === 'clouds', '/print-assets/clouds-corner.webp'),
    optional(frame === 'orchid', '/print-assets/orchid-corner.webp'),
    optional(frame === 'jasmine', '/print-assets/jasmine-corner.webp'),
    optional(frame === 'kraft', '/print-assets/kraft-paper.webp'),
    optional(frame === 'midnight', '/print-assets/midnight-paper.webp'),
    optional(frame === 'kraft', '/print-assets/washi-1.webp'),
    optional(frame === 'kraft', '/print-assets/washi-2.webp'),
    optional(settings.stamp === 'seal', '/print-assets/wax-seal.webp'),
    optional(settings.leak, '/print-assets/light-leak.webp'),
  ])
  return { monogram, cotton, clouds, cloudsCorner, orchid, jasmine, kraft, midnight, washi: [washiOne, washiTwo], seal, leak }
}

const renderVersions = new WeakMap<HTMLCanvasElement, number>()

export type DrawOptions = {
  signal?: AbortSignal
  /** Preview resolution as a fraction of the print (0.25–1). Exports always use 1. */
  scale?: number
  /** Reuse each slot's processed photo between previews (default: for scaled previews). */
  cacheSlots?: boolean
}

/** Preview and export share this renderer. Superseded/aborted draws never overwrite the canvas. */
export async function drawPhotobooth(
  canvas: HTMLCanvasElement,
  photos: readonly (BoothPhoto | null)[],
  settings: Partial<BoothSettings>,
  options: DrawOptions = {},
): Promise<void> {
  const version = (renderVersions.get(canvas) ?? 0) + 1
  renderVersions.set(canvas, version)
  const normalized = normalizeBoothSettings(settings)
  const layout = getBoothLayout(normalized.layout)
  const scale = clamp(finite(options.scale ?? 1, 1), 0.25, 1)
  // Snapshot slot order/crops before awaiting assets; caller-owned settings stay mutable.
  const entries = layout.photoRects.map((_, index) => photos[index] ? { photo: photos[index].photo, crop: normalizePhotoCrop(photos[index].crop) } : null)
  const current = () => !options.signal?.aborted && renderVersions.get(canvas) === version
  if (!current()) return
  const [assets, fonts] = await Promise.all([loadFrameAssets(normalized), loadPrintFonts(normalized.captionFont)])
  if (!current()) return
  const width = Math.round(layout.width * scale)
  const height = Math.round(layout.height * scale)
  const output = makeCanvas(width, height)
  try {
    const ctx = contextFor(output)
    ctx.scale(scale, scale)
    const fc: FrameContext = { ctx, layout, settings: normalized, fonts, assets, palette: paletteFor(normalized.frame, normalized.paper), unit: frameUnit(layout) }
    paintFrameBackground(normalized.frame, fc)
    layout.photoRects.forEach((rect, index) => {
      drawSlot(ctx, entries[index], rect, scale, normalized, options.cacheSlots ?? scale < 1)
      if (normalized.leak && assets.leak && entries[index]) paintLightLeak(ctx, assets.leak, rect, index)
      paintAperture(ctx, rect, fc.palette, fc.unit)
    })
    paintFrameOverlay(normalized.frame, fc)
    paintFrameFooter(normalized.frame, fc)
    paintFinishingTouches(fc)
    if (!current()) return
    canvas.width = width
    canvas.height = height
    contextFor(canvas).drawImage(output, 0, 0)
  } finally {
    output.width = 0
    output.height = 0
  }
}

async function renderForExport(photos: readonly (BoothPhoto | null)[], settings: Partial<BoothSettings>) {
  const normalized = normalizeBoothSettings(settings)
  const layout = getBoothLayout(normalized.layout)
  if (layout.photoRects.some((_, index) => !photos[index]?.photo)) {
    throw new PolaroidError('incomplete', 'Please add a photo to every space before saving your keepsake.')
  }
  if (!normalized.celebration) throw new PolaroidError('date', 'Please choose a wedding date before saving your keepsake.')
  const canvas = makeCanvas(layout.width, layout.height)
  await drawPhotobooth(canvas, photos, normalized)
  return canvas
}

function encodePrint(canvas: HTMLCanvasElement) {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob && blob.type === 'image/jpeg') resolve(blob)
      else reject(new PolaroidError('export', 'The photo could not be saved. Please try again.'))
    }, 'image/jpeg', PRINT_JPEG_QUALITY)
  })
}

/** The finished print as a full-resolution JPEG. */
export async function exportPhotobooth(photos: readonly (BoothPhoto | null)[], settings: Partial<BoothSettings>): Promise<Blob> {
  let canvas: HTMLCanvasElement | undefined
  try {
    canvas = await renderForExport(photos, settings)
    return await encodePrint(canvas)
  } catch (error) {
    if (error instanceof PolaroidError) throw error
    throw new PolaroidError('export', 'The photo could not be saved. Please try again.')
  } finally {
    if (canvas) { canvas.width = 0; canvas.height = 0 }
  }
}

export type PrintBundle = { print: Blob; derivatives: PreparedDerivative[]; width: number; height: number }

/** The print plus its gallery display and thumbnail copies, made from one render with no re-decode. */
export async function exportPrintBundle(photos: readonly (BoothPhoto | null)[], settings: Partial<BoothSettings>): Promise<PrintBundle> {
  let canvas: HTMLCanvasElement | undefined
  try {
    canvas = await renderForExport(photos, settings)
    const print = await encodePrint(canvas)
    const derivatives = await derivativesFrom(canvas)
    return { print, derivatives, width: canvas.width, height: canvas.height }
  } catch (error) {
    if (error instanceof PolaroidError) throw error
    throw new PolaroidError('export', 'The photo could not be saved. Please try again.')
  } finally {
    if (canvas) { canvas.width = 0; canvas.height = 0 }
  }
}

/** Compatibility wrappers keep the original single-photo API on the shared renderer. */
export function drawPolaroid(canvas: HTMLCanvasElement, photo: LoadedPhoto | null, settings: PolaroidSettings, options: DrawOptions = {}) {
  return drawPhotobooth(canvas, [photo ? { photo, crop: normalizePhotoCrop(settings) } : null], { ...settings, layout: 'single' }, options)
}

export function exportPolaroid(photo: LoadedPhoto, settings: PolaroidSettings): Promise<Blob> {
  return exportPhotobooth([{ photo, crop: normalizePhotoCrop(settings) }], { ...settings, layout: 'single' })
}

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { BoothLayout, BoothPhoto, BoothSettings, LoadedPhoto, PolaroidSettings } from './types'

const { convertHeic } = vi.hoisted(() => ({ convertHeic: vi.fn() }))
vi.mock('heic2any', () => ({ default: convertHeic }))

let renderer: typeof import('./render')
let bitmapDecode: ReturnType<typeof vi.fn>
let revokeUrl: ReturnType<typeof vi.fn<(url: string) => void>>
let failLocalImage: boolean
let failAssets: boolean
let deferAssets: boolean
let imageSources: string[]
let pendingAssets: (() => void)[]
let contexts: MockContext[]
const originalFonts = Object.getOwnPropertyDescriptor(document, 'fonts')
type TextRun = { text: string; x: number; y: number; maxWidth: number; fontSize: number; font: string; fillStyle: string }
type PathPoint = { kind: 'move' | 'line'; x: number; y: number }
type StrokeRun = { points: PathPoint[]; color: string; width: number }

function makeContext() {
  return {
    font: '', fillStyle: '', strokeStyle: '', lineWidth: 1, textAlign: '', textBaseline: '', globalAlpha: 1,
    imageSmoothingEnabled: false, imageSmoothingQuality: '',
    drawImage: vi.fn(), fillRect: vi.fn(), strokeRect: vi.fn(), save: vi.fn(), restore: vi.fn(),
    pathPoints: [] as PathPoint[], strokeRuns: [] as StrokeRun[],
    beginPath: vi.fn(function (this: { pathPoints: PathPoint[] }) { this.pathPoints = [] }),
    rect: vi.fn(), clip: vi.fn(),
    moveTo: vi.fn(function (this: { pathPoints: PathPoint[] }, x: number, y: number) { this.pathPoints.push({ kind: 'move', x, y }) }),
    lineTo: vi.fn(function (this: { pathPoints: PathPoint[] }, x: number, y: number) { this.pathPoints.push({ kind: 'line', x, y }) }),
    stroke: vi.fn(function (this: { pathPoints: PathPoint[]; strokeRuns: StrokeRun[]; strokeStyle: string; lineWidth: number }) {
      this.strokeRuns.push({ points: [...this.pathPoints], color: this.strokeStyle, width: this.lineWidth })
    }),
    translate: vi.fn(), rotate: vi.fn(), scale: vi.fn(), putImageData: vi.fn(),
    arc: vi.fn(), fill: vi.fn(), bezierCurveTo: vi.fn(), setLineDash: vi.fn(), roundRect: vi.fn(),
    globalCompositeOperation: 'source-over', shadowColor: '', shadowBlur: 0, shadowOffsetY: 0,
    getImageData: vi.fn(() => ({ data: new Uint8ClampedArray([100, 150, 200, 255]) })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
    createPattern: vi.fn(() => ({ pattern: true })),
    textRuns: [] as TextRun[],
    fillText: vi.fn(function (this: { font: string; fillStyle: string; textRuns: TextRun[] }, text: string, x: number, y: number, maxWidth: number) {
      this.textRuns.push({ text, x, y, maxWidth, fontSize: Number(this.font.match(/([\d.]+)px/)?.[1] ?? 20), font: this.font, fillStyle: this.fillStyle })
    }),
    measureText(text: string) { return { width: Array.from(text).length * Number(this.font.match(/([\d.]+)px/)?.[1] ?? 20) * 0.55 } },
  }
}
type MockContext = ReturnType<typeof makeContext>
// Photo layers rotate and translate; the printed output also rotates its monogram stamp but carries the text.
const photoLayers = () => contexts.filter((context) => context.rotate.mock.calls.length && !context.textRuns.length)

function bitmap(width = 2400, height = 1800) {
  return { width, height, close: vi.fn() }
}

function settings(values: Partial<PolaroidSettings> = {}): PolaroidSettings {
  return { ...renderer.DEFAULT_POLAROID_SETTINGS, celebration: 'solemnisation', ...values }
}

function photo(width = 4000, height = 3000): LoadedPhoto {
  return { source: document.createElement('canvas'), width, height, dispose: vi.fn() }
}

function boothSettings(values: Partial<BoothSettings> = {}): BoothSettings {
  return { ...renderer.DEFAULT_BOOTH_SETTINGS, celebration: 'solemnisation', ...values }
}

function boothPhotos(count = 4): BoothPhoto[] {
  return Array.from({ length: count }, () => ({ photo: photo(), crop: { ...renderer.DEFAULT_PHOTO_CROP } }))
}

beforeEach(async () => {
  vi.resetModules()
  convertHeic.mockReset()
  failLocalImage = false
  failAssets = false
  deferAssets = false
  imageSources = []
  pendingAssets = []
  contexts = []
  bitmapDecode = vi.fn().mockResolvedValue(bitmap())
  revokeUrl = vi.fn()
  vi.stubGlobal('createImageBitmap', bitmapDecode)
  vi.stubGlobal('Image', class {
    naturalWidth = 599
    naturalHeight = 381
    onload: ((event: Event) => void) | null = null
    onerror: ((event: Event) => void) | null = null
    value = ''
    set src(value: string) {
      this.value = value
      if (!value) return
      imageSources.push(value)
      const local = value.startsWith('blob:')
      const callback = () => {
        if (local ? failLocalImage : failAssets) this.onerror?.(new Event('error'))
        else this.onload?.(new Event('load'))
      }
      if (!local && deferAssets) pendingAssets.push(callback)
      else queueMicrotask(callback)
    }
    get src() { return this.value }
  })
  vi.stubGlobal('URL', class extends URL {
    static createObjectURL = vi.fn(() => 'blob:local-photo')
    static revokeObjectURL = (url: string) => { revokeUrl(url) }
  })
  const canvasContexts = new WeakMap<HTMLCanvasElement, MockContext>()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    let context = canvasContexts.get(this)
    if (!context) {
      context = makeContext()
      canvasContexts.set(this, context)
      contexts.push(context)
    }
    return context as unknown as CanvasRenderingContext2D
  } as unknown as typeof HTMLCanvasElement.prototype.getContext)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback, type) => callback(new Blob(['print'], { type: type ?? 'image/png' })))
  Object.defineProperty(document, 'fonts', { configurable: true, value: { load: vi.fn().mockResolvedValue([{}]) } })
  renderer = await import('./render')
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  if (originalFonts) Object.defineProperty(document, 'fonts', originalFonts)
  else Reflect.deleteProperty(document, 'fonts')
})

describe('photo crop and panning', () => {
  it.each([0, 90, 180, 270] as const)('keeps every crop within a landscape source at rotation %i', (rotation) => {
    for (const zoom of [1, 1.25, 3]) {
      for (const positionX of [-1, 0, 1]) {
        for (const positionY of [-1, 0, 1]) {
          const geometry = renderer.getPhotoGeometry(4000, 3000, settings({ rotation, zoom, positionX, positionY }))
          const sideways = rotation === 90 || rotation === 270
          expect(geometry.sourceCrop.x).toBeGreaterThanOrEqual(0)
          expect(geometry.sourceCrop.y).toBeGreaterThanOrEqual(0)
          expect(geometry.sourceCrop.x + geometry.sourceCrop.width).toBeLessThanOrEqual((sideways ? 3000 : 4000) + 0.00001)
          expect(geometry.sourceCrop.y + geometry.sourceCrop.height).toBeLessThanOrEqual((sideways ? 4000 : 3000) + 0.00001)
          expect(geometry.rotatedDrawWidth).toBeGreaterThanOrEqual(renderer.PHOTO_RECT.width)
          expect(geometry.rotatedDrawHeight).toBeGreaterThanOrEqual(renderer.PHOTO_RECT.height)
        }
      }
    }
  })

  it('cover crops a portrait and a landscape from their center without stretching', () => {
    expect(renderer.getPhotoGeometry(4000, 3000, settings()).sourceCrop).toEqual({ x: 500, y: 0, width: 3000, height: 3000 })
    expect(renderer.getPhotoGeometry(3000, 4000, settings()).sourceCrop).toEqual({ x: 0, y: 500, width: 3000, height: 3000 })
    const square = renderer.getPhotoGeometry(600, 600, settings({ zoom: 2 }))
    expect(square.sourceCrop).toEqual({ x: 150, y: 150, width: 300, height: 300 })
  })

  it('converts output-pixel drag distance after rotation and stops at the crop edge', () => {
    expect(renderer.positionDelta(photo(), settings(), 88, 300)).toEqual({ positionX: 0.5, positionY: 0 })
    expect(renderer.positionDelta(photo(), settings({ rotation: 90 }), 300, 88)).toEqual({ positionX: 0, positionY: 0.5 })
    expect(renderer.positionDelta(photo(), settings({ positionX: 0.8 }), 1000, -1000)).toEqual({ positionX: 1, positionY: 0 })
    expect(renderer.positionDelta(photo(2000, 2000), settings({ zoom: 2 }), -264, 264)).toEqual({ positionX: -0.5, positionY: 0.5 })
  })

  it('normalizes bad settings and rejects invalid decoded image dimensions', () => {
    const normalized = renderer.normalizeSettings(settings({ zoom: Infinity, positionX: 99, positionY: NaN, rotation: 45 as 0,
      caption: `  Our\n day  ${'💛'.repeat(80)}` }))
    expect(normalized).toMatchObject({ zoom: 1, positionX: 1, positionY: 0, rotation: 0 })
    expect(normalized.caption.startsWith('Our day ')).toBe(true)
    expect(Array.from(normalized.caption)).toHaveLength(60)
    expect(normalized.caption.endsWith('💛')).toBe(true)
    expect(() => renderer.getPhotoGeometry(0, 100, settings())).toThrow(/invalid dimensions/)
    expect(() => renderer.getPhotoGeometry(100, NaN, settings())).toThrow(/invalid dimensions/)
  })
})

describe('local photo loading and resource ownership', () => {
  it('validates file size and actual MIME before invoking a decoder', async () => {
    const tooLarge = new File(['photo'], 'large.jpg', { type: 'image/jpeg' })
    Object.defineProperty(tooLarge, 'size', { value: renderer.MAX_PHOTO_BYTES + 1 })
    await expect(renderer.loadPolaroidPhoto(tooLarge)).rejects.toMatchObject({ code: 'size' })
    await expect(renderer.loadPolaroidPhoto(new File([], 'empty.png', { type: 'image/png' }))).rejects.toMatchObject({ code: 'size' })
    await expect(renderer.loadPolaroidPhoto(new File(['svg'], 'image.jpg', { type: 'image/svg+xml' }))).rejects.toMatchObject({ code: 'format' })
    expect(bitmapDecode).not.toHaveBeenCalled()
  })

  it('uses native orientation decoding and closes its bitmap exactly once', async () => {
    const decoded = bitmap(1800, 2400)
    bitmapDecode.mockResolvedValue(decoded)
    const file = new File(['photo'], 'phone.JPEG')
    const loaded = await renderer.loadPolaroidPhoto(file)
    expect(bitmapDecode).toHaveBeenCalledWith(file, { imageOrientation: 'from-image' })
    expect(loaded).toMatchObject({ source: decoded, width: 1800, height: 2400 })
    loaded.dispose()
    loaded.dispose()
    expect(decoded.close).toHaveBeenCalledTimes(1)
    expect(imageSources).toEqual([])
  })

  it('tries native HEIC decoding before loading the conversion library', async () => {
    await renderer.loadPolaroidPhoto(new File(['heic'], 'phone.heic', { type: 'image/heic' }))
    expect(bitmapDecode).toHaveBeenCalledTimes(1)
    expect(convertHeic).not.toHaveBeenCalled()
  })

  it('falls back to HEIC conversion only after native decoders fail, releasing failed URLs', async () => {
    const converted = new Blob(['jpeg'], { type: 'image/jpeg' })
    bitmapDecode.mockRejectedValueOnce(new Error('unsupported')).mockResolvedValueOnce(bitmap())
    failLocalImage = true
    convertHeic.mockResolvedValue([converted])
    const file = new File(['heic'], 'phone.heic', { type: 'image/heic' })
    const loaded = await renderer.loadPolaroidPhoto(file)
    expect(convertHeic).toHaveBeenCalledWith({ blob: file, toType: 'image/jpeg', quality: 0.95 })
    expect(bitmapDecode).toHaveBeenLastCalledWith(converted, { imageOrientation: 'from-image' })
    expect(revokeUrl).toHaveBeenCalledWith('blob:local-photo')
    expect(loaded.width).toBe(2400)
  })

  it('retains a native image object URL only until disposal', async () => {
    bitmapDecode.mockRejectedValue(new Error('no bitmap support'))
    const loaded = await renderer.loadPolaroidPhoto(new File(['photo'], 'photo.png', { type: 'image/png' }))
    expect(imageSources).toEqual(['blob:local-photo'])
    expect(revokeUrl).not.toHaveBeenCalled()
    loaded.dispose()
    loaded.dispose()
    expect(revokeUrl).toHaveBeenCalledTimes(1)
    expect((loaded.source as HTMLImageElement).src).toBe('')
  })

  it('reports undecodable local photos and frees their object URL', async () => {
    bitmapDecode.mockRejectedValue(new Error('bad data'))
    failLocalImage = true
    await expect(renderer.loadPolaroidPhoto(new File(['invalid'], 'broken.webp', { type: 'image/webp' })))
      .rejects.toMatchObject({ code: 'decode', message: expect.stringContaining('could not be opened') })
    expect(revokeUrl).toHaveBeenCalledTimes(1)
  })

  it.each([
    [6000, 4000, 2400, 1600],
    [4000, 6000, 1600, 2400],
    [5000, 5000, 2400, 2400],
  ])('caps a %i×%i source at 2400 pixels and releases both raster resources', async (width, height, resizedWidth, resizedHeight) => {
    const decoded = bitmap(width, height)
    bitmapDecode.mockResolvedValue(decoded)
    const loaded = await renderer.loadPolaroidPhoto(new File(['photo'], 'large.jpg', { type: 'image/jpeg' }))
    expect(loaded).toMatchObject({ width: resizedWidth, height: resizedHeight })
    expect(Math.max(loaded.width, loaded.height)).toBe(2400)
    expect(loaded.width * loaded.height * 4).toBeLessThanOrEqual(2400 * 2400 * 4)
    expect(loaded.width / loaded.height).toBeCloseTo(width / height)
    expect(decoded.close).toHaveBeenCalledTimes(1)
    expect(contexts[0].drawImage).toHaveBeenCalledWith(decoded, 0, 0, resizedWidth, resizedHeight)
    loaded.dispose()
    loaded.dispose()
    expect(decoded.close).toHaveBeenCalledTimes(1)
    expect((loaded.source as HTMLCanvasElement).width).toBe(0)
    expect((loaded.source as HTMLCanvasElement).height).toBe(0)
  })
})

const releaseAssets = async () => {
  for (let round = 0; round < 5; round += 1) {
    const pending = pendingAssets.splice(0)
    pending.forEach(release => release())
    await Promise.resolve()
    await Promise.resolve()
  }
}
const textOf = (context: MockContext) => context.textRuns.map(run => run.text)
const sameOrigin = (path: string) => new URL(path, window.location.origin).href

describe('portable looks and bounded captions', () => {
  it('preserves the original and the alpha channel for every look', () => {
    const original = new Uint8ClampedArray([100, 150, 200, 87])
    const unchanged = original.slice()
    renderer.applyPhotoFinish(unchanged, 'original')
    expect(unchanged).toEqual(original)
    const mono = original.slice()
    renderer.applyPhotoFinish(mono, 'mono')
    expect(mono[0]).toBe(mono[1])
    expect(mono[1]).toBe(mono[2])
    expect(mono[3]).toBe(87)
    const warm = original.slice()
    renderer.applyPhotoFinish(warm, 'warm')
    expect(warm[0]).toBeGreaterThan(original[0])
    expect(warm[2]).toBeLessThan(original[2])
    expect(warm[3]).toBe(87)
    for (const look of ['golden', 'soft', 'disposable'] as const) {
      const pixels = original.slice()
      renderer.applyPhotoFinish(pixels, look)
      expect(pixels[3]).toBe(87)
      expect(Array.from(pixels.slice(0, 3))).not.toEqual(Array.from(original.slice(0, 3)))
    }
  })

  it('scales a look by its strength, from untouched to full', () => {
    const original = new Uint8ClampedArray([100, 150, 200, 255])
    const none = original.slice()
    renderer.applyPhotoFinish(none, 'golden', 0)
    expect(none).toEqual(original)
    const half = original.slice()
    const full = original.slice()
    renderer.applyPhotoFinish(half, 'golden', 0.5)
    renderer.applyPhotoFinish(full, 'golden', 1)
    expect(Math.abs(half[2] - original[2])).toBeLessThan(Math.abs(full[2] - original[2]))
  })

  it('wraps a whole caption into balanced lines without dropping text', () => {
    const caption = 'A little moment from a day full of love'
    const lines = renderer.fitCaptionLines(caption, 24, (text) => text.length)
    expect(lines).toHaveLength(2)
    expect(lines.join(' ')).toBe(caption)
    expect(lines.every((line) => line.length <= 24)).toBe(true)
    const unbroken = '💛'.repeat(60)
    const wrapped = renderer.fitCaptionLines(unbroken, 35, (text) => Array.from(text).length)
    expect(wrapped).toHaveLength(2)
    expect(wrapped.join('')).toBe(unbroken)
    expect(renderer.fitCaptionLines('', 24, (text) => text.length)).toEqual([])
  })
})

describe('shared preview and export renderer', () => {
  it('draws the full-resolution rotated photo and keeps the caption above the wedding names', async () => {
    const canvas = document.createElement('canvas')
    const source = photo()
    const caption = 'One beautiful day, so many memories, all our favourite ones'
    await renderer.drawPolaroid(canvas, source, settings({ rotation: 90, zoom: 2, caption, finish: 'mono' }))
    expect(canvas.width).toBe(1200)
    expect(canvas.height).toBe(1500)
    const photoContext = photoLayers()[0]
    expect(photoContext.rotate).toHaveBeenCalledWith(Math.PI / 2)
    expect(photoContext.drawImage.mock.calls[0][0]).toBe(source.source)
    const [red, green, blue] = photoContext.putImageData.mock.calls[0][0].data
    expect(red).toBe(green)
    expect(green).toBe(blue)
    const output = contexts[0]
    const names = output.textRuns.find(run => run.text === 'Aleem')!
    const captions = output.textRuns.filter(run => caption.includes(run.text) && run.text.length > 8)
    expect(captions.length).toBeGreaterThanOrEqual(1)
    expect(captions.map(run => run.text).join(' ')).toBe(caption)
    expect(captions.every(run => run.y < names.y - names.fontSize * 0.8)).toBe(true)
    expect(captions.every(run => run.y - run.fontSize > 1128)).toBe(true)
    expect(document.fonts.load).toHaveBeenCalledWith('400 48px "Instrument Serif"')
    expect(document.fonts.load).toHaveBeenCalledWith('italic 400 48px "Instrument Serif"')
    expect(document.fonts.load).toHaveBeenCalledWith('500 34px "IBM Plex Mono"')
  })

  it('prints the date line in IBM Plex Mono rather than a device fallback', async () => {
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(1), boothSettings({ layout: 'single' }))
    const date = contexts[0].textRuns.find(run => run.text.includes('AUGUST 2027'))!
    expect(date.text).toBe('21 AUGUST 2027  ·  SINGAPORE')
    expect(date.font).toContain('"IBM Plex Mono"')
  })

  it('prints the date and place in Malay for a Malay print', async () => {
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(1), boothSettings({ layout: 'single', celebration: 'reception', locale: 'ms' }))
    expect(textOf(contexts[0])).toContain('22 OGOS 2027  ·  SINGAPURA')
  })

  it('exports the print as a full-size JPEG and releases its temporary canvas', async () => {
    const exportCanvases: HTMLCanvasElement[] = []
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation(function (this: HTMLCanvasElement, callback, type, quality) {
      exportCanvases.push(this)
      expect(this.width).toBe(1200)
      expect(this.height).toBe(1500)
      expect(type).toBe('image/jpeg')
      expect(quality).toBe(0.92)
      callback(new Blob(['jpeg-data'], { type: 'image/jpeg' }))
    })
    const result = await renderer.exportPolaroid(photo(), settings({ celebration: 'solemnisation', frame: 'airmail' }))
    expect(result.type).toBe('image/jpeg')
    expect(contexts.some((context) => context.textRuns.some((run) => run.text.startsWith('21 AUGUST 2027')))).toBe(true)
    expect(exportCanvases[0].width).toBe(0)
    expect(exportCanvases[0].height).toBe(0)
  })

  it('exports a print bundle with display and thumbnail copies made from the same render', async () => {
    const bundle = await renderer.exportPrintBundle(boothPhotos(), boothSettings({ layout: 'strip' }))
    expect(bundle.print.type).toBe('image/jpeg')
    expect([bundle.width, bundle.height]).toEqual([900, 2700])
    expect(bundle.derivatives.map(item => item.kind)).toEqual(['display', 'thumbnail'])
    expect(bundle.derivatives[0].intent).toMatchObject({ mimeType: 'image/webp', width: 600, height: 1800 })
    expect(bundle.derivatives[1].intent).toMatchObject({ mimeType: 'image/webp', width: 160, height: 480 })
    expect(bitmapDecode).not.toHaveBeenCalled()
  })

  it('renders a neutral empty photo slot without adding a sample photo', async () => {
    await renderer.drawPolaroid(document.createElement('canvas'), null, settings())
    expect(contexts[0].fillRect).toHaveBeenCalledWith(72, 72, 1056, 1056)
    expect(photoLayers().length > 0).toBe(false)
    expect(imageSources).toEqual([sameOrigin('/monogram.png'), sameOrigin('/textures/cotton-paper-512.webp')])
  })

  it('uses only same-origin assets and falls back cleanly when assets and fonts fail', async () => {
    failAssets = true
    vi.mocked(document.fonts.load).mockRejectedValue(new Error('offline'))
    const canvas = document.createElement('canvas')
    await renderer.drawPolaroid(canvas, photo(), settings({ frame: 'clouds' }))
    expect(canvas.width).toBe(1200)
    expect(imageSources.map((source) => new URL(source).pathname)).toEqual(['/monogram.png', '/textures/cotton-paper-512.webp', '/print-assets/clouds-single.webp', '/print-assets/clouds-corner.webp'])
    expect(imageSources.every((source) => new URL(source).origin === window.location.origin)).toBe(true)
    const names = contexts[0].textRuns.find(run => run.text === 'Aleem')!
    expect(names.fontSize).toBe(96)
    expect(names.font).toContain('Georgia')
  })

  it('retries a decorative asset after a failed load instead of caching the failure', async () => {
    failAssets = true
    const canvas = document.createElement('canvas')
    await renderer.drawPolaroid(canvas, photo(), settings({ frame: 'clouds' }))
    failAssets = false
    await renderer.drawPolaroid(canvas, photo(), settings({ frame: 'clouds' }))
    const cloudLoads = imageSources.filter(source => new URL(source).pathname === '/print-assets/clouds-single.webp')
    expect(cloudLoads).toHaveLength(2)
  })

  it('caches decorative assets and fonts between previews and export', async () => {
    const canvas = document.createElement('canvas')
    await renderer.drawPolaroid(canvas, photo(), settings({ frame: 'clouds' }))
    await renderer.drawPolaroid(canvas, photo(), settings({ frame: 'clouds', zoom: 2 }))
    await renderer.exportPolaroid(photo(), settings({ frame: 'clouds' }))
    expect(imageSources).toHaveLength(4)
    expect(vi.mocked(document.fonts.load).mock.calls.map(([font]) => font)).toEqual(['400 48px "Instrument Serif"', 'italic 400 48px "Instrument Serif"', '500 34px "IBM Plex Mono"'])
  })

  it('loads the handwriting face only for handwritten captions', async () => {
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(1), boothSettings({ layout: 'single', caption: 'With love', captionFont: 'hand' }))
    expect(document.fonts.load).toHaveBeenCalledWith('400 48px "Caveat Variable"')
    const caption = contexts[0].textRuns.find(run => run.text === 'With love')!
    expect(caption.font).toContain('"Caveat Variable"')
  })

  it('waits for the italic font face as well as the regular face before drawing the names', async () => {
    let finishItalic!: (faces: FontFace[]) => void
    const italic = new Promise<FontFace[]>(resolve => { finishItalic = resolve })
    vi.mocked(document.fonts.load).mockImplementation(font => font.startsWith('italic') ? italic : Promise.resolve([{} as FontFace]))
    const drawing = renderer.drawPolaroid(document.createElement('canvas'), photo(), settings())
    for (let tick = 0; tick < 6; tick += 1) await Promise.resolve()

    expect(document.fonts.load).toHaveBeenCalledTimes(3)
    expect(contexts).toHaveLength(0)
    finishItalic([{} as FontFace])
    await drawing

    const ampersand = contexts[0].textRuns.find(run => run.text === '&')!
    expect(ampersand.font).toMatch(/^italic 400 /)
    expect(ampersand.font).toContain('"Instrument Serif"')
  })

  it('falls back consistently for all name runs if the italic face cannot be loaded', async () => {
    vi.mocked(document.fonts.load).mockImplementation(font => font.startsWith('italic') ? Promise.resolve([]) : Promise.resolve([{} as FontFace]))
    await renderer.drawPolaroid(document.createElement('canvas'), photo(), settings())

    const names = contexts[0].textRuns.filter(run => ['Aleem', '&', 'Nurulain'].includes(run.text))
    expect(names).toHaveLength(3)
    names.forEach(run => {
      expect(run.font).toContain('Georgia')
      expect(run.font).not.toContain('"Instrument Serif"')
    })
  })

  it('prevents an older async draw from overwriting newer editor settings', async () => {
    deferAssets = true
    const canvas = document.createElement('canvas')
    const old = renderer.drawPolaroid(canvas, photo(), settings({ caption: 'Old caption', frame: 'clouds' }))
    const recent = renderer.drawPolaroid(canvas, photo(), settings({ caption: 'Current caption' }))
    await releaseAssets()
    await recent
    await old
    const drawnText = contexts.flatMap((context) => context.fillText.mock.calls.map((call) => call[0]))
    expect(drawnText).toContain('Current caption')
    expect(drawnText).not.toContain('Old caption')
  })

  it('does not read disposed photos or alter the preview after an abort', async () => {
    deferAssets = true
    const canvas = document.createElement('canvas')
    const controller = new AbortController()
    const source = photo()
    const drawing = renderer.drawPolaroid(canvas, source, settings(), { signal: controller.signal })
    controller.abort()
    source.dispose()
    await releaseAssets()
    await drawing
    expect(canvas.width).toBe(300)
    expect(contexts).toHaveLength(0)
  })

  it('returns a clear export error when JPEG encoding fails', async () => {
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((callback) => callback(null))
    await expect(renderer.exportPolaroid(photo(), settings())).rejects.toMatchObject({ code: 'export' })
  })

  it('treats a browser that silently returns PNG instead of JPEG as an export failure', async () => {
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((callback) => callback(new Blob(['png'], { type: 'image/png' })))
    await expect(renderer.exportPolaroid(photo(), settings())).rejects.toMatchObject({ code: 'export' })
  })

  it('renders the preview at a reduced scale, including the photo layers', async () => {
    const canvas = document.createElement('canvas')
    await renderer.drawPhotobooth(canvas, boothPhotos(), boothSettings({ finish: 'warm' }), { scale: 0.5 })
    expect([canvas.width, canvas.height]).toEqual([450, 1350])
    const layer = photoLayers()[0]
    expect(layer.getImageData).toHaveBeenCalledWith(0, 0, 378, 284)
  })
})

describe('photobooth layouts and independent crops', () => {
  const layouts: BoothLayout[] = ['strip', 'grid', 'single', 'wide']

  it('keeps the four layouts at the sizes the Worker accepts', () => {
    expect(renderer.DEFAULT_BOOTH_SETTINGS.layout).toBe('strip')
    expect(renderer.getBoothLayout('strip')).toMatchObject({ width: 900, height: 2700 })
    expect(renderer.getBoothLayout('grid')).toMatchObject({ width: 1600, height: 1900 })
    expect(renderer.getBoothLayout('single')).toEqual({ width: 1200, height: 1500, photoRects: [{ ...renderer.PHOTO_RECT }] })
    expect(renderer.getBoothLayout('wide')).toMatchObject({ width: 1500, height: 1260 })
    expect(renderer.normalizeBoothSettings(boothSettings({ layout: 'invalid' as BoothLayout })).layout).toBe('strip')
    const changed = renderer.getBoothLayout('strip')
    changed.photoRects[0].x = -200
    expect(renderer.getBoothLayout('strip').photoRects[0].x).toBe(72)
  })

  it('normalises unknown options and frames that do not suit the layout', () => {
    const normalized = renderer.normalizeBoothSettings({ layout: 'single', frame: 'film', paper: 'gold' as 'ivory', finish: 'sepia' as 'mono', captionFont: 'comic' as 'hand', stamp: 'unicorn' as 'none', strength: 7, signature: '  Faris   &  Hana  ', serial: 'bad serial!' })
    expect(normalized).toMatchObject({ frame: 'ivory', paper: 'ivory', finish: 'original', captionFont: 'serif', stamp: 'none', strength: 1, signature: 'Faris & Hana', serial: '' })
    expect(renderer.normalizeBoothSettings({ layout: 'strip', frame: 'film' }).frame).toBe('film')
  })

  it.each(layouts)('places distinct, non-overlapping photo slots inside the %s frame', (layout) => {
    const dimensions = renderer.getBoothLayout(layout)
    expect(dimensions.photoRects).toHaveLength(layout === 'single' || layout === 'wide' ? 1 : 4)
    expect(new Set(dimensions.photoRects.map((rect) => `${rect.x},${rect.y}`)).size).toBe(dimensions.photoRects.length)
    dimensions.photoRects.forEach((rect, index) => {
      expect(rect.x).toBeGreaterThan(0)
      expect(rect.y).toBeGreaterThan(0)
      expect(rect.x + rect.width).toBeLessThan(dimensions.width)
      expect(rect.y + rect.height).toBeLessThan(dimensions.height - 200)
      expect(rect.width / rect.height).toBeCloseTo(layout === 'strip' ? 4 / 3 : layout === 'wide' ? 1.6 : 1)
      dimensions.photoRects.slice(index + 1).forEach((other) => {
        expect(rect.x + rect.width <= other.x || other.x + other.width <= rect.x || rect.y + rect.height <= other.y || other.y + other.height <= rect.y).toBe(true)
      })
    })
  })

  it.each([0, 90, 180, 270] as const)('keeps rectangular strip crops inside every rotated source at %i degrees', (rotation) => {
    const rect = renderer.getBoothLayout('strip').photoRects[0]
    for (const [width, height] of [[4000, 3000], [3000, 4000], [800, 800]]) {
      for (const zoom of [1, 1.35, 3]) {
        for (const positionX of [-1, 0, 1]) {
          for (const positionY of [-1, 0, 1]) {
            const geometry = renderer.getPhotoGeometry(width, height, { rotation, zoom, positionX, positionY }, rect)
            const sideways = rotation === 90 || rotation === 270
            expect(geometry.rotatedDrawWidth).toBeGreaterThanOrEqual(rect.width - 0.00001)
            expect(geometry.rotatedDrawHeight).toBeGreaterThanOrEqual(rect.height - 0.00001)
            expect(geometry.sourceCrop.x).toBeGreaterThanOrEqual(0)
            expect(geometry.sourceCrop.y).toBeGreaterThanOrEqual(0)
            expect(geometry.sourceCrop.x + geometry.sourceCrop.width).toBeLessThanOrEqual((sideways ? height : width) + 0.00001)
            expect(geometry.sourceCrop.y + geometry.sourceCrop.height).toBeLessThanOrEqual((sideways ? width : height) + 0.00001)
            expect(geometry.sourceCrop.width / geometry.sourceCrop.height).toBeCloseTo(4 / 3)
          }
        }
      }
    }
  })

  it('converts panning using the active rectangle and preserves the other slot crops', () => {
    const entries = boothPhotos()
    const before = entries.map((entry) => ({ ...entry.crop }))
    const rect = renderer.getBoothLayout('strip').photoRects[0]
    const result = renderer.boothPositionDelta(entries[0].photo, { ...entries[0].crop, zoom: 2 }, rect, 189, -141.75)
    expect(result).toEqual({ positionX: 0.5, positionY: -0.5 })
    expect(entries.map((entry) => entry.crop)).toEqual(before)
    expect(renderer.boothPositionDelta(entries[0].photo, entries[0].crop, rect, 1000, 1000)).toEqual({ positionX: 0, positionY: 0 })
    const rotated = { ...entries[0].crop, rotation: 90 as const }
    expect(renderer.boothPositionDelta(entries[0].photo, rotated, rect, 1000, 220.5)).toEqual({ positionX: 0, positionY: 1 })
  })

  it.each(layouts)('exports all required %s photos at the layout dimensions in slot order', async (layout) => {
    const dimensions = renderer.getBoothLayout(layout)
    const entries = boothPhotos(dimensions.photoRects.length)
    entries.forEach((entry, index) => { entry.crop.rotation = [0, 90, 180, 270][index] as 0 | 90 | 180 | 270 })
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation(function (this: HTMLCanvasElement, callback, type) {
      expect(this.width).toBe(dimensions.width)
      expect(this.height).toBe(dimensions.height)
      callback(new Blob(['jpeg-data'], { type }))
    })
    const result = await renderer.exportPhotobooth(entries, boothSettings({ layout, finish: 'warm' }))
    expect(result.type).toBe('image/jpeg')
    const photoContexts = photoLayers()
    expect(photoContexts).toHaveLength(entries.length)
    photoContexts.forEach((context, index) => {
      expect(context.drawImage.mock.calls[0][0]).toBe(entries[index].photo.source)
      expect(context.rotate).toHaveBeenCalledWith(entries[index].crop.rotation * Math.PI / 180)
      expect(context.getImageData).toHaveBeenCalledWith(0, 0, dimensions.photoRects[index].width, dimensions.photoRects[index].height)
    })
    dimensions.photoRects.forEach((rect) => expect(contexts[0].drawImage.mock.calls.some((call) => call.length === 3 && call[1] === rect.x && call[2] === rect.y)).toBe(true))
    expect(entries.every((entry) => vi.mocked(entry.photo.dispose).mock.calls.length === 0)).toBe(true)
  })

  const frames = ['ivory', 'airmail', 'boarding', 'songket', 'midnight', 'clouds'] as const
  it.each(layouts)('keeps every frame\'s text below the photos and inside the %s print', async (layout) => {
    const dimensions = renderer.getBoothLayout(layout)
    const photoBottom = Math.max(...dimensions.photoRects.map((rect) => rect.y + rect.height))
    for (const frame of frames) {
      for (const caption of ['', 'Forever together', 'One beautiful day, so many memories, our favourite people']) {
        for (const captionFont of ['serif', 'type'] as const) {
          const contextIndex = contexts.length
          await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(), boothSettings({ layout, frame, caption, captionFont, signature: caption ? 'Faris & Hana' : '' }))
          const output = contexts[contextIndex]
          // Postmark ring letters are drawn around a translated origin, so only whole runs are positioned here.
          const footerRuns = output.textRuns.filter(run => (run.text.length > 1 || run.text === '&') && !(frame === 'boarding' && run.y < dimensions.photoRects[0].y))
          expect(footerRuns.length).toBeGreaterThanOrEqual(4)
          footerRuns.forEach((run) => {
            expect(run.y - run.fontSize).toBeGreaterThan(photoBottom)
            expect(run.y + run.fontSize * 0.3).toBeLessThan(dimensions.height)
          })
          const names = output.textRuns.filter(run => ['Aleem', '&', 'Nurulain'].includes(run.text))
          expect(names).toHaveLength(3)
          if (caption) {
            const captionRuns = output.textRuns.filter(run => caption.includes(run.text) && run.text.length > 8)
            expect(captionRuns.map(run => run.text).join(' ')).toBe(caption)
            expect(Math.max(...captionRuns.map(run => run.y))).toBeLessThan(names[0].y)
          }
          if (frame === 'boarding') expect(output.textRuns.some(run => run.text === 'AN2108')).toBe(true)
          else expect(output.textRuns.some(run => run.text === '21 AUGUST 2027  ·  SINGAPORE')).toBe(true)
        }
      }
    }
  })

  it.each(['orchid', 'jasmine', 'kraft', 'midnight'] as const)('draws the %s frame with its own artwork and the names', async frame => {
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(1), boothSettings({ layout: 'single', frame }))
    const expected = { orchid: ['/print-assets/orchid-corner.webp'], jasmine: ['/print-assets/jasmine-corner.webp'], kraft: ['/print-assets/kraft-paper.webp', '/print-assets/washi-1.webp', '/print-assets/washi-2.webp'], midnight: ['/print-assets/midnight-paper.webp'] }[frame]
    const paths = imageSources.map(source => new URL(source).pathname)
    expected.forEach(path => expect(paths).toContain(path))
    expect(textOf(contexts[0])).toEqual(expect.arrayContaining(['Aleem', 'Nurulain', '21 AUGUST 2027  ·  SINGAPORE']))
    const used = [...contexts[0].drawImage.mock.calls, ...contexts[0].createPattern.mock.calls].filter(call => expected.some(path => (call[0] as { src?: string }).src?.endsWith(path)))
    expect(used.length).toBeGreaterThan(0)
  })

  it('screens a light leak over each photograph only when chosen', async () => {
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(1), boothSettings({ layout: 'single' }))
    expect(imageSources.some(source => source.endsWith('/print-assets/light-leak.webp'))).toBe(false)
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(1), boothSettings({ layout: 'single', leak: true }))
    expect(contexts.some(context => context.drawImage.mock.calls.some(call => (call[0] as { src?: string }).src?.endsWith('/print-assets/light-leak.webp')))).toBe(true)
  })

  it('draws the film frame for strips with its frame numbers', async () => {
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(), boothSettings({ layout: 'strip', frame: 'film' }))
    expect(textOf(contexts[0])).toEqual(expect.arrayContaining(['01A', '02A', '03A', '04A', 'Aleem', 'Nurulain']))
  })

  it('adds the optional stamp, camera date imprint and serial over the print', async () => {
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(1), boothSettings({ layout: 'single', stamp: 'plane', dateStamp: true, serial: 'AN-7K2Q' }))
    const text = textOf(contexts[0])
    expect(text).toContain("'27 8 21")
    expect(text).toContain('Nº AN-7K2Q')
  })

  it('allows incomplete previews but rejects incomplete exports before reading any sources', async () => {
    const entries = boothPhotos()
    const incomplete = [entries[0], null, entries[2]]
    const canvas = document.createElement('canvas')
    await renderer.drawPhotobooth(canvas, incomplete, boothSettings())
    expect(photoLayers()).toHaveLength(2)
    expect(canvas.width).toBe(900)
    await expect(renderer.exportPhotobooth(incomplete, boothSettings())).rejects.toMatchObject({ code: 'incomplete' })
    await expect(renderer.exportPhotobooth([], boothSettings({ layout: 'single' }))).rejects.toMatchObject({ code: 'incomplete' })
    expect(HTMLCanvasElement.prototype.toBlob).not.toHaveBeenCalled()
  })

  it.each(layouts)('gives an uncaptioned %s print larger names and only the essential lines', async layout => {
    for (const caption of ['', '   \n  ']) {
      const contextIndex = contexts.length
      await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(), boothSettings({ layout, caption }))
      expect(textOf(contexts[contextIndex])).toEqual(['Aleem', 'Nurulain', '&', '21 AUGUST 2027  ·  SINGAPORE'])
    }
    const captioned = contexts.length
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(), boothSettings({ layout, caption: 'Forever together' }))
    const uncaptioned = contexts.length
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(), boothSettings({ layout, caption: '' }))
    const withCaption = contexts[captioned].textRuns.find(run => run.text === 'Aleem')!.fontSize
    const without = contexts[uncaptioned].textRuns.find(run => run.text === 'Aleem')!.fontSize
    expect(without).toBeGreaterThan(withCaption)
  })

  it.each(layouts)('centres the %s names as a group around a smaller italic gold ampersand', async layout => {
    for (const caption of ['', 'A day to remember']) {
      const contextIndex = contexts.length
      await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(), boothSettings({ layout, caption }))
      const output = contexts[contextIndex]
      const first = output.textRuns.find(run => run.text === 'Aleem')!
      const last = output.textRuns.find(run => run.text === 'Nurulain')!
      const ampersand = output.textRuns.find(run => run.text === '&')!

      expect(first.font).toMatch(/^400 /)
      expect(last.font).toBe(first.font)
      expect(first.fillStyle).toBe('#033a4e')
      expect(last.fillStyle).toBe(first.fillStyle)
      expect(ampersand.font).toMatch(/^italic 400 /)
      expect(ampersand.fillStyle).toBe('#a9834a')
      expect(ampersand.fontSize).toBeCloseTo(first.fontSize * 0.72)
      expect(ampersand.y).toBe(first.y)
      expect(last.y).toBe(first.y)
      expect(first.x + first.maxWidth / 2).toBeLessThan(ampersand.x - ampersand.maxWidth / 2)
      expect(ampersand.x + ampersand.maxWidth / 2).toBeLessThan(last.x - last.maxWidth / 2)
      const groupLeft = first.x - first.maxWidth / 2
      const groupRight = last.x + last.maxWidth / 2
      expect((groupLeft + groupRight) / 2).toBeCloseTo(renderer.getBoothLayout(layout).width / 2)
    }
  })

  it('allows a date-free draft but rejects null and legacy combined dates before exporting', async () => {
    expect(renderer.DEFAULT_BOOTH_SETTINGS.celebration).toBeNull()
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(), boothSettings({ celebration: null }))
    expect(contexts[0].textRuns.some(run => run.text.includes('AUGUST'))).toBe(false)
    for (const celebration of [null, 'both'] as const) {
      await expect(renderer.exportPhotobooth(boothPhotos(), boothSettings({ celebration } as unknown as Partial<BoothSettings>))).rejects.toMatchObject({ code: 'date' })
    }
    expect(HTMLCanvasElement.prototype.toBlob).not.toHaveBeenCalled()
  })

  it('uses the dedicated narrow cloud asset for strips and a neutral fallback if that asset fails', async () => {
    failAssets = true
    await renderer.drawPhotobooth(document.createElement('canvas'), boothPhotos(), boothSettings({ frame: 'clouds' }))
    expect(imageSources.map(source => new URL(source).pathname)).toContain('/print-assets/clouds-strip.webp')
    expect(contexts[0].fillRect).toHaveBeenCalledWith(0, 0, 900, 2700)
    expect(contexts[0].drawImage.mock.calls.some(call => call.length === 9)).toBe(false)
    expect(textOf(contexts[0])).toEqual(['Aleem', 'Nurulain', '&', '21 AUGUST 2027  ·  SINGAPORE'])
  })

  it('snapshots slot order and crops while optional assets load', async () => {
    deferAssets = true
    const entries = boothPhotos()
    const first = entries[0].photo
    const drawing = renderer.drawPhotobooth(document.createElement('canvas'), entries, boothSettings())
    entries[0].crop.rotation = 180
    entries.reverse()
    await releaseAssets()
    await drawing
    const drawn = photoLayers()
    expect(drawn[0].drawImage.mock.calls[0][0]).toBe(first.source)
    expect(drawn[0].rotate).toHaveBeenCalledWith(0)
  })

  it('never lets a delayed four-photo layout overwrite a newer single preview', async () => {
    deferAssets = true
    const canvas = document.createElement('canvas')
    const old = renderer.drawPhotobooth(canvas, boothPhotos(), boothSettings({ frame: 'clouds' }))
    const recent = renderer.drawPolaroid(canvas, photo(), settings({ caption: 'Current single' }))
    await releaseAssets()
    await recent
    await old
    expect(canvas.width).toBe(1200)
    expect(canvas.height).toBe(1500)
    expect(photoLayers()).toHaveLength(1)
    expect(contexts[0].textRuns.some((run) => run.text === 'Current single')).toBe(true)
  })
})

describe('grapheme-safe captions', () => {
  it('never splits a flag or a ZWJ emoji across caption lines', () => {
    const flag = '🇸🇬'
    const couple = '👩🏻‍❤️‍👨🏻'
    const caption = `Selamat${flag}${couple}pengantin`
    const lines = renderer.fitCaptionLines(caption, 9, (text) => renderer.graphemes(text).length)
    expect(lines).toHaveLength(2)
    expect(lines.join('')).toBe(caption)
    expect(lines.some(line => line.includes(flag))).toBe(true)
    expect(lines.some(line => line.includes(couple))).toBe(true)
    expect(renderer.graphemes(flag)).toHaveLength(1)
    expect(renderer.graphemes(couple)).toHaveLength(1)
  })
})

import type { PaperTintId, PrintFrameId, PrintRect } from '../../../shared/printTemplates'
import type { PrintFonts } from './assets'
import { cameraDateStamp, fitCaptionLines, flightCode, printDataLine, printShortDate } from './text'
import type { BoothLayoutGeometry, BoothSettings } from './types'

/** Ink and paper for one print. Navy and gold are sampled from the A&N monogram. */
export type Palette = {
  paper: string
  ink: string
  accent: string
  amp: string
  muted: string
  keyline: string
  tone: 'light' | 'dark'
}

const NAVY = '#033a4e'
const GOLD = '#c9a465'
const GOLD_DEEP = '#a9834a'
const MUTED = '#56646c'

const tints: Record<PaperTintId, Palette> = {
  ivory: { paper: '#f8f3ea', ink: NAVY, accent: GOLD, amp: GOLD_DEEP, muted: MUTED, keyline: '#033a4e18', tone: 'light' },
  blush: { paper: '#f6e9e3', ink: NAVY, accent: GOLD, amp: GOLD_DEEP, muted: '#6a5c5e', keyline: '#033a4e18', tone: 'light' },
  sage: { paper: '#e9ede3', ink: NAVY, accent: GOLD, amp: GOLD_DEEP, muted: '#56645c', keyline: '#033a4e18', tone: 'light' },
  navy: { paper: '#0b3445', ink: '#f8f3ea', accent: '#d9b472', amp: '#d9b472', muted: '#b6c4ca', keyline: '#f8f3ea30', tone: 'dark' },
  black: { paper: '#17191c', ink: '#f3eee4', accent: '#d9b472', amp: '#d9b472', muted: '#a8aaad', keyline: '#f3eee42a', tone: 'dark' },
}

export function paletteFor(frame: PrintFrameId, paper: PaperTintId): Palette {
  switch (frame) {
    case 'ivory': return tints[paper]
    case 'songket': return paper === 'navy' || paper === 'black' ? tints.navy : tints.ivory
    case 'midnight': return { paper: '#052433', ink: '#f8f3ea', accent: '#d9b472', amp: '#d9b472', muted: '#a9bcc4', keyline: '#f8f3ea38', tone: 'dark' }
    case 'film': return { paper: '#16181b', ink: '#f1ebe0', accent: '#e3a23c', amp: '#e3a23c', muted: '#9a9c9f', keyline: '#00000000', tone: 'dark' }
    case 'boarding': return { ...tints.ivory, paper: '#f6efe2' }
    case 'jasmine': return { ...tints.ivory, paper: '#f1ebdf' }
    case 'kraft': return { ...tints.ivory, paper: '#c8a982', ink: '#2c2620', muted: '#4b4036', amp: '#6b4f2c', accent: '#f3ead8', keyline: '#00000020' }
    default: return tints.ivory
  }
}

export type FrameAssets = {
  monogram: HTMLImageElement | null
  cotton: HTMLImageElement | null
  clouds: HTMLImageElement | null
  cloudsCorner: HTMLImageElement | null
  orchid: HTMLImageElement | null
  jasmine: HTMLImageElement | null
  kraft: HTMLImageElement | null
  midnight: HTMLImageElement | null
  washi: [HTMLImageElement | null, HTMLImageElement | null]
  seal: HTMLImageElement | null
  leak: HTMLImageElement | null
}

export type FrameContext = {
  ctx: CanvasRenderingContext2D
  layout: BoothLayoutGeometry
  settings: BoothSettings
  fonts: PrintFonts
  assets: FrameAssets
  palette: Palette
  /** 1 on prints 1200 px wide or more; strips scale their details down with their width. */
  unit: number
}

export const footerTop = (layout: BoothLayoutGeometry) => Math.max(...layout.photoRects.map((rect) => rect.y + rect.height))
export const frameUnit = (layout: BoothLayoutGeometry) => Math.min(1, layout.width / 1200)

// ─── Shared paper and lines ──────────────────────────────────────────────────

function fillPaper({ ctx, layout, palette, assets }: FrameContext, texture: HTMLImageElement | null = assets.cotton, textureAlpha = 0.55) {
  ctx.fillStyle = palette.paper
  ctx.fillRect(0, 0, layout.width, layout.height)
  // Multiplying a white-based paper tile gives real fibre without tinting the colour.
  if (texture && (palette.tone === 'light' || textureAlpha >= 1) && typeof ctx.createPattern === 'function') {
    const pattern = ctx.createPattern(texture, 'repeat')
    if (pattern) {
      ctx.save()
      // A full-strength texture (kraft, midnight paper) is the paper itself; a light one is fibre.
      ctx.globalCompositeOperation = textureAlpha >= 1 ? 'source-over' : 'multiply'
      ctx.globalAlpha = Math.min(1, textureAlpha)
      ctx.fillStyle = pattern
      ctx.fillRect(0, 0, layout.width, layout.height)
      ctx.restore()
    }
  }
}

function hairline({ ctx, layout, palette, unit }: FrameContext, inset = 48, alpha = '70') {
  ctx.strokeStyle = `${palette.accent}${alpha}`
  ctx.lineWidth = Math.max(1, 1.2 * unit)
  const edge = inset * unit + 0.5
  ctx.strokeRect(edge, edge, layout.width - edge * 2, layout.height - edge * 2)
}

/** A whitewashed A&N tilted into the bottom-left corner, like a faded stamp on a printed ticket. */
function monogramStamp({ ctx, layout, assets, unit }: FrameContext, nameBaseline: number) {
  const monogram = assets.monogram
  if (!monogram) return
  const inset = 48 * unit
  const box = { left: inset + 14 * unit, right: layout.width / 2 - layout.width * 0.05, top: nameBaseline + 10 * unit, bottom: layout.height - inset - 10 * unit }
  const ratio = monogram.naturalWidth / monogram.naturalHeight
  const tilt = -8 * Math.PI / 180
  const spreadWidth = ratio * Math.abs(Math.cos(tilt)) + Math.abs(Math.sin(tilt))
  const spreadHeight = ratio * Math.abs(Math.sin(tilt)) + Math.abs(Math.cos(tilt))
  const height = Math.max(0, Math.min((box.right - box.left) / spreadWidth, (box.bottom - box.top) / spreadHeight, 200 * unit))
  if (height < 28 * unit) return
  const width = height * ratio
  ctx.save()
  ctx.globalAlpha = 0.15
  ctx.translate(box.left + height * spreadWidth / 2, box.bottom - height * spreadHeight / 2)
  ctx.rotate(tilt)
  ctx.drawImage(monogram, -width / 2, -height / 2, width, height)
  ctx.restore()
}

function paperPlanePath(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const s = size / 30
  ctx.beginPath()
  ctx.moveTo(x - 14 * s, y - 7 * s)
  ctx.lineTo(x + 15 * s, y - 11 * s)
  ctx.lineTo(x + 5 * s, y + 12 * s)
  ctx.lineTo(x - 1 * s, y + 3 * s)
  ctx.lineTo(x - 14 * s, y - 7 * s)
  ctx.moveTo(x - 1 * s, y + 3 * s)
  ctx.lineTo(x + 15 * s, y - 11 * s)
}

// ─── Names, captions and data ────────────────────────────────────────────────

type TextSizes = { names: number; namesAlone: number; caption: number; data: number; signature: number }
function textSizes(layout: BoothLayoutGeometry, font: BoothSettings['captionFont']): TextSizes {
  const byLayout: Record<string, Omit<TextSizes, 'caption'> & { caption: [number, number, number] }> = {
    strip: { names: 48, namesAlone: 74, caption: [42, 54, 28], data: 22, signature: 24 },
    grid: { names: 72, namesAlone: 104, caption: [60, 76, 40], data: 30, signature: 34 },
    single: { names: 66, namesAlone: 96, caption: [54, 68, 34], data: 27, signature: 31 },
    wide: { names: 64, namesAlone: 94, caption: [54, 68, 34], data: 28, signature: 31 },
  }
  const sizes = byLayout[layout.width === 900 ? 'strip' : layout.width === 1600 ? 'grid' : layout.width === 1500 ? 'wide' : 'single']
  return { ...sizes, caption: sizes.caption[font === 'hand' ? 1 : font === 'type' ? 2 : 0] }
}

const scaled = (sizes: TextSizes, factor: number): TextSizes => factor >= 1 ? sizes : {
  names: sizes.names * factor, namesAlone: sizes.namesAlone * factor, caption: sizes.caption * factor, data: sizes.data * factor, signature: sizes.signature * factor,
}

type NamesRun = { width: number; draw: (x: number, y: number, align: 'center' | 'left') => void }
function namesRun(fc: FrameContext, size: number): NamesRun {
  const { ctx, fonts, palette } = fc
  ctx.font = `400 ${size}px ${fonts.serif}`
  const firstWidth = ctx.measureText('Aleem').width
  const lastWidth = ctx.measureText('Nurulain').width
  ctx.font = `italic 400 ${size * 0.72}px ${fonts.italic}`
  const ampWidth = ctx.measureText('&').width
  const gap = size * 0.19
  const width = firstWidth + ampWidth + lastWidth + gap * 2
  return {
    width,
    draw(x, y, align) {
      // Measure the three runs together so the italic gold ampersand never shifts the names off centre.
      const start = align === 'center' ? x - width / 2 : x
      ctx.textAlign = 'center'
      ctx.textBaseline = 'alphabetic'
      ctx.font = `400 ${size}px ${fonts.serif}`
      ctx.fillStyle = palette.ink
      ctx.fillText('Aleem', start + firstWidth / 2, y, firstWidth)
      ctx.fillText('Nurulain', start + firstWidth + gap * 2 + ampWidth + lastWidth / 2, y, lastWidth)
      ctx.font = `italic 400 ${size * 0.72}px ${fonts.italic}`
      ctx.fillStyle = palette.amp
      ctx.fillText('&', start + firstWidth + gap + ampWidth / 2, y, ampWidth)
    },
  }
}

/** Fits the caption in one or two lines, shrinking only as far as legibility allows. */
function captionLines(fc: FrameContext, maxWidth: number, startSize: number) {
  const { ctx, fonts, settings } = fc
  const caption = settings.caption.trim()
  if (!caption) return { lines: [] as string[], size: startSize }
  let size = startSize
  let fallback: { lines: string[]; size: number } | null = null
  while (size >= startSize * 0.5) {
    ctx.font = `${fonts.captionItalic ? 'italic ' : ''}400 ${size}px ${fonts.caption}`
    const lines = fitCaptionLines(caption, maxWidth, (text) => ctx.measureText(text).width)
    // Prefer a slightly smaller caption over breaking a word in the middle.
    const wholeWords = lines.length === 1 || (lines.length === 2 && `${lines[0]} ${lines[1]}` === caption)
    if (lines.length && wholeWords) return { lines, size }
    if (lines.length && !fallback) fallback = { lines, size }
    if (fallback && size < fallback.size * 0.8) break
    size -= 2
  }
  return fallback ?? { lines: [caption], size }
}

function drawCaption(fc: FrameContext, lines: string[], size: number, x: number, firstBaseline: number, align: 'center' | 'left', maxWidth: number) {
  const { ctx, fonts, settings, palette } = fc
  ctx.font = `${fonts.captionItalic ? 'italic ' : ''}400 ${size}px ${fonts.caption}`
  ctx.fillStyle = palette.ink
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  const lineHeight = size * (settings.captionFont === 'hand' ? 1.02 : 1.12)
  lines.forEach((line, index) => {
    const y = firstBaseline + index * lineHeight
    if (settings.captionFont === 'hand') {
      // Written by hand, so the line sits at a slight, natural angle.
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(-1.4 * Math.PI / 180)
      ctx.fillText(line, 0, 0, maxWidth)
      ctx.restore()
    } else ctx.fillText(line, x, y, maxWidth)
  })
  return lineHeight
}

function drawData(fc: FrameContext, text: string, x: number, y: number, size: number, align: 'center' | 'left' | 'right', color = fc.palette.ink, maxWidth = fc.layout.width * 0.8) {
  const { ctx, fonts } = fc
  ctx.font = `500 ${size}px ${fonts.mono}`
  ctx.fillStyle = color
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(text, x, y, maxWidth)
}

function signatureText(settings: BoothSettings) {
  const name = settings.signature.trim()
  return name ? `— ${name}` : ''
}

/**
 * The standard bottom margin, in order of importance: the guest's words, then the couple's
 * names, then one line of data. The stack is centred in the space below the photographs.
 */
function standardFooter(fc: FrameContext, options: { watermark?: boolean; topOffset?: number } = {}) {
  const { ctx, layout, settings, palette, unit } = fc
  const inset = 48 * unit
  const top = footerTop(layout) + (options.topOffset ?? 0)
  const bottom = layout.height - inset - 14 * unit
  const center = layout.width / 2
  const textWidth = layout.width * 0.8
  const signature = signatureText(settings)
  const plan = (sizes: TextSizes) => {
    const caption = captionLines(fc, textWidth, sizes.caption)
    const hasCaption = caption.lines.length > 0
    const nameSize = hasCaption || signature ? sizes.names : sizes.namesAlone
    const captionHeight = hasCaption ? caption.size * 1.12 * caption.lines.length : 0
    const signatureHeight = signature ? sizes.signature * 1.4 : 0
    const dividerHeight = hasCaption || signature ? 30 * unit : 0
    const nameHeight = nameSize * 1.05
    const dataHeight = settings.celebration ? sizes.data * 1.9 : 0
    return { sizes, caption, hasCaption, nameSize, captionHeight, signatureHeight, dividerHeight, nameHeight, total: captionHeight + signatureHeight + dividerHeight + nameHeight + dataHeight }
  }
  // A long caption with a signature on a short margin shrinks everything together, never overflowing.
  const available = bottom - top - 24 * unit
  let layoutPlan = plan(textSizes(layout, settings.captionFont))
  if (layoutPlan.total > available) layoutPlan = plan(scaled(layoutPlan.sizes, Math.max(0.6, available / layoutPlan.total)))
  const { sizes, caption, hasCaption, nameSize, captionHeight, signatureHeight, dividerHeight, nameHeight, total } = layoutPlan
  const names = namesRun(fc, nameSize)
  let y = top + Math.max(12 * unit, (bottom - top - total) / 2)

  if (hasCaption) {
    drawCaption(fc, caption.lines, caption.size, center, y + caption.size * 0.85, 'center', textWidth)
    y += captionHeight
  }
  if (signature) {
    ctx.font = `italic 400 ${sizes.signature}px ${fc.fonts.italic}`
    ctx.fillStyle = palette.muted
    ctx.textAlign = 'center'
    ctx.fillText(signature, center, y + sizes.signature * 1.05, textWidth)
    y += signatureHeight
  }
  if (dividerHeight) {
    // A short gold rule with a folded plane separates the guest's words from the printed names.
    const divider = y + dividerHeight * 0.45
    ctx.strokeStyle = palette.accent
    ctx.lineWidth = 1.5 * unit
    ctx.beginPath()
    ctx.moveTo(layout.width * 0.3, divider)
    ctx.lineTo(center - 26 * unit, divider)
    ctx.moveTo(center + 26 * unit, divider)
    ctx.lineTo(layout.width * 0.7, divider)
    ctx.stroke()
    paperPlanePath(ctx, center, divider, 26 * unit)
    ctx.stroke()
    y += dividerHeight
  }
  const nameBaseline = y + nameSize * 0.82
  names.draw(center, nameBaseline, 'center')
  y += nameHeight
  if (settings.celebration) drawData(fc, printDataLine(settings.celebration, settings.locale), center, y + sizes.data * 1.35, sizes.data, 'center', palette.tone === 'dark' ? palette.accent : palette.ink)
  if (options.watermark !== false && palette.tone === 'light') monogramStamp(fc, nameBaseline)
}

// ─── Frames ──────────────────────────────────────────────────────────────────

function airmailBorder({ ctx, layout, unit }: FrameContext) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(18 * unit, 18 * unit, layout.width - 36 * unit, layout.height - 36 * unit)
  ctx.rect(37 * unit, 37 * unit, layout.width - 74 * unit, layout.height - 74 * unit)
  ctx.clip('evenodd')
  ctx.lineWidth = 25 * unit
  for (let index = -Math.ceil(layout.height / (60 * unit)); index < Math.ceil(layout.width / (60 * unit)); index += 1) {
    ctx.strokeStyle = index % 2 === 0 ? NAVY : GOLD
    ctx.beginPath()
    ctx.moveTo(index * 60 * unit, 0)
    ctx.lineTo(index * 60 * unit + layout.height, layout.height)
    ctx.stroke()
  }
  ctx.restore()
}

/** A circular cancellation mark with its date around the ring and wavy lines to its left. */
function postmark(fc: FrameContext, cx: number, cy: number, radius: number) {
  const { ctx, settings, fonts } = fc
  const ink = '#2f5a78'
  ctx.save()
  ctx.globalAlpha = 0.85
  ctx.strokeStyle = ink
  ctx.lineWidth = Math.max(1.5, radius * 0.035)
  ctx.beginPath()
  ctx.arc(cx, cy, radius, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(cx, cy, radius * 0.68, 0, Math.PI * 2)
  ctx.stroke()
  const ring = `${settings.locale === 'ms' ? 'SINGAPURA' : 'SINGAPORE'} · ${settings.celebration ? printShortDate(settings.celebration, settings.locale) : '2027'} · `
  ctx.font = `500 ${radius * 0.2}px ${fonts.mono}`
  ctx.fillStyle = ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const characters = Array.from(ring)
  characters.forEach((character, index) => {
    const angle = -Math.PI / 2 + (index / characters.length) * Math.PI * 2
    ctx.save()
    ctx.translate(cx + Math.cos(angle) * radius * 0.84, cy + Math.sin(angle) * radius * 0.84)
    ctx.rotate(angle + Math.PI / 2)
    ctx.fillText(character, 0, 0)
    ctx.restore()
  })
  paperPlanePath(ctx, cx, cy, radius * 0.7)
  ctx.stroke()
  // Wavy cancellation lines.
  for (let line = -1; line <= 1; line += 1) {
    ctx.beginPath()
    const y = cy + line * radius * 0.32
    for (let step = 0; step <= 24; step += 1) {
      const x = cx - radius * 1.1 - step * radius * 0.11
      const wave = Math.sin(step * 0.9) * radius * 0.07
      if (step === 0) ctx.moveTo(x, y + wave)
      else ctx.lineTo(x, y + wave)
    }
    ctx.stroke()
  }
  ctx.restore()
}

/** A postcard: the guest's words written on the left, a Singapore postmark on the right. */
function airmailFooter(fc: FrameContext) {
  const { layout, settings, unit } = fc
  const top = footerTop(layout)
  const bottom = layout.height - 60 * unit
  const left = 80 * unit
  const radius = Math.min((bottom - top) * 0.3, layout.width * 0.1)
  const textWidth = layout.width - left - radius * 2.6 - 80 * unit
  const signature = signatureText(settings)
  const plan = (current: TextSizes) => {
    const caption = captionLines(fc, textWidth, current.caption)
    const nameSize = caption.lines.length || signature ? current.names * 0.92 : current.namesAlone * 0.8
    const captionHeight = caption.lines.length ? caption.size * 1.12 * caption.lines.length : 0
    const signatureHeight = signature ? current.signature * 1.4 : 0
    return { sizes: current, caption, nameSize, captionHeight, signatureHeight, total: captionHeight + signatureHeight + nameSize * 1.05 + (settings.celebration ? current.data * 1.9 : 0) }
  }
  let fitted = plan(textSizes(layout, settings.captionFont))
  const available = bottom - top - 24 * unit
  if (fitted.total > available) fitted = plan(scaled(fitted.sizes, Math.max(0.6, available / fitted.total)))
  const { sizes, caption, nameSize, captionHeight, signatureHeight, total } = fitted
  const names = namesRun(fc, nameSize)
  let y = top + Math.max(20 * unit, (bottom - top - total) / 2)
  if (caption.lines.length) { drawCaption(fc, caption.lines, caption.size, left, y + caption.size * 0.85, 'left', textWidth); y += captionHeight }
  if (signature) {
    fc.ctx.font = `italic 400 ${sizes.signature}px ${fc.fonts.italic}`
    fc.ctx.fillStyle = fc.palette.muted
    fc.ctx.textAlign = 'left'
    fc.ctx.fillText(signature, left, y + sizes.signature * 1.05, textWidth)
    y += signatureHeight
  }
  names.draw(left, y + nameSize * 0.82, 'left')
  y += nameSize * 1.05
  if (settings.celebration) drawData(fc, printDataLine(settings.celebration, settings.locale), left, y + sizes.data * 1.35, sizes.data, 'left', fc.palette.ink, textWidth)
  postmark(fc, layout.width - 80 * unit - radius * 1.05, (top + bottom) / 2, radius)
}

/** A ticket stub below a perforation: passenger, flight and date, plus a decorative barcode. */
function boardingFooter(fc: FrameContext) {
  const { ctx, layout, settings, palette, unit, fonts } = fc
  const sizes = textSizes(layout, settings.captionFont)
  const top = footerTop(layout) + 18 * unit
  const bottom = layout.height - 26 * unit
  // Perforation with die-cut notches.
  ctx.save()
  ctx.strokeStyle = `${palette.ink}55`
  ctx.lineWidth = 2 * unit
  ctx.setLineDash?.([10 * unit, 9 * unit])
  ctx.beginPath()
  ctx.moveTo(30 * unit, top)
  ctx.lineTo(layout.width - 30 * unit, top)
  ctx.stroke()
  ctx.setLineDash?.([])
  ctx.fillStyle = '#e7dfcf'
  for (const x of [0, layout.width]) { ctx.beginPath(); ctx.arc(x, top, 22 * unit, 0, Math.PI * 2); ctx.fill() }
  ctx.restore()

  const left = 70 * unit
  const right = layout.width - 70 * unit
  const barcodeHeight = 34 * unit
  const plan = (current: TextSizes) => {
    const caption = captionLines(fc, right - left, current.caption * 0.92)
    const nameSize = caption.lines.length ? current.names * 0.9 : current.names * 1.15
    const labelSize = Math.max(12, current.data * 0.62)
    const valueSize = current.data * 1.05
    const fieldsHeight = labelSize * 1.5 + valueSize * 1.4
    const captionHeight = caption.lines.length ? caption.size * 1.1 * caption.lines.length : 0
    return { caption, nameSize, labelSize, valueSize, fieldsHeight, captionHeight, total: captionHeight + nameSize * 1.1 + fieldsHeight + barcodeHeight + 26 * unit }
  }
  let fitted = plan(sizes)
  const available = bottom - top - 24 * unit
  if (fitted.total > available) fitted = plan(scaled(sizes, Math.max(0.6, available / fitted.total)))
  const { caption, nameSize, labelSize, valueSize, fieldsHeight, captionHeight, total } = fitted
  const names = namesRun(fc, nameSize)
  let y = top + Math.max(16 * unit, (bottom - top - total) / 2)
  if (caption.lines.length) { drawCaption(fc, caption.lines, caption.size, left, y + caption.size * 0.85, 'left', right - left); y += captionHeight }
  names.draw(left, y + nameSize * 0.85, 'left')
  y += nameSize * 1.1
  const ms = settings.locale === 'ms'
  const passenger = settings.signature.trim().toUpperCase() || (ms ? 'TETAMU ISTIMEWA' : 'GUEST OF HONOUR')
  const fields: [string, string][] = [
    [ms ? 'PENUMPANG' : 'PASSENGER', passenger],
    [ms ? 'PENERBANGAN' : 'FLIGHT', settings.celebration ? flightCode(settings.celebration) : 'AN2108'],
    [ms ? 'TARIKH' : 'DATE', settings.celebration ? printShortDate(settings.celebration, settings.locale) : '2027'],
  ]
  const columns = [left, left + (right - left) * 0.48, left + (right - left) * 0.75]
  fields.forEach(([label, value], index) => {
    const maxWidth = (index === 0 ? columns[1] - columns[0] : index === 1 ? columns[2] - columns[1] : right - columns[2]) - 14 * unit
    drawData(fc, label, columns[index], y + labelSize, labelSize, 'left', palette.muted, maxWidth)
    ctx.font = `500 ${valueSize}px ${fonts.mono}`
    ctx.fillStyle = palette.ink
    ctx.textAlign = 'left'
    ctx.fillText(value, columns[index], y + labelSize * 1.5 + valueSize, maxWidth)
  })
  y += fieldsHeight + 18 * unit
  // Decorative barcode, derived from the print's serial so every ticket differs.
  const seed = Array.from(settings.serial || 'AN2108').reduce((sum, character) => sum * 31 + character.charCodeAt(0), 7) >>> 0
  let state = seed
  let x = left
  ctx.fillStyle = palette.ink
  while (x < right) {
    state = (state * 1103515245 + 12345) >>> 0
    const bar = (1 + (state >>> 28) % 3) * 2 * unit
    ctx.fillRect(x, y, bar, barcodeHeight)
    x += bar + (2 + (state >>> 24) % 3) * 2 * unit
  }
}

function boardingHeader(fc: FrameContext) {
  const { layout, settings, unit, palette } = fc
  const margin = layout.photoRects[0].y
  const size = Math.min(20, margin * 0.34)
  const route = settings.locale === 'ms' ? 'SIN → SELAMANYA' : 'SIN → FOREVER'
  const label = `${settings.locale === 'ms' ? 'PAS MASUK' : 'BOARDING PASS'}  ·  ${settings.celebration ? flightCode(settings.celebration) : 'AN2108'}  ·  ${route}`
  drawData(fc, label, layout.width / 2, margin / 2 + size * 0.38, size * Math.max(0.8, unit), 'center', palette.muted, layout.width - 80 * unit)
}

/** The pucuk rebung motif from the invitation, repeated as a fine gold band. */
function songketBand({ ctx, palette }: FrameContext, left: number, right: number, baseline: number, height: number, flip = false) {
  const scale = height / 16
  const tile = 28 * scale
  const count = Math.max(1, Math.floor((right - left) / tile))
  const start = left + (right - left - count * tile) / 2
  ctx.save()
  ctx.translate(0, baseline)
  if (flip) ctx.scale(1, -1)
  ctx.strokeStyle = palette.accent
  ctx.lineWidth = Math.max(1, 0.9 * scale)
  ctx.beginPath()
  ctx.moveTo(start, -0.5 * scale)
  ctx.lineTo(start + count * tile, -0.5 * scale)
  ctx.stroke()
  for (let index = 0; index < count; index += 1) {
    const x = start + index * tile
    for (const peak of [7, 21]) {
      ctx.beginPath()
      ctx.moveTo(x + (peak - 5) * scale, -0.5 * scale)
      ctx.lineTo(x + peak * scale, -13 * scale)
      ctx.lineTo(x + (peak + 5) * scale, -0.5 * scale)
      ctx.stroke()
      ctx.save()
      ctx.globalAlpha = 0.7
      ctx.beginPath()
      ctx.moveTo(x + (peak - 2.4) * scale, -0.5 * scale)
      ctx.lineTo(x + peak * scale, -6.7 * scale)
      ctx.lineTo(x + (peak + 2.4) * scale, -0.5 * scale)
      ctx.stroke()
      ctx.restore()
    }
    ctx.fillStyle = palette.accent
    ctx.beginPath()
    ctx.arc(x + 14 * scale, -4 * scale, Math.max(0.8, 0.9 * scale), 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function stars({ ctx, layout, unit }: FrameContext, top: number) {
  let state = 2208
  ctx.save()
  ctx.fillStyle = '#f8f3ea'
  for (let index = 0; index < 46; index += 1) {
    state = (state * 1664525 + 1013904223) >>> 0
    const x = (state >>> 8) % layout.width
    state = (state * 1664525 + 1013904223) >>> 0
    const y = top + ((state >>> 8) % Math.max(1, layout.height - top))
    state = (state * 1664525 + 1013904223) >>> 0
    ctx.globalAlpha = 0.12 + ((state >>> 24) / 255) * 0.3
    ctx.beginPath()
    ctx.arc(x, y, (0.8 + ((state >>> 20) % 3) * 0.5) * unit, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
}

function sprockets({ ctx, layout, unit }: FrameContext) {
  const holeWidth = 30 * unit
  const holeHeight = 42 * unit
  const pitch = 78 * unit
  ctx.save()
  ctx.fillStyle = '#e9e2d3'
  for (let y = 26 * unit; y < layout.height - holeHeight; y += pitch) {
    for (const x of [22 * unit, layout.width - 22 * unit - holeWidth]) {
      ctx.beginPath()
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, holeWidth, holeHeight, 6 * unit)
      else ctx.rect(x, y, holeWidth, holeHeight)
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Painted under the photographs. */
export function paintFrameBackground(frame: PrintFrameId, fc: FrameContext) {
  const { ctx, layout, assets, unit } = fc
  switch (frame) {
    case 'airmail':
      fillPaper(fc)
      airmailBorder(fc)
      hairline(fc)
      return
    case 'boarding':
      fillPaper(fc)
      boardingHeader(fc)
      return
    case 'songket': {
      fillPaper(fc)
      hairline(fc, 30, 'cc')
      hairline(fc, 40, '70')
      return
    }
    case 'midnight': {
      fillPaper(fc, assets.midnight, 1)
      stars(fc, 0)
      hairline(fc, 44, 'a0')
      return
    }
    case 'film':
      fillPaper(fc)
      sprockets(fc)
      return
    case 'clouds': {
      fillPaper(fc)
      if (assets.clouds) {
        drawCover(ctx, assets.clouds, 0, 0, layout.width, layout.height)
        // Keep the caption legible without covering the decorative outer margins.
        const top = footerTop(layout)
        const wash = ctx.createLinearGradient(0, top, 0, layout.height)
        wash.addColorStop(0, '#f8f3ea20')
        wash.addColorStop(0.45, '#f8f3eab8')
        wash.addColorStop(1, '#f8f3ea70')
        ctx.fillStyle = wash
        ctx.fillRect(60 * unit, top, layout.width - 120 * unit, layout.height - top)
      }
      hairline(fc)
      return
    }
    case 'orchid':
    case 'jasmine':
      fillPaper(fc)
      hairline(fc, 40)
      return
    case 'kraft':
      fillPaper(fc, assets.kraft, 1)
      // Each photograph is mounted on a white border, like a print taped into a scrapbook.
      ctx.fillStyle = '#fbf8f1'
      layout.photoRects.forEach(rect => ctx.fillRect(rect.x - 12 * unit, rect.y - 12 * unit, rect.width + 24 * unit, rect.height + 24 * unit))
      return
    default:
      fillPaper(fc)
      hairline(fc)
  }
}

/** Painted over the photographs, before the footer text. */
export function paintFrameOverlay(frame: PrintFrameId, fc: FrameContext) {
  const { ctx, layout, unit, palette, fonts } = fc
  if (frame === 'songket') {
    const below = footerTop(layout) + 30 * unit
    songketBand(fc, 70 * unit, layout.width - 70 * unit, below, 22 * unit)
    songketBand(fc, 70 * unit, layout.width - 70 * unit, layout.height - 52 * unit, 16 * unit, true)
  }
  if (frame === 'film') {
    ctx.save()
    ctx.font = `500 ${18 * unit + 4}px ${fonts.mono}`
    ctx.fillStyle = palette.accent
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    layout.photoRects.forEach((rect, index) => ctx.fillText(`${String(index + 1).padStart(2, '0')}A`, rect.x, rect.y - 8 * unit))
    ctx.restore()
  }
  if (frame === 'kraft') {
    // Strips of washi tape hold each photograph to the kraft card.
    const [first, second] = fc.assets.washi
    layout.photoRects.forEach((rect, index) => {
      const tape = index % 2 ? second ?? first : first ?? second
      if (!tape) return
      const width = Math.min(220 * unit, rect.width * 0.34)
      const height = width * tape.naturalHeight / tape.naturalWidth
      for (const [x, turn] of [[rect.x + rect.width * 0.1, -0.34], [rect.x + rect.width * 0.9, 0.3]] as const) {
        ctx.save()
        ctx.globalAlpha = 0.92
        ctx.translate(x, rect.y)
        ctx.rotate(turn)
        ctx.drawImage(tape, -width / 2, -height / 2, width, height)
        ctx.restore()
      }
    })
  }
  if (frame === 'clouds' && fc.assets.cloudsCorner) {
    // A paper plane gliding through watercolour cloud, over the top corner of the print.
    const art = fc.assets.cloudsCorner
    const width = layout.width * (layout.width < 1000 ? 0.5 : 0.36)
    drawArt(ctx, art, layout.width - width - 8 * unit, 6 * unit, width)
  }
  if (frame === 'orchid' && fc.assets.orchid) {
    // Singapore's Vanda Miss Joaquim spills over the top corner of the first photograph.
    const width = layout.width * (layout.width < 1000 ? 0.66 : 0.5)
    drawArt(ctx, fc.assets.orchid, 4 * unit, 4 * unit, width)
  }
  if (frame === 'jasmine' && fc.assets.jasmine) {
    // Two sprigs of melur rise from the bottom corners, framing the names.
    const art = fc.assets.jasmine
    const height = Math.min((layout.height - footerTop(layout)) * 1.05, layout.width * 0.4)
    const width = height * art.naturalWidth / art.naturalHeight
    drawArt(ctx, art, 6 * unit, layout.height - height - 6 * unit, width)
    ctx.save()
    ctx.translate(layout.width, 0)
    ctx.scale(-1, 1)
    drawArt(ctx, art, 6 * unit, layout.height - height - 6 * unit, width)
    ctx.restore()
  }
}

export function paintFrameFooter(frame: PrintFrameId, fc: FrameContext) {
  if (frame === 'airmail') airmailFooter(fc)
  else if (frame === 'boarding') boardingFooter(fc)
  else if (frame === 'songket') standardFooter(fc, { topOffset: 34 * fc.unit, watermark: false })
  else standardFooter(fc, { watermark: frame !== 'film' })
}

/** The photo window: a soft inner shadow makes the picture sit into the paper. */
export function paintAperture(ctx: CanvasRenderingContext2D, rect: PrintRect, palette: Palette, unit: number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(rect.x, rect.y, rect.width, rect.height)
  ctx.clip()
  ctx.shadowColor = palette.tone === 'dark' ? '#000000a0' : '#0a223055'
  ctx.shadowBlur = 10 * unit
  ctx.shadowOffsetY = 2 * unit
  ctx.lineWidth = 12 * unit
  ctx.strokeStyle = palette.tone === 'dark' ? '#000000' : '#0a2230'
  ctx.globalAlpha = 0.4
  ctx.strokeRect(rect.x - 6 * unit, rect.y - 6 * unit, rect.width + 12 * unit, rect.height + 12 * unit)
  ctx.restore()
  ctx.strokeStyle = palette.keyline
  ctx.lineWidth = 1
  ctx.strokeRect(rect.x + 0.5, rect.y + 0.5, rect.width - 1, rect.height - 1)
}

// ─── Stamps, date stamp and serial ───────────────────────────────────────────

function heart(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath()
  ctx.moveTo(x, y + size * 0.3)
  ctx.bezierCurveTo(x, y, x - size * 0.5, y, x - size * 0.5, y + size * 0.3)
  ctx.bezierCurveTo(x - size * 0.5, y + size * 0.6, x, y + size * 0.78, x, y + size)
  ctx.bezierCurveTo(x, y + size * 0.78, x + size * 0.5, y + size * 0.6, x + size * 0.5, y + size * 0.3)
  ctx.bezierCurveTo(x + size * 0.5, y, x, y, x, y + size * 0.3)
}

function waxSeal(fc: FrameContext, cx: number, cy: number, radius: number) {
  const { ctx, assets } = fc
  ctx.save()
  if (assets.seal) {
    ctx.drawImage(assets.seal, cx - radius * 1.1, cy - radius * 1.1, radius * 2.2, radius * 2.2)
  } else {
    // A procedural seal: an irregular gold disc with a raised rim.
    ctx.beginPath()
    for (let step = 0; step <= 36; step += 1) {
      const angle = (step / 36) * Math.PI * 2
      const wobble = radius * (1 + Math.sin(step * 2.7) * 0.05 + Math.cos(step * 1.3) * 0.04)
      const x = cx + Math.cos(angle) * wobble
      const y = cy + Math.sin(angle) * wobble
      if (step === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    const gradient = typeof ctx.createRadialGradient === 'function' ? ctx.createRadialGradient(cx - radius * 0.3, cy - radius * 0.3, radius * 0.1, cx, cy, radius) : null
    if (gradient) { gradient.addColorStop(0, '#e7c98c'); gradient.addColorStop(1, '#a37c3f') }
    ctx.fillStyle = gradient ?? '#c9a465'
    ctx.fill()
    ctx.strokeStyle = '#8a6831'
    ctx.lineWidth = Math.max(1, radius * 0.05)
    ctx.beginPath()
    ctx.arc(cx, cy, radius * 0.72, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.restore()
  const monogram = assets.monogram
  if (monogram) {
    const width = radius * 1.05
    const height = width * monogram.naturalHeight / monogram.naturalWidth
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.globalAlpha = 0.7
    ctx.drawImage(monogram, cx - width / 2, cy - height / 2, width, height)
    ctx.restore()
  }
}

/** Decorations that sit over the photographs: a corner stamp, the camera date stamp and the serial. */
export function paintFinishingTouches(fc: FrameContext) {
  const { ctx, layout, settings, unit, palette, fonts } = fc
  const first = layout.photoRects[0]
  const last = layout.photoRects[layout.photoRects.length - 1]
  const radius = Math.min(first.width, first.height) * 0.11
  const cx = first.x + first.width - radius * 0.9
  const cy = first.y + radius * 0.9
  switch (settings.stamp) {
    case 'plane':
      ctx.save()
      ctx.fillStyle = '#fffdf8'
      ctx.strokeStyle = GOLD_DEEP
      ctx.lineWidth = Math.max(1.5, radius * 0.06)
      paperPlanePath(ctx, cx, cy, radius * 1.6)
      ctx.fill()
      ctx.stroke()
      ctx.restore()
      break
    case 'hearts':
      ctx.save()
      ctx.fillStyle = '#c4626a'
      heart(ctx, cx - radius * 0.35, cy - radius * 0.55, radius * 0.95)
      ctx.fill()
      ctx.fillStyle = '#e7b6a8'
      heart(ctx, cx + radius * 0.45, cy - radius * 0.2, radius * 0.7)
      ctx.fill()
      ctx.restore()
      break
    case 'postmark':
      postmark(fc, cx - radius * 0.2, cy + radius * 0.1, radius)
      break
    case 'seal':
      waxSeal(fc, cx, cy, radius)
      break
    default:
      break
  }
  if (settings.dateStamp && settings.celebration) {
    // The orange camera date imprint in the corner of the last photograph.
    const size = Math.max(16, last.height * 0.048)
    ctx.save()
    ctx.font = `500 ${size}px ${fonts.mono}`
    ctx.textAlign = 'right'
    ctx.textBaseline = 'alphabetic'
    ctx.shadowColor = '#ff7a1a'
    ctx.shadowBlur = size * 0.35
    ctx.fillStyle = '#ffa24a'
    ctx.fillText(cameraDateStamp(settings.celebration), last.x + last.width - size * 0.7, last.y + last.height - size * 0.6)
    ctx.restore()
  }
  if (settings.serial) {
    const size = Math.max(12, 15 * unit)
    drawData(fc, `Nº ${settings.serial}`, layout.width - 60 * unit, layout.height - 22 * unit, size, 'right', palette.muted, layout.width * 0.4)
  }
}

// ─── Image helpers ───────────────────────────────────────────────────────────

export function drawCover(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight)
  const sourceWidth = width / scale
  const sourceHeight = height / scale
  ctx.drawImage(image, (image.naturalWidth - sourceWidth) / 2, (image.naturalHeight - sourceHeight) / 2, sourceWidth, sourceHeight, x, y, width, height)
}

/** Ornaments are cut out with real transparency, so they sit cleanly over paper or photographs. */
function drawArt(ctx: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number) {
  ctx.drawImage(image, x, y, width, width * image.naturalHeight / image.naturalWidth)
}

/** A warm light leak screened across a photograph, brightest at its right edge. */
export function paintLightLeak(ctx: CanvasRenderingContext2D, leak: HTMLImageElement, rect: PrintRect, index: number) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(rect.x, rect.y, rect.width, rect.height)
  ctx.clip()
  ctx.globalCompositeOperation = 'screen'
  ctx.globalAlpha = 0.7
  const mirror = index % 2 === 1
  if (mirror) { ctx.translate(rect.x * 2 + rect.width, 0); ctx.scale(-1, 1) }
  ctx.drawImage(leak, rect.x + rect.width * 0.35, rect.y, rect.width * 0.65, rect.height)
  ctx.restore()
}

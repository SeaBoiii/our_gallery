/**
 * The social preview card (WhatsApp, Telegram and other link previews), drawn with the
 * site's own fonts and artwork so it matches the gallery exactly. 1200 × 630, date-free:
 * the visible wedding day changes, but a shared link's preview is cached for a long time.
 */
export const OG_WIDTH = 1200
export const OG_HEIGHT = 630

const NAVY = '#033a4e'
const GOLD = '#c9a465'
const GOLD_DEEP = '#a9834a'
const GOLD_TEXT = '#7f5f2c'
const IVORY = '#f8f3ea'
const SERIF = '"Instrument Serif", Georgia, serif'
const MONO = '"IBM Plex Mono", ui-monospace, monospace'
const SANS = '"Instrument Sans Variable", system-ui, sans-serif'

function image(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image()
    element.onload = () => resolve(element)
    element.onerror = () => reject(new Error(`Could not load ${src}`))
    element.src = src
  })
}

function cover(ctx: CanvasRenderingContext2D, img: HTMLImageElement, x: number, y: number, width: number, height: number, focusX = 0.5) {
  const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight)
  const sw = width / scale
  const sh = height / scale
  ctx.drawImage(img, (img.naturalWidth - sw) * focusX, (img.naturalHeight - sh) / 2, sw, sh, x, y, width, height)
}

export async function drawOgCard(canvas: HTMLCanvasElement) {
  await Promise.all([
    document.fonts.load(`400 80px ${SERIF}`), document.fonts.load(`italic 400 80px ${SERIF}`),
    document.fonts.load(`500 20px ${MONO}`), document.fonts.load(`600 20px ${SANS}`),
  ])
  const [sky, cotton, monogram, ...poses] = await Promise.all([
    image('/journal-sky.webp'), image('/textures/cotton-paper-512.webp'), image('/monogram.png'),
    ...[1, 2, 3, 4].map(pose => image(`/print-assets/booth-pose-${pose}.webp`)),
  ])
  canvas.width = OG_WIDTH
  canvas.height = OG_HEIGHT
  const ctx = canvas.getContext('2d')!
  const split = 690

  // Stationery on the left, golden-hour sky on the right.
  ctx.fillStyle = IVORY
  ctx.fillRect(0, 0, OG_WIDTH, OG_HEIGHT)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.globalAlpha = 0.6
  ctx.fillStyle = ctx.createPattern(cotton, 'repeat')!
  ctx.fillRect(0, 0, split, OG_HEIGHT)
  ctx.restore()
  cover(ctx, sky, split, 0, OG_WIDTH - split, OG_HEIGHT, 0.62)
  const wash = ctx.createLinearGradient(split, 0, OG_WIDTH, 0)
  wash.addColorStop(0, '#f8f3ea55')
  wash.addColorStop(0.35, '#f8f3ea00')
  ctx.fillStyle = wash
  ctx.fillRect(split, 0, OG_WIDTH - split, OG_HEIGHT)
  ctx.fillStyle = GOLD
  ctx.fillRect(split - 1, 0, 2, OG_HEIGHT)

  // A booth strip of the four poses, taped at a tilt over the sky.
  const stripWidth = 172
  const shot = stripWidth - 24
  const shotHeight = shot * 0.75
  const stripHeight = 12 + 4 * (shotHeight + 8) + 46
  ctx.save()
  ctx.translate(split + 255, 312)
  ctx.rotate(6 * Math.PI / 180)
  ctx.shadowColor = '#0a223066'
  ctx.shadowBlur = 34
  ctx.shadowOffsetY = 16
  ctx.fillStyle = '#fffdf8'
  ctx.fillRect(-stripWidth / 2, -stripHeight / 2, stripWidth, stripHeight)
  ctx.shadowColor = 'transparent'
  poses.forEach((pose, index) => cover(ctx, pose, -shot / 2, -stripHeight / 2 + 12 + index * (shotHeight + 8), shot, shotHeight))
  ctx.font = `400 26px ${SERIF}`
  ctx.textAlign = 'center'
  ctx.fillStyle = NAVY
  ctx.fillText('A', -16, stripHeight / 2 - 15)
  ctx.fillText('N', 16, stripHeight / 2 - 15)
  ctx.font = `italic 400 20px ${SERIF}`
  ctx.fillStyle = GOLD_DEEP
  ctx.fillText('&', 0, stripHeight / 2 - 15)
  ctx.globalAlpha = 0.85
  ctx.fillStyle = '#ead3a2'
  ctx.fillRect(-46, -stripHeight / 2 - 14, 92, 26)
  ctx.restore()

  // Words, in the order a guest should read them.
  const left = 76
  const monogramWidth = 92
  ctx.drawImage(monogram, left - 6, 56, monogramWidth, monogramWidth * monogram.naturalHeight / monogram.naturalWidth)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.font = `500 15px ${MONO}`
  ctx.fillStyle = GOLD_TEXT
  ctx.fillText('THE  WEDDING  JOURNAL', left, 172)

  const nameSize = 88
  ctx.font = `400 ${nameSize}px ${SERIF}`
  ctx.fillStyle = NAVY
  const aleem = ctx.measureText('Aleem').width
  ctx.fillText('Aleem', left, 262)
  ctx.font = `italic 400 ${nameSize * 0.72}px ${SERIF}`
  ctx.fillStyle = GOLD_DEEP
  const amp = ctx.measureText('&').width
  ctx.fillText('&', left + aleem + 16, 262)
  ctx.font = `400 ${nameSize}px ${SERIF}`
  ctx.fillStyle = NAVY
  ctx.fillText('Nurulain', left + aleem + amp + 32, 262)

  ctx.fillStyle = GOLD
  ctx.fillRect(left, 300, 250, 1.5)
  ctx.font = `400 44px ${SERIF}`
  ctx.fillStyle = NAVY
  ctx.fillText('Our journey,', left, 368)
  ctx.font = `italic 400 44px ${SERIF}`
  ctx.fillText('through your eyes.', left, 414)

  ctx.font = `600 20px ${SANS}`
  ctx.fillStyle = '#56646c'
  ctx.fillText('Make a Polaroid at our wedding photo booth.', left, 486)
  ctx.font = `500 15px ${MONO}`
  ctx.fillStyle = GOLD_TEXT
  ctx.fillText('SINGAPORE', left, 566)
}

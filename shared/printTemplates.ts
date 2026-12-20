/**
 * The booth print catalogue, shared by the browser renderer and the Worker.
 *
 * The Worker accepts a guest upload only when its real pixel size equals one of these
 * layouts, so any change to a size here must bump PRINT_TEMPLATE_VERSION and be deployed
 * to the Worker before the frontend.
 */
export const PRINT_TEMPLATE_VERSION = 2

export type PrintLayoutId = 'strip' | 'grid' | 'single' | 'wide'
export type PrintFrameId = 'ivory' | 'airmail' | 'clouds' | 'boarding' | 'songket' | 'midnight' | 'film' | 'orchid' | 'jasmine' | 'kraft'
export type PrintLookId = 'original' | 'golden' | 'warm' | 'soft' | 'mono' | 'disposable'
export type CaptionFontId = 'serif' | 'hand' | 'type'
export type PaperTintId = 'ivory' | 'blush' | 'sage' | 'navy' | 'black'
export type StampId = 'none' | 'plane' | 'hearts' | 'postmark' | 'seal'
export type PrintRect = { x: number; y: number; width: number; height: number }
export type PrintLayout = { id: PrintLayoutId; width: number; height: number; slots: readonly PrintRect[] }

const strip: PrintLayout = {
  id: 'strip', width: 900, height: 2700,
  slots: [60, 651, 1242, 1833].map((y) => ({ x: 72, y, width: 756, height: 567 })),
}
const grid: PrintLayout = {
  id: 'grid', width: 1600, height: 1900,
  slots: [
    { x: 80, y: 80, width: 700, height: 700 }, { x: 820, y: 80, width: 700, height: 700 },
    { x: 80, y: 820, width: 700, height: 700 }, { x: 820, y: 820, width: 700, height: 700 },
  ],
}
/** Classic instant proportions: about 88 × 107 mm with a square image and a deep bottom margin. */
const single: PrintLayout = { id: 'single', width: 1200, height: 1500, slots: [{ x: 72, y: 72, width: 1056, height: 1056 }] }
/** A landscape instant print for table group shots; the 16:10 image keeps everyone in frame. */
const wide: PrintLayout = { id: 'wide', width: 1500, height: 1260, slots: [{ x: 66, y: 66, width: 1368, height: 855 }] }

export const PRINT_LAYOUTS: Readonly<Record<PrintLayoutId, PrintLayout>> = { strip, grid, single, wide }
export const PRINT_LAYOUT_IDS = ['strip', 'grid', 'single', 'wide'] as const satisfies readonly PrintLayoutId[]

export type PrintFrameSpec = {
  tone: 'light' | 'dark'
  /** Layouts this frame is designed for. */
  layouts: readonly PrintLayoutId[]
  /** Frames that need artwork not yet generated stay out of the picker until it exists. */
  released: boolean
}

const everyLayout = PRINT_LAYOUT_IDS
export const PRINT_FRAMES: Readonly<Record<PrintFrameId, PrintFrameSpec>> = {
  ivory: { tone: 'light', layouts: everyLayout, released: true },
  airmail: { tone: 'light', layouts: everyLayout, released: true },
  boarding: { tone: 'light', layouts: everyLayout, released: true },
  songket: { tone: 'light', layouts: everyLayout, released: true },
  midnight: { tone: 'dark', layouts: everyLayout, released: true },
  film: { tone: 'dark', layouts: ['strip'], released: true },
  clouds: { tone: 'light', layouts: everyLayout, released: true },
  orchid: { tone: 'light', layouts: everyLayout, released: true },
  jasmine: { tone: 'light', layouts: everyLayout, released: true },
  kraft: { tone: 'light', layouts: everyLayout, released: true },
}
export const PRINT_FRAME_IDS = Object.keys(PRINT_FRAMES) as PrintFrameId[]
export const PRINT_LOOK_IDS = ['original', 'golden', 'warm', 'soft', 'mono', 'disposable'] as const satisfies readonly PrintLookId[]
export const CAPTION_FONT_IDS = ['serif', 'hand', 'type'] as const satisfies readonly CaptionFontId[]
export const PAPER_TINT_IDS = ['ivory', 'blush', 'sage', 'navy', 'black'] as const satisfies readonly PaperTintId[]
export const STAMP_IDS = ['none', 'plane', 'hearts', 'postmark', 'seal'] as const satisfies readonly StampId[]

export const isPrintLayout = (value: unknown): value is PrintLayoutId => typeof value === 'string' && value in PRINT_LAYOUTS
export const isPrintFrame = (value: unknown): value is PrintFrameId => typeof value === 'string' && value in PRINT_FRAMES
export const frameSupportsLayout = (frame: PrintFrameId, layout: PrintLayoutId) => PRINT_FRAMES[frame].layouts.includes(layout)

/** Bounds on a finished JPEG print, used by the Worker to refuse anything that is not one. */
export const PRINT_UPLOAD_MIN_BYTES = 40 * 1024
export const PRINT_UPLOAD_MAX_BYTES = 8 * 1024 * 1024

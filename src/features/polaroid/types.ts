import type { EventSlug } from '../../../shared/contracts'
import type { CaptionFontId, PaperTintId, PrintFrameId, PrintLayoutId, PrintLookId, StampId } from '../../../shared/printTemplates'

export type FrameId = PrintFrameId
export type FinishId = PrintLookId

/** The original single-photo editor's settings, still used by the single Polaroid wrappers. */
export type PolaroidSettings = {
  frame: FrameId
  caption: string
  celebration: EventSlug | null
  finish: FinishId
  zoom: number
  positionX: number
  positionY: number
  rotation: 0 | 90 | 180 | 270
}

export type BoothLayout = PrintLayoutId
export type PhotoCrop = Pick<PolaroidSettings, 'zoom' | 'positionX' | 'positionY' | 'rotation'>
export type BoothSettings = {
  layout: BoothLayout
  frame: FrameId
  /** Paper colour for frames that offer one (Ivory Vows, Songket). */
  paper: PaperTintId
  caption: string
  captionFont: CaptionFontId
  /** Optional signature line, such as the guest's name. */
  signature: string
  celebration: EventSlug | null
  finish: FinishId
  /** Look strength, 0–1. */
  strength: number
  grain: boolean
  /** A warm analog light leak across each photograph. */
  leak: boolean
  stamp: StampId
  dateStamp: boolean
  /** Language of the printed date and labels. */
  locale: 'en' | 'ms'
  /** Booth serial printed small in the corner, once a booth session exists. */
  serial: string
}
export type BoothPhoto = { photo: LoadedPhoto; crop: PhotoCrop }
export type PhotoRect = { x: number; y: number; width: number; height: number }
export type BoothLayoutGeometry = { width: number; height: number; photoRects: PhotoRect[] }

/** Owns its decoded local image. Call dispose when replacing it or leaving the editor. */
export type LoadedPhoto = {
  source: CanvasImageSource
  width: number
  height: number
  dispose: () => void
}

export type PhotoGeometry = {
  scale: number
  imageDrawWidth: number
  imageDrawHeight: number
  rotatedDrawWidth: number
  rotatedDrawHeight: number
  panLimitX: number
  panLimitY: number
  offsetX: number
  offsetY: number
  /** Crop bounds in the rotated source's coordinate system. */
  sourceCrop: { x: number; y: number; width: number; height: number }
}

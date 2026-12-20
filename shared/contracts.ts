import type { PrintFrameId, PrintLayoutId } from './printTemplates'

export type Locale = 'en' | 'ms'
export type EventSlug = 'solemnisation' | 'reception'
export type GalleryDayMode = EventSlug | 'both'
export type GalleryVisibilitySetting = {
  control: 'automatic' | 'manual'
  mode: GalleryDayMode
  lastSingleDay: EventSlug | null
  overrideUntil: string | null
}
export type AdminGalleryVisibility = GalleryVisibilitySetting & {
  effectiveMode: GalleryDayMode
  serverTime: string
  nextTransitionAt: string | null
  revision: string
}
export type GalleryVisibilityUpdate = { control: 'automatic' } | { control: 'manual'; mode: GalleryDayMode }
export type PublicGalleryConfig = {
  mode: GalleryDayMode
  events: GalleryEvent[]
  uploadsEnabled: boolean
  serverTime: string
  nextTransitionAt: string | null
  revision: string
  validUntil: string
}
export type AdminSettingsUpdate = {
  uploadsEnabled?: boolean
  autoApproveUploads?: boolean
  printOnlyUploads?: boolean
  greetingsEnabled?: boolean
  liveWallSource?: 'all' | EventSlug
  visibility?: GalleryVisibilityUpdate
}
export type MediaType = 'photo' | 'video'
export type MediaStatus = 'uploading' | 'reconciling' | 'pending' | 'approved' | 'rejected' | 'deleting' | 'deleted' | 'expired'
export type DerivativeStatus = 'pending' | 'ready' | 'partial' | 'unavailable' | 'not_required'

export type ApiError = {
  code: string
  message: string
  retryable?: boolean
  details?: Record<string, unknown>
}

export type ApiEnvelope<T> = { ok: true; data: T } | { ok: false; error: ApiError }

export type GalleryEvent = {
  id: string
  slug: EventSlug
  name: string
  eventDate: string
  displayName: string
  uploadEnabled: boolean
}

export type GalleryMedia = {
  id: string
  event: GalleryEvent
  mediaType: MediaType
  mimeType: string
  thumbnailUrl: string
  displayUrl: string
  width: number | null
  height: number | null
  durationSeconds: number | null
  guestName: string | null
  guestMessage: string | null
  createdAt: string
  /** Present for booth prints, which the gallery and live wall show as the print itself. */
  print?: { layout: PrintLayoutId; frame: PrintFrameId } | null
}

export type GalleryPage = {
  items: GalleryMedia[]
  nextCursor: string | null
}

export type GalleryDownloadStatus = {
  available: boolean
  availableAt: string
  serverTime: string
}

export type GalleryDownloadResponse = {
  url: string
  expiresInSeconds: number
}

/** Safari cannot encode WebP from a canvas, so derivatives may also be JPEG. */
export type DerivativeMimeType = 'image/webp' | 'image/jpeg'

export type UploadVariantIntent = {
  kind: 'display' | 'thumbnail'
  size: number
  mimeType: DerivativeMimeType
  width: number
  height: number
}

export type UploadFileIntent = {
  clientId: string
  filename: string
  mimeType: string
  size: number
  mediaType: MediaType
  fingerprint: string
  width?: number
  height?: number
  durationSeconds?: number
  variants: UploadVariantIntent[]
}

/** Identifies a finished booth print. Required for guest uploads once prints-only mode is on. */
export type PrintUploadMeta = {
  layout: PrintLayoutId
  frame: PrintFrameId
  templateVersion: number
  boothToken: string
}

export type PrepareUploadRequest = {
  requestId: string
  eventSlug: EventSlug
  guestName?: string
  guestMessage?: string
  turnstileToken: string
  files: UploadFileIntent[]
  print?: PrintUploadMeta
}

/** A short-lived, HMAC-signed proof that this browser session opened the photo booth. */
export type BoothSessionResponse = {
  token: string
  /** Printed small on the bottom margin, like a ticket number: `AN-7K2Q`. */
  serial: string
  expiresAt: string
}

/** What a guest may learn about their own upload (bound to their browser session). */
export type UploadStatusResponse = {
  mediaId: string
  status: 'uploading' | 'pending' | 'approved' | 'not_shown'
}

export type SignedUploadTarget = {
  url: string
  requiredHeaders: Record<string, string>
  expiresAt: string
}

export type PreparedUpload = {
  clientId: string
  mediaId: string
  original: SignedUploadTarget
  display?: SignedUploadTarget
  thumbnail?: SignedUploadTarget
}

export type PrepareUploadResponse = { uploads: PreparedUpload[] }

export type CompleteUploadRequest = {
  uploadedVariants: Array<'display' | 'thumbnail'>
  derivativeStatus: DerivativeStatus
}

export type CompleteUploadResponse = {
  mediaId: string
  status: 'pending' | 'approved'
}

export type UploadRefreshResponse = {
  original: SignedUploadTarget
  display?: SignedUploadTarget
  thumbnail?: SignedUploadTarget
}

export type AdminSession = { authenticated: boolean; expiresAt?: string }

export type AdminStats = {
  totalUploads: number
  totalPhotos: number
  totalVideos: number
  uploadsToday: number
  dayOne: number
  dayTwo: number
  approved: number
  pending: number
  rejected: number
  derivativeFailures: number
  storage: {
    totalBytes: number
    originalBytes: number
    displayBytes: number
    thumbnailBytes: number
    photoBytes: number
    videoBytes: number
    referenceTargetBytes: number
    softWarningBytes: number
    hardLimitBytes: number | null
  }
}

export type AdminMedia = {
  id: string
  eventSlug: EventSlug
  eventDisplayName: string
  mediaType: MediaType
  mimeType: string
  originalFilename: string
  guestName: string | null
  guestMessage: string | null
  status: MediaStatus
  derivativeStatus: DerivativeStatus
  sizeBytes: number
  createdAt: string
  thumbnailUrl: string | null
  originalDownloadUrl: string | null
  /** Booth print details, shown as a pill so moderators know what they are approving. */
  print?: { layout: PrintLayoutId; frame: PrintFrameId } | null
}

export type AdminMediaPage = { items: AdminMedia[]; nextCursor: string | null }

export type GreetingStatus = 'pending' | 'approved' | 'rejected' | 'deleted'

export type Greeting = {
  id: string
  guestName: string | null
  message: string
  createdAt: string
}

export type GreetingPage = {
  items: Greeting[]
  nextCursor: string | null
  submissionsOpen: boolean
}

export type CreateGreetingRequest = {
  requestId: string
  guestName?: string
  message: string
  turnstileToken: string
}

export type CreateGreetingReceipt = { id: string; status: GreetingStatus }
export type AdminGreeting = Greeting & { status: GreetingStatus }
export type AdminGreetingPage = { items: AdminGreeting[]; nextCursor: string | null }
export type AdminGreetingStats = { pending: number; approved: number; rejected: number; total: number }

export type GallerySettings = {
  visibility: AdminGalleryVisibility
  uploadsEnabled: boolean
  autoApproveUploads: boolean
  /** When on, guests can upload only finished booth prints (see shared/printTemplates.ts). */
  printOnlyUploads: boolean
  greetingsEnabled?: boolean
  liveWallSource: 'all' | EventSlug
  events: GalleryEvent[]
}

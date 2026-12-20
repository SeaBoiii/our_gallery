import type { AdminMedia } from '../../../shared/contracts'

const BROWSER_IMAGE = /^image\/(jpeg|png|webp|gif|avif)$/i
/** Replace a signed URL this long before it expires, so a picture never loads from a dead link. */
const SIGNED_URL_REFRESH_MARGIN_MS = 90_000

export const guestLabel = (item: AdminMedia) => item.guestName || 'Anonymous guest'
export const dayLabel = (item: AdminMedia) => item.eventSlug === 'solemnisation' ? '21 Aug' : '22 Aug'

/** The full-size picture when a browser can show it; null when only the thumbnail will do. */
export function fullPreviewUrl(item: AdminMedia) {
  if (item.mediaType !== 'photo' || !item.originalDownloadUrl || !BROWSER_IMAGE.test(item.mimeType)) return null
  return item.originalDownloadUrl
}

/** When a query-signed R2 URL stops working, or null when the URL is not signed. */
export function signedUrlExpiry(url: string) {
  const query = url.split('?')[1]
  if (!query) return null
  const params = new URLSearchParams(query)
  const signedAt = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/.exec(params.get('X-Amz-Date') ?? '')
  const lifetimeSeconds = Number(params.get('X-Amz-Expires'))
  if (!signedAt || !Number.isFinite(lifetimeSeconds)) return null
  const [, year, month, day, hour, minute, second] = signedAt.map(Number)
  return Date.UTC(year, month - 1, day, hour, minute, second) + lifetimeSeconds * 1000
}

/**
 * Every refresh signs new URLs for the same objects. Keeping a URL that still works stops
 * the browser downloading every thumbnail again on each refresh.
 */
export function keepWorkingUrl(previous: string | null, fresh: string | null, now: number) {
  if (!previous || !fresh || previous.split('?')[0] !== fresh.split('?')[0]) return fresh
  const expiry = signedUrlExpiry(previous)
  return expiry === null || expiry - now > SIGNED_URL_REFRESH_MARGIN_MS ? previous : fresh
}

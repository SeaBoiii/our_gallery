import type { CompleteUploadResponse, DerivativeStatus } from '../../../shared/contracts'
import type { Env } from '../env'
import { copyObject } from '../r2/signing'
import { verifiedObject } from '../r2/verify'
import { variantMime } from './variants'
import { PRINT_LAYOUTS, isPrintLayout } from '../../../shared/printTemplates'
import { printOnlyEnabled } from '../lib/printPolicy'
import type { Dimensions } from '../security/imageDimensions'

export type FinalizableUploadRow = {
  id: string
  media_type: 'photo' | 'video'
  mime_type: string
  staging_original_object_key: string
  staging_display_object_key: string | null
  staging_thumbnail_object_key: string | null
  original_object_key: string
  display_object_key: string | null
  thumbnail_object_key: string | null
  size_bytes: number
  display_size_bytes: number
  thumbnail_size_bytes: number
  status: string
  /** Set for booth prints; the original must then be exactly that layout's pixel size. */
  print_layout?: string | null
}

export function stagingKeys(row: FinalizableUploadRow) {
  return [row.staging_original_object_key, row.staging_display_object_key, row.staging_thumbnail_object_key].filter((key): key is string => Boolean(key))
}

export function finalKeys(row: FinalizableUploadRow) {
  return [row.original_object_key, row.display_object_key, row.thumbnail_object_key].filter((key): key is string => Boolean(key))
}

async function discardInvalidStaging(env: Env, key: string) {
  if (await env.MEDIA.head(key)) await env.MEDIA.delete(key)
}

async function ensurePromoted(env: Env, stagingKey: string | null, finalKey: string | null, expectedSize: number, mimeType: string, dimensions?: Dimensions) {
  if (!stagingKey || !finalKey || expectedSize < 1) return false
  if (await verifiedObject(env, finalKey, expectedSize, mimeType, dimensions)) return true

  const staging = await verifiedObject(env, stagingKey, expectedSize, mimeType, dimensions)
  if (!staging) {
    await discardInvalidStaging(env, stagingKey)
    return false
  }

  await copyObject(env, stagingKey, finalKey, mimeType, staging.httpEtag)
  if (!await verifiedObject(env, finalKey, expectedSize, mimeType, dimensions)) throw new Error(`R2 promotion verification failed for ${finalKey}`)
  return true
}

async function autoApprovalEnabled(env: Env) {
  const setting = await env.DB.prepare("SELECT value FROM settings WHERE key = 'auto_approve_uploads'").first<{ value: string }>()
  return setting?.value === 'true' || (setting?.value !== 'false' && env.AUTO_APPROVE_UPLOADS === 'true')
}

/** Whether a stored object is present with the right size and type, but is not a booth print. */
async function wrongPrintSize(env: Env, key: string, row: FinalizableUploadRow, dimensions: Dimensions) {
  if (!await verifiedObject(env, key, row.size_bytes, row.mime_type)) return false
  return !await verifiedObject(env, key, row.size_bytes, row.mime_type, dimensions)
}

export type FinalizeResult = { completed: false; invalid?: 'not_a_print' | 'prints_only' } | { completed: true; status: CompleteUploadResponse['status']; derivativeStatus: DerivativeStatus }

export async function finalizeUpload(env: Env, row: FinalizableUploadRow): Promise<FinalizeResult> {
  // After the switch to prints-only, nothing started from the old photo picker is published,
  // whether the guest completes it or the scheduled clean-up reconciles it.
  if (!row.print_layout && await printOnlyEnabled(env)) return { completed: false, invalid: 'prints_only' }
  const dimensions = row.print_layout && isPrintLayout(row.print_layout) ? { width: PRINT_LAYOUTS[row.print_layout].width, height: PRINT_LAYOUTS[row.print_layout].height } : undefined
  if (row.print_layout && !dimensions) return { completed: false, invalid: 'not_a_print' }
  // The guest's bytes arrived but are not a booth print of the declared layout: refuse for good.
  if (dimensions && await wrongPrintSize(env, row.staging_original_object_key, row, dimensions)) {
    await discardInvalidStaging(env, row.staging_original_object_key)
    return { completed: false, invalid: 'not_a_print' }
  }
  const originalReady = await ensurePromoted(env, row.staging_original_object_key, row.original_object_key, row.size_bytes, row.mime_type, dimensions)
  if (!originalReady) return { completed: false }

  const [displayReady, thumbnailReady] = row.media_type === 'video' ? [false, false] : await Promise.all([
    ensurePromoted(env, row.staging_display_object_key, row.display_object_key, row.display_size_bytes, row.display_object_key ? variantMime(row.display_object_key) : 'image/webp'),
    ensurePromoted(env, row.staging_thumbnail_object_key, row.thumbnail_object_key, row.thumbnail_size_bytes, row.thumbnail_object_key ? variantMime(row.thumbnail_object_key) : 'image/webp'),
  ])
  const derivativeStatus: DerivativeStatus = row.media_type === 'video' ? 'not_required' : displayReady && thumbnailReady ? 'ready' : displayReady || thumbnailReady ? 'partial' : 'unavailable'
  const autoApprove = await autoApprovalEnabled(env)
  const status: CompleteUploadResponse['status'] = autoApprove && (row.media_type === 'video' || derivativeStatus === 'ready') ? 'approved' : 'pending'
  const now = new Date().toISOString()
  const result = await env.DB.prepare(`UPDATE media SET status = ?, derivative_status = ?, display_object_key = ?, thumbnail_object_key = ?, display_size_bytes = ?, thumbnail_size_bytes = ?, approved_at = ? WHERE id = ? AND status = 'reconciling'`)
    .bind(status, derivativeStatus, displayReady ? row.display_object_key : null, thumbnailReady ? row.thumbnail_object_key : null, displayReady ? row.display_size_bytes : 0, thumbnailReady ? row.thumbnail_size_bytes : 0, status === 'approved' ? now : null, row.id).run()
  if (!result.meta.changes) {
    const current = await env.DB.prepare('SELECT status, derivative_status FROM media WHERE id = ?').bind(row.id).first<{ status: string; derivative_status: DerivativeStatus }>()
    if (current?.status === 'pending' || current?.status === 'approved') return { completed: true, status: current.status, derivativeStatus: current.derivative_status }
    throw new Error(`Upload ${row.id} changed during finalization`)
  }

  // Final gallery objects were never writable by the guest. Staging cleanup is
  // best-effort here and is authoritatively retried by cron after PUT expiry.
  await env.MEDIA.delete(stagingKeys(row)).catch(() => undefined)
  return { completed: true, status, derivativeStatus }
}

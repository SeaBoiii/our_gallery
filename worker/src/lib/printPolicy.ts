import type { PrepareUploadRequest, PrintUploadMeta } from '../../../shared/contracts'
import { PRINT_LAYOUTS, PRINT_TEMPLATE_VERSION, PRINT_UPLOAD_MAX_BYTES, PRINT_UPLOAD_MIN_BYTES, frameSupportsLayout, isPrintFrame, isPrintLayout } from '../../../shared/printTemplates'
import type { Env } from '../env'
import { HttpError } from './http'

/** Prints-only mode is an admin setting, off until the release operator turns it on. */
export async function printOnlyEnabled(env: Env) {
  const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'print_only_uploads'").first<{ value: string }>()
  return row?.value === 'true'
}

const notAPrint = (detail: string) => new HttpError(422, 'NOT_A_BOOTH_PRINT', `Please make your print in the photo booth, then send it from there. (${detail})`)

/**
 * A booth print is exactly one JPEG at the exact pixel size of a booth layout, with gallery
 * copies of the same shape. Declared sizes are checked here; the real size is read from the
 * uploaded file before it is ever published (see uploads/finalize.ts).
 */
export function validatePrintRequest(payload: PrepareUploadRequest): PrintUploadMeta {
  const print = payload.print
  if (!print || typeof print !== 'object') throw notAPrint('missing print details')
  if (!isPrintLayout(print.layout) || !isPrintFrame(print.frame) || !frameSupportsLayout(print.frame, print.layout)) throw notAPrint('unknown layout or frame')
  if (print.templateVersion !== PRINT_TEMPLATE_VERSION) throw new HttpError(409, 'TEMPLATE_OUTDATED', 'The photo booth has been updated. Please refresh the page and send your print again.')
  if (payload.files.length !== 1) throw notAPrint('one print per send')
  const [file] = payload.files
  const extension = file.filename.split('.').pop()?.toLowerCase()
  if (file.mediaType !== 'photo' || file.mimeType !== 'image/jpeg' || (extension !== 'jpg' && extension !== 'jpeg')) throw notAPrint('JPEG only')
  const layout = PRINT_LAYOUTS[print.layout]
  if (file.width !== layout.width || file.height !== layout.height) throw notAPrint('unexpected size')
  if (file.size < PRINT_UPLOAD_MIN_BYTES || file.size > PRINT_UPLOAD_MAX_BYTES) throw notAPrint('unexpected file size')
  const aspect = layout.width / layout.height
  const kinds = file.variants.map(variant => variant.kind).sort().join(',')
  if (kinds !== 'display,thumbnail') throw notAPrint('gallery copies missing')
  for (const variant of file.variants) {
    if (Math.abs(variant.width / variant.height - aspect) > 0.02) throw notAPrint('gallery copy shape')
  }
  return print
}

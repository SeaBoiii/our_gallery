import type { DerivativeMimeType } from '../../../shared/contracts'

export const DERIVATIVE_MIME_TYPES: readonly DerivativeMimeType[] = ['image/webp', 'image/jpeg']

export function isDerivativeMime(value: unknown): value is DerivativeMimeType {
  return typeof value === 'string' && (DERIVATIVE_MIME_TYPES as readonly string[]).includes(value)
}

export function derivativeExtension(mime: DerivativeMimeType) {
  return mime === 'image/jpeg' ? 'jpg' : 'webp'
}

/**
 * Display and thumbnail keys carry their format in the extension. Rows created before
 * JPEG derivatives existed all end in `.webp`, so no stored MIME column is needed.
 */
export function variantMime(key: string): DerivativeMimeType {
  return key.toLowerCase().endsWith('.jpg') ? 'image/jpeg' : 'image/webp'
}

import type { Env } from '../env'
import { HEADER_BYTES, imageDimensions, type Dimensions } from '../security/imageDimensions'
import { validMagic } from '../security/validation'

/**
 * Checks a stored object's size, signed content type and file signature. With
 * `expectedDimensions`, also reads its real pixel size from the header (booth prints).
 */
export async function verifiedObject(env: Env, key: string, expectedSize: number, expectedMime: string, expectedDimensions?: Dimensions) {
  const object = await env.MEDIA.head(key)
  if (!object || object.size !== expectedSize) return null
  const contentType = object.httpMetadata?.contentType
  if (contentType !== expectedMime) return null
  const length = expectedDimensions ? Math.min(object.size, HEADER_BYTES) : 32
  const sample = await env.MEDIA.get(key, { range: { offset: 0, length } })
  if (!sample) return null
  const bytes = new Uint8Array(await sample.arrayBuffer())
  if (!validMagic(expectedMime, bytes)) return null
  if (expectedDimensions) {
    const actual = imageDimensions(expectedMime, bytes)
    if (!actual || actual.width !== expectedDimensions.width || actual.height !== expectedDimensions.height) return null
  }
  return object
}

export async function verifyObject(env: Env, key: string, expectedSize: number, expectedMime: string) {
  return Boolean(await verifiedObject(env, key, expectedSize, expectedMime))
}

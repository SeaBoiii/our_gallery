/**
 * Reads an image's real pixel size from its first bytes, so the Worker never has to trust
 * the size a browser declares. Only the header is needed: no decoding, near-zero CPU.
 */
export type Dimensions = { width: number; height: number }

const ascii = (bytes: Uint8Array, start: number, length: number) => String.fromCharCode(...bytes.slice(start, start + length))
const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)

export function pngDimensions(bytes: Uint8Array): Dimensions | null {
  // 8-byte signature, then the IHDR chunk: length (4), 'IHDR' (4), width (4), height (4).
  if (bytes.length < 24 || ascii(bytes, 12, 4) !== 'IHDR') return null
  return { width: view(bytes).getUint32(16), height: view(bytes).getUint32(20) }
}

export function jpegDimensions(bytes: Uint8Array): Dimensions | null {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null
  const data = view(bytes)
  let offset = 2
  while (offset + 9 < bytes.length) {
    if (bytes[offset] !== 0xff) return null
    const marker = bytes[offset + 1]
    if (marker === 0xff) { offset += 1; continue } // fill byte
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { offset += 2; continue }
    const length = data.getUint16(offset + 2)
    // Start of frame: every SOFn except DHT (C4), JPG (C8) and DAC (CC).
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: data.getUint16(offset + 5), width: data.getUint16(offset + 7) }
    }
    if (length < 2) return null
    offset += 2 + length
  }
  return null
}

export function webpDimensions(bytes: Uint8Array): Dimensions | null {
  if (bytes.length < 30 || ascii(bytes, 0, 4) !== 'RIFF' || ascii(bytes, 8, 4) !== 'WEBP') return null
  const chunk = ascii(bytes, 12, 4)
  if (chunk === 'VP8X') {
    const width = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16))
    const height = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16))
    return { width, height }
  }
  if (chunk === 'VP8L' && bytes[20] === 0x2f) {
    const bits = bytes[21] | (bytes[22] << 8) | (bytes[23] << 16) | (bytes[24] << 24)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  if (chunk === 'VP8 ') {
    const data = view(bytes)
    return { width: data.getUint16(26, true) & 0x3fff, height: data.getUint16(28, true) & 0x3fff }
  }
  return null
}

export function imageDimensions(mime: string, bytes: Uint8Array): Dimensions | null {
  if (mime === 'image/jpeg') return jpegDimensions(bytes)
  if (mime === 'image/png') return pngDimensions(bytes)
  if (mime === 'image/webp') return webpDimensions(bytes)
  return null
}

/** Enough of a JPEG to reach its frame header (canvas exports carry no large EXIF block). */
export const HEADER_BYTES = 64 * 1024

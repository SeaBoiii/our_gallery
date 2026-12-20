import type { PrepareUploadRequest } from '../../shared/contracts'
import { PRINT_TEMPLATE_VERSION } from '../../shared/printTemplates'

/** A minimal JPEG header: SOI, an APP0 segment, then a baseline SOF0 frame header. */
export function jpegHeader(width: number, height: number) {
  const app0 = [0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00]
  const sof0 = [0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x03, 0x01, 0x22, 0x00, 0x02, 0x11, 0x01, 0x03, 0x11, 0x01]
  return new Uint8Array([0xff, 0xd8, ...app0, ...sof0, 0xff, 0xda])
}

export function printRequest(overrides: Partial<PrepareUploadRequest['files'][number]> = {}, print: Partial<NonNullable<PrepareUploadRequest['print']>> = {}): PrepareUploadRequest {
  return {
    requestId: crypto.randomUUID(), eventSlug: 'solemnisation', turnstileToken: 'development-bypass',
    files: [{
      clientId: crypto.randomUUID(), filename: 'aleem-nurulain-strip-AN-7K2Q.jpg', mimeType: 'image/jpeg', size: 600_000, mediaType: 'photo', fingerprint: 'a'.repeat(64), width: 900, height: 2700,
      variants: [{ kind: 'display', mimeType: 'image/webp', size: 90_000, width: 600, height: 1800 }, { kind: 'thumbnail', mimeType: 'image/jpeg', size: 12_000, width: 160, height: 480 }],
      ...overrides,
    }],
    print: { layout: 'strip', frame: 'film', templateVersion: PRINT_TEMPLATE_VERSION, boothToken: 'token', ...print },
  }
}

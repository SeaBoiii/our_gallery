import { describe, expect, it } from 'vitest'
import { fakeEnv } from '../../test/fake'
import { jpegHeader, printRequest } from '../../test/prints'
import { validatePrintRequest } from '../lib/printPolicy'
import { signBoothToken, verifyBoothToken } from './boothToken'
import { jpegDimensions, pngDimensions, webpDimensions } from './imageDimensions'

describe('image dimensions from file headers', () => {
  it('reads a JPEG frame header after other segments', () => {
    expect(jpegDimensions(jpegHeader(900, 2700))).toEqual({ width: 900, height: 2700 })
    expect(jpegDimensions(new Uint8Array([0x89, 0x50]))).toBeNull()
  })

  it('reads a PNG IHDR chunk', () => {
    const bytes = new Uint8Array(24)
    bytes.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13])
    bytes.set([...'IHDR'].map(character => character.charCodeAt(0)), 12)
    new DataView(bytes.buffer).setUint32(16, 1200)
    new DataView(bytes.buffer).setUint32(20, 1500)
    expect(pngDimensions(bytes)).toEqual({ width: 1200, height: 1500 })
  })

  it('reads extended and lossless WebP headers', () => {
    const extended = new Uint8Array(30)
    extended.set([...'RIFF\0\0\0\0WEBPVP8X'].map(character => character.charCodeAt(0)))
    extended.set([0x7f, 0x02, 0x00, 0xff, 0x05, 0x00], 24) // 640 × 1536 stored minus one
    expect(webpDimensions(extended)).toEqual({ width: 640, height: 1536 })
    const lossless = new Uint8Array(30)
    lossless.set([...'RIFF\0\0\0\0WEBPVP8L'].map(character => character.charCodeAt(0)))
    lossless[20] = 0x2f
    const bits = (160 - 1) | ((480 - 1) << 14)
    lossless.set([bits & 0xff, (bits >> 8) & 0xff, (bits >> 16) & 0xff, (bits >>> 24) & 0xff], 21)
    expect(webpDimensions(lossless)).toEqual({ width: 160, height: 480 })
  })
})

describe('booth session tokens', () => {
  it('verifies a fresh token for the same session and returns its serial', async () => {
    const env = fakeEnv()
    const issued = await signBoothToken(env, 'session-hash')
    expect(issued.serial).toMatch(/^AN-[2-9A-HJ-NP-Z]{4}$/)
    await expect(verifyBoothToken(env, issued.token, 'session-hash')).resolves.toBe(issued.serial)
  })

  it('rejects another session, a tampered token and an expired one', async () => {
    const env = fakeEnv()
    const issued = await signBoothToken(env, 'session-hash')
    await expect(verifyBoothToken(env, issued.token, 'another-session')).rejects.toMatchObject({ code: 'BOOTH_TOKEN_INVALID' })
    const [body, signature] = issued.token.split('.')
    await expect(verifyBoothToken(env, `${body}x.${signature}`, 'session-hash')).rejects.toMatchObject({ code: 'BOOTH_TOKEN_INVALID' })
    await expect(verifyBoothToken(env, 'not a token', 'session-hash')).rejects.toMatchObject({ code: 'BOOTH_TOKEN_INVALID' })
    await expect(verifyBoothToken(env, issued.token, 'session-hash', Date.now() + 4 * 60 * 60 * 1000)).rejects.toMatchObject({ code: 'BOOTH_TOKEN_EXPIRED' })
  })
})

describe('print request validation', () => {
  it('accepts one JPEG at the exact size of its layout', () => {
    expect(validatePrintRequest(printRequest())).toMatchObject({ layout: 'strip', frame: 'film' })
  })

  it.each([
    ['a camera photo size', { width: 4032, height: 3024 }, {}],
    ['a PNG', { mimeType: 'image/png', filename: 'print.png' }, {}],
    ['a frame that does not suit the layout', {}, { layout: 'single' as const }],
    ['an unknown layout', {}, { layout: 'poster' as 'strip' }],
    ['a tiny file', { size: 1000 }, {}],
    ['gallery copies of another shape', { variants: [{ kind: 'display' as const, mimeType: 'image/webp' as const, size: 9, width: 1800, height: 1200 }, { kind: 'thumbnail' as const, mimeType: 'image/webp' as const, size: 9, width: 160, height: 480 }] }, {}],
  ])('refuses %s', (_, file, print) => {
    expect(() => validatePrintRequest(printRequest(file, print))).toThrowError(expect.objectContaining({ code: 'NOT_A_BOOTH_PRINT' }))
  })

  it('asks for a refresh when the booth templates have changed', () => {
    expect(() => validatePrintRequest(printRequest({}, { templateVersion: 1 }))).toThrowError(expect.objectContaining({ code: 'TEMPLATE_OUTDATED' }))
  })

  it('refuses more than one file per print', () => {
    const request = printRequest()
    request.files.push({ ...request.files[0], clientId: crypto.randomUUID() })
    expect(() => validatePrintRequest(request)).toThrowError(expect.objectContaining({ code: 'NOT_A_BOOTH_PRINT' }))
  })
})

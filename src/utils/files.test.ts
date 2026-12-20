import { describe, expect, it } from 'vitest'
import { getUploadMimeType, validateFile, encodeDerivative } from './files'

describe('browser file type normalization', () => {
  it('accepts an HEIC camera file when the browser omits File.type', () => {
    const file = new File(['heic'], 'IMG_2108.HEIC', { type: '' })

    expect(getUploadMimeType(file)).toBe('image/heic')
    expect(validateFile(file)).toEqual({ valid: true, mediaType: 'photo' })
  })

  it('does not infer a MIME type for an unsupported extension', () => {
    const file = new File(['unknown'], 'memory.bin', { type: '' })

    expect(getUploadMimeType(file)).toBe('')
    expect(validateFile(file).valid).toBe(false)
  })
})

describe('derivative encoding', () => {
  function canvasReturning(types: Record<string, string>) {
    const requested: string[] = []
    const canvas = {
      toBlob(callback: (blob: Blob | null) => void, type: string) {
        requested.push(type)
        callback(new Blob(['x'], { type: types[type] ?? 'image/png' }))
      },
    } as unknown as HTMLCanvasElement
    return { canvas, requested }
  }

  it('keeps WebP when the browser can encode it', async () => {
    const { canvas, requested } = canvasReturning({ 'image/webp': 'image/webp' })
    await expect(encodeDerivative(canvas, 0.84)).resolves.toMatchObject({ mimeType: 'image/webp' })
    expect(requested).toEqual(['image/webp'])
  })

  it('falls back to JPEG when Safari silently returns PNG for WebP', async () => {
    const { canvas, requested } = canvasReturning({ 'image/jpeg': 'image/jpeg' })
    const result = await encodeDerivative(canvas, 0.84)
    expect(result.mimeType).toBe('image/jpeg')
    expect(result.blob.type).toBe('image/jpeg')
    expect(requested).toEqual(['image/webp', 'image/jpeg'])
  })
})

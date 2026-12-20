import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isInAppBrowser, savePrintFile } from './savePrint'

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'
const IPHONE_WHATSAPP = `${IPHONE} WhatsApp/2.24.1`
const ANDROID = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36'
const DESKTOP = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36'

const print = () => new File(['print'], 'aleem-nurulain-single.jpg', { type: 'image/jpeg' })
let click: ReturnType<typeof vi.fn<() => void>>

function device(userAgent: string, share?: { canShare: boolean; share?: () => Promise<void> }) {
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(userAgent)
  vi.spyOn(navigator, 'platform', 'get').mockReturnValue(userAgent.includes('Windows') ? 'Win32' : userAgent.includes('iPhone') ? 'iPhone' : 'Linux armv8l')
  Object.defineProperty(navigator, 'canShare', { configurable: true, value: share ? vi.fn(() => share.canShare) : undefined })
  Object.defineProperty(navigator, 'share', { configurable: true, value: share?.share ?? undefined })
}

beforeEach(() => {
  click = vi.fn<() => void>()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(click)
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:print'); static revokeObjectURL = vi.fn() })
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); Reflect.deleteProperty(navigator, 'canShare'); Reflect.deleteProperty(navigator, 'share') })

describe('saving a print to the phone', () => {
  it('opens the share sheet on an iPhone, so Save Image puts it in Photos', async () => {
    const share = vi.fn(async () => undefined)
    device(IPHONE, { canShare: true, share })
    await expect(savePrintFile(print(), 'Aleem & Nurulain')).resolves.toBe('shared')
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ files: [expect.any(File)] }))
    expect(click).not.toHaveBeenCalled()
  })

  it('treats a dismissed share sheet as cancelled, not as an error', async () => {
    device(ANDROID, { canShare: true, share: async () => { throw new DOMException('dismissed', 'AbortError') } })
    await expect(savePrintFile(print(), 'Aleem & Nurulain')).resolves.toBe('cancelled')
  })

  it('falls back to the press-and-hold view when an iPhone cannot share files', async () => {
    device(IPHONE)
    await expect(savePrintFile(print(), 'Aleem & Nurulain')).resolves.toBe('preview')
    expect(click).not.toHaveBeenCalled()
  })

  it('falls back to the press-and-hold view when sharing fails, for example inside WhatsApp', async () => {
    device(IPHONE_WHATSAPP, { canShare: true, share: async () => { throw new DOMException('blocked', 'NotAllowedError') } })
    await expect(savePrintFile(print(), 'Aleem & Nurulain')).resolves.toBe('preview')
    expect(isInAppBrowser()).toBe(true)
  })

  it('downloads the file on a computer', async () => {
    device(DESKTOP, { canShare: true, share: vi.fn() })
    await expect(savePrintFile(print(), 'Aleem & Nurulain')).resolves.toBe('downloaded')
    expect(click).toHaveBeenCalledOnce()
    expect(isInAppBrowser()).toBe(false)
  })
})

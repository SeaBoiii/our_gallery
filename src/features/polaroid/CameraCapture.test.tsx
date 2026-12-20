import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocaleProvider } from '../../context/LocaleContext'
import { CameraCapture } from './CameraCapture'
import { DEFAULT_PHOTO_CROP, getBoothLayout, getPhotoGeometry } from './render'

function makeStream(facingMode = 'user', options: { deviceId?: string; torch?: boolean } = {}) {
  const applyConstraints = vi.fn<(constraints?: MediaTrackConstraints) => Promise<void>>().mockResolvedValue(undefined)
  const tracks = [
    {
      stop: vi.fn(),
      getSettings: () => ({ facingMode, deviceId: options.deviceId }),
      getCapabilities: () => (options.torch ? { torch: true } : {}),
      applyConstraints,
    },
    { stop: vi.fn() },
  ]
  return {
    stream: { getTracks: () => tracks, getVideoTracks: () => [tracks[0]] } as unknown as MediaStream,
    tracks,
    applyConstraints,
  }
}

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((resolvePromise) => { resolve = resolvePromise })
  return { promise, resolve }
}

/** Lets a camera request, its playback and the device listing settle. */
async function settle() {
  await act(async () => {
    for (let tick = 0; tick < 10; tick += 1) await Promise.resolve()
  })
}

const getUserMedia = vi.fn<MediaDevices['getUserMedia']>()
const context = { translate: vi.fn(), scale: vi.fn(), drawImage: vi.fn() }
const SIZE = { width: { ideal: 1920 }, height: { ideal: 1440 }, aspectRatio: { ideal: 4 / 3 } }
const originalCreateObjectURL = Object.getOwnPropertyDescriptor(URL, 'createObjectURL')
const originalRevokeObjectURL = Object.getOwnPropertyDescriptor(URL, 'revokeObjectURL')

async function renderCamera(options: { shotCount?: 1 | 4; aspectRatio?: number; useOnComplete?: boolean; withChoosePhoto?: boolean } = {}) {
  const onCapture = vi.fn()
  const onComplete = vi.fn()
  const onClose = vi.fn()
  const onChoosePhoto = vi.fn()
  const result = render(<LocaleProvider><CameraCapture
    shotCount={options.shotCount}
    aspectRatio={options.aspectRatio}
    onComplete={options.shotCount === 4 || options.useOnComplete ? onComplete : undefined}
    onCapture={onCapture}
    onClose={onClose}
    onChoosePhoto={options.withChoosePhoto ? onChoosePhoto : undefined}
  /></LocaleProvider>)
  await settle()
  return { ...result, onCapture, onComplete, onClose, onChoosePhoto }
}

function fileText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsText(file)
  })
}

function stubObjectUrls() {
  let count = 0
  const createObjectURL = vi.fn(() => `blob:shot-${++count}`)
  const revokeObjectURL = vi.fn()
  Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: createObjectURL })
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, writable: true, value: revokeObjectURL })
  return { createObjectURL, revokeObjectURL }
}

function restoreObjectUrls() {
  for (const [key, descriptor] of [['createObjectURL', originalCreateObjectURL], ['revokeObjectURL', originalRevokeObjectURL]] as const) {
    if (descriptor) Object.defineProperty(URL, key, descriptor)
    else Reflect.deleteProperty(URL, key)
  }
}

/** A Web Audio stand-in that records the nodes a shutter sound builds. */
function installAudio() {
  const instances: FakeAudioContext[] = []
  class FakeAudioContext {
    state = 'suspended'
    currentTime = 0
    sampleRate = 48000
    destination = {}
    resume = vi.fn(() => {
      this.state = 'running'
      return Promise.resolve()
    })
    close = vi.fn(() => Promise.resolve())
    createBuffer = vi.fn((_channels: number, length: number) => ({ getChannelData: () => new Float32Array(length) }))
    createBufferSource = vi.fn(() => ({ buffer: null, connect: vi.fn(), start: vi.fn(), stop: vi.fn() }))
    createBiquadFilter = vi.fn(() => ({ type: 'lowpass', frequency: { value: 0 }, Q: { value: 0 }, connect: vi.fn() }))
    createGain = vi.fn(() => ({ gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() }))
    constructor() { instances.push(this) }
  }
  vi.stubGlobal('AudioContext', FakeAudioContext)
  return instances
}

describe('CameraCapture', () => {
  beforeEach(() => {
    getUserMedia.mockReset()
    Object.values(context).forEach((mock) => mock.mockReset())
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } })
    vi.stubGlobal('isSecureContext', true)
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined)
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(1920)
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(1080)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
    vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(new Blob(['photo'], { type: 'image/jpeg' })))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    restoreObjectUrls()
  })

  it('requests only camera video and releases every track and the scroll lock on unmount', async () => {
    const { stream, tracks } = makeStream()
    getUserMedia.mockResolvedValue(stream)
    document.body.style.overflow = 'auto'
    const view = await renderCamera()

    expect(getUserMedia).toHaveBeenCalledWith({
      audio: false,
      video: { facingMode: { ideal: 'user' }, width: { ideal: 1920 }, height: { ideal: 1440 }, aspectRatio: { ideal: 4 / 3 } },
    })
    expect(screen.getByRole('dialog')).toHaveAccessibleName('A little moment, just for you')
    expect(document.body.style.overflow).toBe('hidden')
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled()
    const video = view.container.querySelector('video')!
    expect(video.srcObject).toBe(stream)
    expect(video).toHaveAttribute('playsinline')
    expect(video.muted).toBe(true)

    view.unmount()

    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    expect(video.srcObject).toBeNull()
    expect(document.body.style.overflow).toBe('auto')
    document.body.style.overflow = ''
  })

  it('allows Escape while permission is pending and stops a late stream without delivering a photo', async () => {
    const permission = deferred<MediaStream>()
    const { stream, tracks } = makeStream()
    getUserMedia.mockReturnValue(permission.promise)
    const view = await renderCamera()

    expect(screen.getByRole('button', { name: 'Take photo' })).toBeDisabled()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(view.onClose).toHaveBeenCalledTimes(1)

    await act(async () => { permission.resolve(stream) })

    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    expect(view.container.querySelector('video')!.srcObject).toBeNull()
    expect(view.onCapture).not.toHaveBeenCalled()
    view.unmount()
  })

  it('stops a permission request that resolves after unmount', async () => {
    const permission = deferred<MediaStream>()
    const { stream, tracks } = makeStream()
    getUserMedia.mockReturnValue(permission.promise)
    const view = await renderCamera()
    view.unmount()

    await act(async () => { permission.resolve(stream) })

    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    expect(view.onCapture).not.toHaveBeenCalled()
    expect(view.onClose).not.toHaveBeenCalled()
  })

  it('explains denied permission and opens a fresh stream when retried', async () => {
    const { stream, tracks } = makeStream()
    getUserMedia.mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError')).mockResolvedValueOnce(stream)
    const view = await renderCamera()

    expect(screen.getByRole('alert')).toHaveTextContent('Allow camera access in your browser settings')
    expect(screen.queryByRole('button', { name: 'Take photo' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Switch camera' })).not.toBeInTheDocument()
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try camera again' })) })

    expect(getUserMedia).toHaveBeenCalledTimes(2)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(view.onClose).toHaveBeenCalledTimes(1)
    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
  })

  it('counts down three seconds and saves a bounded JPEG the right way round while the preview stays mirrored', async () => {
    vi.useFakeTimers()
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(3840)
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(2160)
    const { stream, tracks } = makeStream()
    getUserMedia.mockResolvedValue(stream)
    const view = await renderCamera()
    const video = view.container.querySelector('video')!
    expect(video.style.transform).toBe('scaleX(-1)')

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    expect(screen.getByRole('status', { name: 'Photo in 3' })).toHaveTextContent('3')
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole('status', { name: 'Photo in 2' })).toHaveTextContent('2')
    await act(async () => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole('status', { name: 'Photo in 1' })).toHaveTextContent('1')
    expect(view.onCapture).not.toHaveBeenCalled()
    await act(async () => { vi.advanceTimersByTime(1000) })

    // Banners and lettering must read correctly on the print, so the saved frame is never flipped.
    expect(context.translate).not.toHaveBeenCalled()
    expect(context.scale).not.toHaveBeenCalled()
    expect(context.drawImage).toHaveBeenCalledWith(video, expect.closeTo(480), 0, expect.closeTo(2880), 2160, 0, 0, 2400, 1800)
    expect(HTMLCanvasElement.prototype.toBlob).toHaveBeenCalledWith(expect.any(Function), 'image/jpeg', 0.92)
    expect(view.onCapture).toHaveBeenCalledTimes(1)
    const file = view.onCapture.mock.calls[0][0] as File
    expect(file).toBeInstanceOf(File)
    expect(file.name).toBe('wedding-photo.jpg')
    expect(file.type).toBe('image/jpeg')
    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    expect(video.srcObject).toBeNull()
  })

  it.each([
    { sensor: 'wide', width: 1920, height: 1080, layout: 'strip' as const, source: [240, 0, 1440, 1080], output: [1440, 1080] },
    { sensor: 'portrait', width: 1080, height: 1920, layout: 'strip' as const, source: [0, 555, 1080, 810], output: [1080, 810] },
    { sensor: '4:3', width: 1600, height: 1200, layout: 'strip' as const, source: [0, 0, 1600, 1200], output: [1600, 1200] },
    { sensor: 'wide', width: 1920, height: 1080, layout: 'grid' as const, source: [420, 0, 1080, 1080], output: [1080, 1080] },
    { sensor: 'portrait', width: 1080, height: 1920, layout: 'single' as const, source: [0, 420, 1080, 1080], output: [1080, 1080] },
  ])('keeps the pose centered from a $sensor sensor through the viewfinder and $layout print', async ({ width, height, layout, source, output }) => {
    vi.useFakeTimers()
    vi.spyOn(HTMLVideoElement.prototype, 'videoWidth', 'get').mockReturnValue(width)
    vi.spyOn(HTMLVideoElement.prototype, 'videoHeight', 'get').mockReturnValue(height)
    getUserMedia.mockResolvedValue(makeStream().stream)
    const rect = getBoothLayout(layout).photoRects[0]
    const aspectRatio = rect.width / rect.height
    const view = await renderCamera({ aspectRatio })
    const video = view.container.querySelector('video')!
    const viewfinder = video.parentElement!
    expect(Number.parseFloat(viewfinder.style.aspectRatio)).toBeCloseTo(aspectRatio)
    expect(Number.parseFloat(viewfinder.style.maxWidth) / aspectRatio).toBeCloseTo(52)
    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ video: expect.objectContaining({ aspectRatio: { ideal: aspectRatio } }) }))

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    await act(async () => { vi.advanceTimersByTime(3000) })

    expect(context.drawImage).toHaveBeenCalledWith(video, ...source.map(value => expect.closeTo(value)), 0, 0, ...output)
    const [left, top, cropWidth, cropHeight] = context.drawImage.mock.lastCall!.slice(1, 5) as number[]
    // The live CSS cover crop and saved crop discard equal amounts on opposite
    // sides, including portrait sensors that ignore the requested aspect ratio.
    expect(left + cropWidth / 2).toBeCloseTo(width / 2)
    expect(top + cropHeight / 2).toBeCloseTo(height / 2)
    expect(cropWidth / cropHeight).toBeCloseTo(aspectRatio)
    const printed = getPhotoGeometry(output[0], output[1], DEFAULT_PHOTO_CROP, rect).sourceCrop
    expect(printed.x).toBeCloseTo(0)
    expect(printed.y).toBeCloseTo(0)
    expect(printed.width).toBeCloseTo(output[0])
    expect(printed.height).toBeCloseTo(output[1])
    expect(view.onCapture).toHaveBeenCalledOnce()
  })

  it('leaves a rear-camera fallback unmirrored in both preview and capture', async () => {
    vi.useFakeTimers()
    getUserMedia.mockResolvedValue(makeStream('environment').stream)
    const view = await renderCamera()
    expect(view.container.querySelector('video')!.style.transform).toBe('')

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    await act(async () => { vi.advanceTimersByTime(3000) })

    expect(context.translate).not.toHaveBeenCalled()
    expect(context.scale).not.toHaveBeenCalled()
    expect(view.onCapture).toHaveBeenCalledTimes(1)
  })

  it('cancels the countdown without taking a photo, and allows starting again', async () => {
    vi.useFakeTimers()
    const { stream, tracks } = makeStream()
    getUserMedia.mockResolvedValue(stream)
    const view = await renderCamera()

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    await act(async () => { vi.advanceTimersByTime(1000) })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel countdown' }))
    await act(async () => { vi.advanceTimersByTime(5000) })
    expect(view.onCapture).not.toHaveBeenCalled()
    expect(context.drawImage).not.toHaveBeenCalled()
    tracks.forEach((track) => expect(track.stop).not.toHaveBeenCalled())
    expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close camera' }))
    await act(async () => { vi.advanceTimersByTime(3000) })
    expect(view.onCapture).not.toHaveBeenCalled()
    expect(view.onClose).toHaveBeenCalledTimes(1)
    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
  })

  it('ignores an encoded photo if the user closes while encoding is pending', async () => {
    vi.useFakeTimers()
    let finishEncoding!: BlobCallback
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((callback) => { finishEncoding = callback })
    const { stream, tracks } = makeStream()
    getUserMedia.mockResolvedValue(stream)
    const view = await renderCamera()

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    await act(async () => { vi.advanceTimersByTime(3000) })
    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    fireEvent.click(screen.getByRole('button', { name: 'Close camera' }))
    await act(async () => { finishEncoding(new Blob(['photo'], { type: 'image/jpeg' })) })

    expect(view.onCapture).not.toHaveBeenCalled()
    expect(view.onClose).toHaveBeenCalledTimes(1)
  })

  it('releases the stream and offers retry if the frame cannot be encoded', async () => {
    vi.useFakeTimers()
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((callback) => callback(null))
    const { stream, tracks } = makeStream()
    getUserMedia.mockResolvedValue(stream)
    const view = await renderCamera()

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    await act(async () => { vi.advanceTimersByTime(3000) })

    expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t take that photo')
    expect(screen.getByRole('button', { name: 'Try camera again' })).toBeEnabled()
    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    expect(view.onCapture).not.toHaveBeenCalled()
  })

  it('shows Malay guidance and never requests a camera in an insecure context', async () => {
    window.localStorage.setItem('an-gallery-locale', 'ms')
    vi.stubGlobal('isSecureContext', false)
    await renderCamera()

    expect(getUserMedia).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('Kamera tidak tersedia dalam pelayar ini')
    expect(screen.getByRole('button', { name: 'Tutup kamera' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Pilih foto sedia ada' })).toBeEnabled()
  })

  it('takes four separate frames with a fresh three-second countdown for each and delivers the ordered set together', async () => {
    vi.useFakeTimers()
    const encoders: BlobCallback[] = []
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((callback) => { encoders.push(callback) })
    const { stream, tracks } = makeStream()
    getUserMedia.mockResolvedValue(stream)
    const view = await renderCamera({ shotCount: 4 })
    const video = view.container.querySelector('video')!

    fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
    for (let shot = 1; shot <= 4; shot += 1) {
      expect(screen.getByText(`Photo ${shot} of 4`)).toBeVisible()
      expect(screen.getByRole('status', { name: 'Photo in 3' })).toHaveTextContent('3')
      expect(view.container.querySelectorAll('.camera-shot-indicator.is-complete')).toHaveLength(shot - 1)
      await act(async () => { vi.advanceTimersByTime(1000) })
      expect(screen.getByRole('status', { name: 'Photo in 2' })).toHaveTextContent('2')
      await act(async () => { vi.advanceTimersByTime(1000) })
      expect(screen.getByRole('status', { name: 'Photo in 1' })).toHaveTextContent('1')
      expect(context.drawImage).toHaveBeenCalledTimes(shot - 1)
      await act(async () => { vi.advanceTimersByTime(1000) })
      expect(context.drawImage).toHaveBeenCalledTimes(shot)
      expect(context.drawImage).toHaveBeenNthCalledWith(shot, video, expect.closeTo(240), 0, expect.closeTo(1440), 1080, 0, 0, 1440, 1080)
      expect(view.onComplete).not.toHaveBeenCalled()
      expect(view.onCapture).not.toHaveBeenCalled()

      if (shot < 4) {
        expect(video.srcObject).toBe(stream)
        tracks.forEach((track) => expect(track.stop).not.toHaveBeenCalled())
      }
      // Encoding is asynchronous in a browser: the next timer must wait for this frame.
      await act(async () => { vi.advanceTimersByTime(1000) })
      expect(context.drawImage).toHaveBeenCalledTimes(shot)
      await act(async () => { encoders[shot - 1](new Blob([`pose-${shot}`], { type: 'image/jpeg' })) })
      if (shot < 4) {
        // The photo just taken stays up for a beat before the next pose.
        expect(screen.queryByRole('status', { name: 'Photo in 3' })).not.toBeInTheDocument()
        await act(async () => { vi.advanceTimersByTime(1200) })
      }
    }

    expect(getUserMedia).toHaveBeenCalledTimes(1)
    expect(view.onComplete).toHaveBeenCalledTimes(1)
    expect(view.onCapture).not.toHaveBeenCalled()
    const files = view.onComplete.mock.calls[0][0] as File[]
    expect(files).toHaveLength(4)
    expect(new Set(files).size).toBe(4)
    expect(files.map((file) => file.name)).toEqual(['wedding-photo-1.jpg', 'wedding-photo-2.jpg', 'wedding-photo-3.jpg', 'wedding-photo-4.jpg'])
    expect(files.every((file) => file.type === 'image/jpeg')).toBe(true)
    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    expect(video.srcObject).toBeNull()
    vi.useRealTimers()
    expect(await Promise.all(files.map(fileText))).toEqual(['pose-1', 'pose-2', 'pose-3', 'pose-4'])
  })

  it('discards a partially captured session when cancelled between photos', async () => {
    vi.useFakeTimers()
    const { stream, tracks } = makeStream()
    getUserMedia.mockResolvedValue(stream)
    const view = await renderCamera({ shotCount: 4 })

    fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
    // Two 3-second countdowns plus the 1.2-second pause after each photo.
    await act(async () => { vi.advanceTimersByTime(8400) })
    expect(context.drawImage).toHaveBeenCalledTimes(2)
    expect(screen.getByText('Photo 3 of 4')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Cancel session' }))
    await act(async () => { vi.advanceTimersByTime(15000) })

    expect(context.drawImage).toHaveBeenCalledTimes(2)
    expect(view.onCapture).not.toHaveBeenCalled()
    expect(view.onComplete).not.toHaveBeenCalled()
    expect(view.onClose).toHaveBeenCalledTimes(1)
    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
  })

  it('does not restart a cancelled session when a pending frame finishes encoding', async () => {
    vi.useFakeTimers()
    let finishEncoding!: BlobCallback
    vi.mocked(HTMLCanvasElement.prototype.toBlob).mockImplementation((callback) => { finishEncoding = callback })
    const { stream, tracks } = makeStream()
    getUserMedia.mockResolvedValue(stream)
    const view = await renderCamera({ shotCount: 4 })

    fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
    await act(async () => { vi.advanceTimersByTime(3000) })
    fireEvent.click(screen.getByRole('button', { name: 'Cancel session' }))
    await act(async () => {
      finishEncoding(new Blob(['cancelled-pose'], { type: 'image/jpeg' }))
      vi.advanceTimersByTime(15000)
    })

    expect(context.drawImage).toHaveBeenCalledTimes(1)
    expect(view.onComplete).not.toHaveBeenCalled()
    expect(view.onCapture).not.toHaveBeenCalled()
    tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
  })

  it('stops and discards an incomplete set after encoding fails, then retries from the first photo', async () => {
    vi.useFakeTimers()
    const firstCamera = makeStream()
    const retryCamera = makeStream()
    getUserMedia.mockResolvedValueOnce(firstCamera.stream).mockResolvedValueOnce(retryCamera.stream)
    vi.mocked(HTMLCanvasElement.prototype.toBlob)
      .mockImplementationOnce((callback) => callback(new Blob(['discarded-first-pose'], { type: 'image/jpeg' })))
      .mockImplementationOnce((callback) => callback(null))
    const view = await renderCamera({ shotCount: 4 })

    fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
    await act(async () => { vi.advanceTimersByTime(7200) })
    expect(screen.getByRole('alert')).toHaveTextContent('We couldn’t take that photo')
    firstCamera.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    expect(view.onComplete).not.toHaveBeenCalled()
    expect(view.container.querySelectorAll('.camera-shot-indicator.is-complete')).toHaveLength(0)

    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try camera again' })) })
    expect(screen.getByText('Photo 1 of 4')).toBeVisible()
    fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
    await act(async () => { vi.advanceTimersByTime(4 * 3000 + 3 * 1200) })
    expect(view.onComplete).toHaveBeenCalledTimes(1)
    const files = view.onComplete.mock.calls[0][0] as File[]
    expect(files).toHaveLength(4)
    retryCamera.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledTimes(1))
    vi.useRealTimers()
    expect(await Promise.all(files.map(fileText))).toEqual(['photo', 'photo', 'photo', 'photo'])
  })

  it('supports the completion callback for a single retake without also firing the legacy callback', async () => {
    vi.useFakeTimers()
    getUserMedia.mockResolvedValue(makeStream().stream)
    const view = await renderCamera({ shotCount: 1, useOnComplete: true })

    fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
    await act(async () => { vi.advanceTimersByTime(3000) })

    expect(view.onComplete).toHaveBeenCalledTimes(1)
    expect(view.onComplete.mock.calls[0][0]).toHaveLength(1)
    expect(view.onCapture).not.toHaveBeenCalled()
  })

  describe('timer', () => {
    it('offers no timer, 3, 5 and 10 seconds, defaults to 3, and locks the choice while counting down', async () => {
      vi.useFakeTimers()
      getUserMedia.mockResolvedValue(makeStream().stream)
      const view = await renderCamera()

      const timer = screen.getByRole('radiogroup', { name: 'Timer' })
      expect(within(timer).getAllByRole('radio').map((radio) => radio.getAttribute('aria-label'))).toEqual(['No timer', '3-second timer', '5-second timer', '10-second timer'])
      expect(screen.getByRole('radio', { name: '3-second timer' })).toBeChecked()
      expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/after a 3-second countdown/)

      fireEvent.click(screen.getByRole('radio', { name: '10-second timer' }))
      expect(screen.getByRole('radio', { name: '10-second timer' })).toBeChecked()
      expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/after a 10-second countdown/)

      fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
      expect(screen.getByRole('status', { name: 'Photo in 10' })).toBeInTheDocument()
      expect(screen.getByRole('radio', { name: '5-second timer' })).toBeDisabled()
      await act(async () => { vi.advanceTimersByTime(9000) })
      expect(screen.getByRole('status', { name: 'Photo in 1' })).toBeInTheDocument()
      expect(view.onCapture).not.toHaveBeenCalled()
      await act(async () => { vi.advanceTimersByTime(1000) })
      expect(view.onCapture).toHaveBeenCalledOnce()
    })

    it('takes the photo the moment the shutter is tapped when the timer is off', async () => {
      getUserMedia.mockResolvedValue(makeStream().stream)
      const view = await renderCamera()

      fireEvent.click(screen.getByRole('radio', { name: 'No timer' }))
      expect(screen.getByRole('dialog')).toHaveAccessibleDescription(/taken the moment you tap/)
      fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))

      expect(screen.queryByRole('status', { name: /Photo in/ })).not.toBeInTheDocument()
      expect(context.drawImage).toHaveBeenCalledOnce()
      expect(view.onCapture).toHaveBeenCalledOnce()
    })

    it('runs a session with the timer off as quick shots separated only by the pause to look', async () => {
      vi.useFakeTimers()
      getUserMedia.mockResolvedValue(makeStream().stream)
      const view = await renderCamera({ shotCount: 4 })

      fireEvent.click(screen.getByRole('radio', { name: 'No timer' }))
      fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
      expect(context.drawImage).toHaveBeenCalledTimes(1)
      await act(async () => { vi.advanceTimersByTime(1199) })
      expect(context.drawImage).toHaveBeenCalledTimes(1)
      await act(async () => { vi.advanceTimersByTime(1) })
      expect(context.drawImage).toHaveBeenCalledTimes(2)
      await act(async () => { vi.advanceTimersByTime(2400) })
      expect(context.drawImage).toHaveBeenCalledTimes(4)
      expect(view.onComplete).toHaveBeenCalledOnce()
      expect(view.onComplete.mock.calls[0][0]).toHaveLength(4)
    })
  })

  describe('capture feedback', () => {
    it('flashes the screen, vibrates and plays a synthesised shutter right after the frame is taken', async () => {
      vi.useFakeTimers()
      const vibrate = vi.fn(() => true)
      vi.stubGlobal('navigator', { mediaDevices: { getUserMedia }, vibrate })
      const audio = installAudio()
      getUserMedia.mockResolvedValue(makeStream().stream)
      const view = await renderCamera()

      expect(screen.getByRole('button', { name: 'Shutter sound' })).toHaveAttribute('aria-pressed', 'true')
      fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
      // Phones only play sound that a tap unlocked; the shutter itself fires from a timer.
      expect(audio).toHaveLength(1)
      expect(audio[0].resume).toHaveBeenCalled()
      await act(async () => { vi.advanceTimersByTime(2999) })
      expect(view.container.querySelector('.camera-flash')).toBeNull()
      expect(vibrate).not.toHaveBeenCalled()
      expect(audio[0].createBiquadFilter).not.toHaveBeenCalled()

      await act(async () => { vi.advanceTimersByTime(1) })
      expect(view.onCapture).toHaveBeenCalledOnce()
      expect(vibrate).toHaveBeenCalledWith(40)
      // The flash comes after the frame is drawn, so it never whitens the photo.
      expect(context.drawImage.mock.invocationCallOrder[0]).toBeLessThan(vibrate.mock.invocationCallOrder[0])
      expect(view.container.querySelector('.camera-flash')).toBeInTheDocument()
      expect(audio[0].createBiquadFilter).toHaveBeenCalledTimes(2)

      await act(async () => { vi.advanceTimersByTime(150) })
      expect(view.container.querySelector('.camera-flash')).toBeNull()
      view.unmount()
      expect(audio[0].close).toHaveBeenCalledOnce()
    })

    it('skips the flash under reduced motion but still takes the photo', async () => {
      vi.useFakeTimers()
      const matchMedia = vi.fn(() => ({ matches: true }))
      vi.stubGlobal('matchMedia', matchMedia)
      getUserMedia.mockResolvedValue(makeStream().stream)
      const view = await renderCamera()

      fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
      await act(async () => { vi.advanceTimersByTime(3000) })

      expect(matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
      expect(view.container.querySelector('.camera-flash')).toBeNull()
      expect(view.onCapture).toHaveBeenCalledOnce()
    })

    it('remembers a muted shutter for the next visit and stays silent', async () => {
      vi.useFakeTimers()
      const audio = installAudio()
      getUserMedia.mockResolvedValue(makeStream().stream)
      const view = await renderCamera()

      fireEvent.click(screen.getByRole('button', { name: 'Shutter sound' }))
      expect(screen.getByRole('button', { name: 'Shutter sound' })).toHaveAttribute('aria-pressed', 'false')
      expect(window.localStorage.getItem('an-gallery-camera-sound')).toBe('off')
      fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
      await act(async () => { vi.advanceTimersByTime(3000) })
      expect(view.onCapture).toHaveBeenCalledOnce()
      expect(audio).toHaveLength(0)
      view.unmount()

      await renderCamera()
      expect(screen.getByRole('button', { name: 'Shutter sound' })).toHaveAttribute('aria-pressed', 'false')
    })

    it('keeps the sound choice working for the visit when storage is blocked', async () => {
      vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError') })
      vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new DOMException('Blocked', 'SecurityError') })
      getUserMedia.mockResolvedValue(makeStream().stream)
      await renderCamera()

      const sound = screen.getByRole('button', { name: 'Shutter sound' })
      expect(sound).toHaveAttribute('aria-pressed', 'true')
      fireEvent.click(sound)
      expect(sound).toHaveAttribute('aria-pressed', 'false')
    })
  })

  describe('four-pose session', () => {
    it('prompts each pose and holds each new photo for 1.2 s, unmirrored, before counting down again', async () => {
      vi.useFakeTimers()
      const urls = stubObjectUrls()
      getUserMedia.mockResolvedValue(makeStream().stream)
      const view = await renderCamera({ shotCount: 4 })
      const pose = () => view.container.querySelector('.camera-pose')

      expect(pose()).toHaveTextContent('Heart hands')
      expect(screen.getByText('Photo 1 of 4').closest('[role="status"]')).toHaveTextContent('Pose: Heart hands')
      fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
      await act(async () => { vi.advanceTimersByTime(3000) })

      const still = screen.getByRole('img', { name: 'Photo 1, just taken' })
      expect(still).toHaveAttribute('src', 'blob:shot-1')
      expect(still).not.toHaveStyle({ transform: 'scaleX(-1)' })
      expect(screen.getByText('Photo 1 saved · Next: Peace signs')).toBeInTheDocument()
      expect(pose()).toBeNull()
      expect(screen.queryByRole('status', { name: /Photo in/ })).not.toBeInTheDocument()
      await act(async () => { vi.advanceTimersByTime(1199) })
      expect(screen.getByRole('img', { name: 'Photo 1, just taken' })).toBeInTheDocument()

      await act(async () => { vi.advanceTimersByTime(1) })
      expect(screen.queryByRole('img', { name: 'Photo 1, just taken' })).not.toBeInTheDocument()
      expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:shot-1')
      expect(screen.getByRole('status', { name: 'Photo in 3' })).toBeInTheDocument()
      expect(pose()).toHaveTextContent('Peace signs')
      expect(screen.getByText('Photo 2 of 4').closest('[role="status"]')).toHaveTextContent('Pose: Peace signs')

      await act(async () => { vi.advanceTimersByTime(3000) })
      expect(screen.getByText('Photo 2 saved · Next: Cheek to cheek')).toBeInTheDocument()
      await act(async () => { vi.advanceTimersByTime(1200) })
      expect(pose()).toHaveTextContent('Cheek to cheek')
      await act(async () => { vi.advanceTimersByTime(3000) })
      expect(screen.getByText('Photo 3 saved · Next: Group hug')).toBeInTheDocument()
      await act(async () => { vi.advanceTimersByTime(1200) })
      expect(pose()).toHaveTextContent('Group hug')
      await act(async () => { vi.advanceTimersByTime(3000) })

      // The last photo completes the strip straight away.
      expect(urls.createObjectURL).toHaveBeenCalledTimes(3)
      expect(urls.revokeObjectURL).toHaveBeenCalledTimes(3)
      expect(view.onComplete).toHaveBeenCalledOnce()
    })

    it('releases the held photo and stops when the session is cancelled during the pause', async () => {
      vi.useFakeTimers()
      const urls = stubObjectUrls()
      const { stream, tracks } = makeStream()
      getUserMedia.mockResolvedValue(stream)
      const view = await renderCamera({ shotCount: 4 })

      fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
      await act(async () => { vi.advanceTimersByTime(3600) })
      expect(screen.getByRole('img', { name: 'Photo 1, just taken' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Cancel session' }))
      await act(async () => { vi.advanceTimersByTime(15000) })

      expect(urls.revokeObjectURL).toHaveBeenCalledWith('blob:shot-1')
      expect(context.drawImage).toHaveBeenCalledOnce()
      expect(view.onComplete).not.toHaveBeenCalled()
      expect(view.onClose).toHaveBeenCalledOnce()
      tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce())
    })

    it('still pauses between photos when the browser cannot make a preview link', async () => {
      vi.useFakeTimers()
      Object.defineProperty(URL, 'createObjectURL', { configurable: true, writable: true, value: () => { throw new TypeError('Unsupported') } })
      getUserMedia.mockResolvedValue(makeStream().stream)
      await renderCamera({ shotCount: 4 })

      fireEvent.click(screen.getByRole('button', { name: 'Start 4-photo session' }))
      await act(async () => { vi.advanceTimersByTime(3000) })
      expect(screen.queryByRole('img', { name: 'Photo 1, just taken' })).not.toBeInTheDocument()
      expect(screen.getByText('Photo 1 saved · Next: Peace signs')).toBeInTheDocument()
      expect(screen.queryByRole('alert')).not.toBeInTheDocument()
      await act(async () => { vi.advanceTimersByTime(1200) })
      expect(screen.getByRole('status', { name: 'Photo in 3' })).toBeInTheDocument()
    })

    it('prompts the poses in Malay', async () => {
      window.localStorage.setItem('an-gallery-locale', 'ms')
      vi.useFakeTimers()
      getUserMedia.mockResolvedValue(makeStream().stream)
      const view = await renderCamera({ shotCount: 4 })

      expect(view.container.querySelector('.camera-pose')).toHaveTextContent('Tangan bentuk hati')
      expect(screen.getByRole('radiogroup', { name: 'Pemasa' })).toBeInTheDocument()
      fireEvent.click(screen.getByRole('button', { name: 'Mulakan sesi 4 foto' }))
      await act(async () => { vi.advanceTimersByTime(3000) })
      expect(screen.getByText('Foto 1 disimpan · Seterusnya: Tanda peace')).toBeInTheDocument()
      await act(async () => { vi.advanceTimersByTime(1200) })
      expect(view.container.querySelector('.camera-pose')).toHaveTextContent('Tanda peace')
    })
  })

  describe('switching cameras', () => {
    it('stops the front camera before asking for the rear one, and keeps rear photos unmirrored', async () => {
      vi.useFakeTimers()
      const front = makeStream('user')
      const rear = makeStream('environment')
      let frontStoppedFirst = false
      getUserMedia.mockResolvedValueOnce(front.stream).mockImplementationOnce(async () => {
        frontStoppedFirst = front.tracks.every((track) => track.stop.mock.calls.length === 1)
        return rear.stream
      })
      const view = await renderCamera()
      const video = view.container.querySelector('video')!
      expect(video.style.transform).toBe('scaleX(-1)')

      fireEvent.click(screen.getByRole('button', { name: 'Switch camera' }))
      await settle()

      expect(frontStoppedFirst).toBe(true)
      expect(getUserMedia).toHaveBeenLastCalledWith({ audio: false, video: { facingMode: { exact: 'environment' }, ...SIZE } })
      expect(video.srcObject).toBe(rear.stream)
      expect(video.style.transform).toBe('')
      fireEvent.click(screen.getByRole('button', { name: 'Take photo' }))
      expect(screen.getByRole('button', { name: 'Switch camera' })).toBeDisabled()
      await act(async () => { vi.advanceTimersByTime(3000) })
      expect(context.scale).not.toHaveBeenCalled()
      expect(view.onCapture).toHaveBeenCalledOnce()
      rear.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce())
    })

    it('switches back to the front camera and mirrors the preview again', async () => {
      const front = makeStream('user')
      const rear = makeStream('environment')
      const frontAgain = makeStream('user')
      getUserMedia.mockResolvedValueOnce(front.stream).mockResolvedValueOnce(rear.stream).mockResolvedValueOnce(frontAgain.stream)
      const view = await renderCamera()
      const video = view.container.querySelector('video')!

      fireEvent.click(screen.getByRole('button', { name: 'Switch camera' }))
      await settle()
      fireEvent.click(screen.getByRole('button', { name: 'Switch camera' }))
      await settle()

      expect(getUserMedia).toHaveBeenLastCalledWith({ audio: false, video: { facingMode: { exact: 'user' }, ...SIZE } })
      rear.tracks.forEach((track) => expect(track.stop).toHaveBeenCalledOnce())
      expect(video.srcObject).toBe(frontAgain.stream)
      expect(video.style.transform).toBe('scaleX(-1)')
    })

    it('falls back to the other camera by device when an exact rear camera is refused', async () => {
      const front = makeStream('user', { deviceId: 'front-id' })
      const rear = makeStream('environment', { deviceId: 'rear-id' })
      const enumerateDevices = vi.fn().mockResolvedValue([
        { kind: 'videoinput', deviceId: 'front-id' },
        { kind: 'audioinput', deviceId: 'microphone' },
        { kind: 'videoinput', deviceId: 'rear-id' },
      ])
      vi.stubGlobal('navigator', { mediaDevices: { getUserMedia, enumerateDevices } })
      getUserMedia
        .mockResolvedValueOnce(front.stream)
        .mockRejectedValueOnce(new DOMException('No camera matches', 'OverconstrainedError'))
        .mockResolvedValueOnce(rear.stream)
      const view = await renderCamera()

      fireEvent.click(screen.getByRole('button', { name: 'Switch camera' }))
      await settle()

      expect(getUserMedia).toHaveBeenNthCalledWith(2, { audio: false, video: { facingMode: { exact: 'environment' }, ...SIZE } })
      expect(getUserMedia).toHaveBeenNthCalledWith(3, { audio: false, video: { ...SIZE, deviceId: { exact: 'rear-id' } } })
      const video = view.container.querySelector('video')!
      expect(video.srcObject).toBe(rear.stream)
      expect(video.style.transform).toBe('')
      expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled()
    })

    it('reopens the same camera and says so when there is no other camera', async () => {
      const first = makeStream('user')
      const again = makeStream('user')
      getUserMedia
        .mockResolvedValueOnce(first.stream)
        .mockRejectedValueOnce(new DOMException('No camera matches', 'OverconstrainedError'))
        .mockResolvedValueOnce(again.stream)
      const view = await renderCamera()

      fireEvent.click(screen.getByRole('button', { name: 'Switch camera' }))
      await settle()

      expect(getUserMedia).toHaveBeenNthCalledWith(3, { audio: false, video: { facingMode: { ideal: 'user' }, ...SIZE } })
      expect(screen.getByText('We couldn’t find another camera on this device.')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Switch camera' })).not.toBeInTheDocument()
      expect(view.container.querySelector('video')!.style.transform).toBe('scaleX(-1)')
      expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled()
    })

    it('stops at a refused permission instead of trying other cameras', async () => {
      const enumerateDevices = vi.fn().mockResolvedValue([{ kind: 'videoinput', deviceId: 'a' }, { kind: 'videoinput', deviceId: 'b' }])
      vi.stubGlobal('navigator', { mediaDevices: { getUserMedia, enumerateDevices } })
      getUserMedia.mockResolvedValueOnce(makeStream('user', { deviceId: 'a' }).stream).mockRejectedValueOnce(new DOMException('Denied', 'NotAllowedError'))
      await renderCamera()

      fireEvent.click(screen.getByRole('button', { name: 'Switch camera' }))
      await settle()

      expect(getUserMedia).toHaveBeenCalledTimes(2)
      expect(screen.getByRole('alert')).toHaveTextContent('Allow camera access in your browser settings')
    })

    it('hides the switch when the device has only one camera', async () => {
      const enumerateDevices = vi.fn().mockResolvedValue([{ kind: 'videoinput', deviceId: 'only' }, { kind: 'audioinput', deviceId: 'microphone' }])
      vi.stubGlobal('navigator', { mediaDevices: { getUserMedia, enumerateDevices } })
      getUserMedia.mockResolvedValue(makeStream().stream)
      await renderCamera()

      expect(enumerateDevices).toHaveBeenCalled()
      expect(screen.queryByRole('button', { name: 'Switch camera' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled()
    })
  })

  describe('torch', () => {
    it('appears only for a camera that reports a torch, and keeps its own on/off state', async () => {
      const front = makeStream('user')
      const rear = makeStream('environment', { torch: true })
      getUserMedia.mockResolvedValueOnce(front.stream).mockResolvedValueOnce(rear.stream)
      await renderCamera()
      expect(screen.queryByRole('button', { name: 'Torch' })).not.toBeInTheDocument()

      fireEvent.click(screen.getByRole('button', { name: 'Switch camera' }))
      await settle()
      const torch = screen.getByRole('button', { name: 'Torch' })
      expect(torch).toHaveAttribute('aria-pressed', 'false')

      await act(async () => { fireEvent.click(torch) })
      expect(rear.applyConstraints).toHaveBeenLastCalledWith({ advanced: [{ torch: true }] })
      expect(torch).toHaveAttribute('aria-pressed', 'true')
      await act(async () => { fireEvent.click(torch) })
      expect(rear.applyConstraints).toHaveBeenLastCalledWith({ advanced: [{ torch: false }] })
      expect(torch).toHaveAttribute('aria-pressed', 'false')
    })

    it('withdraws the torch if the camera refuses it', async () => {
      const rear = makeStream('environment', { torch: true })
      rear.applyConstraints.mockRejectedValue(new DOMException('No torch', 'NotSupportedError'))
      getUserMedia.mockResolvedValue(rear.stream)
      await renderCamera()

      await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Torch' })) })

      expect(screen.queryByRole('button', { name: 'Torch' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Take photo' })).toBeEnabled()
    })
  })

  describe('when the camera cannot open', () => {
    it('offers a photo instead, alongside retry', async () => {
      getUserMedia.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'))
      const view = await renderCamera({ withChoosePhoto: true })

      expect(screen.getByRole('button', { name: 'Try camera again' })).toBeEnabled()
      fireEvent.click(screen.getByRole('button', { name: 'Choose a photo instead' }))

      expect(view.onChoosePhoto).toHaveBeenCalledOnce()
      expect(view.onClose).not.toHaveBeenCalled()
      expect(screen.getByRole('alert')).not.toHaveTextContent('Safari or Chrome')
    })

    it('closes the camera from "Choose a photo instead" when there is no picker to open', async () => {
      getUserMedia.mockRejectedValue(new DOMException('In use', 'NotReadableError'))
      const view = await renderCamera()

      expect(screen.getByRole('alert')).toHaveTextContent('Close any other app using it')
      fireEvent.click(screen.getByRole('button', { name: 'Choose a photo instead' }))
      expect(view.onClose).toHaveBeenCalledOnce()
    })

    it.each([
      ['WhatsApp', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 WhatsApp/2.24.20'],
      ['Instagram', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 350.0.0.0'],
      ['Facebook', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0]'],
      ['LINE', 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 Line/14.18.0'],
      ['Telegram', 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36 Telegram-Android/11.2'],
    ])('suggests Safari or Chrome inside the %s in-app browser', async (_app, userAgent) => {
      vi.stubGlobal('navigator', { mediaDevices: { getUserMedia }, userAgent })
      getUserMedia.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'))
      await renderCamera()

      expect(screen.getByRole('alert')).toHaveTextContent('open it in Safari or Chrome')
    })

    it('gives no in-app advice in an ordinary mobile browser', async () => {
      vi.stubGlobal('navigator', { mediaDevices: { getUserMedia }, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36' })
      getUserMedia.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'))
      await renderCamera()

      expect(screen.getByRole('alert')).not.toHaveTextContent('Safari or Chrome')
    })

    it('gives the in-app advice in Malay', async () => {
      window.localStorage.setItem('an-gallery-locale', 'ms')
      vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit/605.1.15 Mobile/15E148 WhatsApp/2.24.20' })
      await renderCamera({ withChoosePhoto: true })

      expect(screen.getByRole('alert')).toHaveTextContent('Kamera tidak tersedia dalam pelayar ini')
      expect(screen.getByRole('alert')).toHaveTextContent('buka halaman ini dalam Safari atau Chrome')
      expect(screen.getByRole('button', { name: 'Pilih foto sedia ada' })).toBeEnabled()
    })
  })
})

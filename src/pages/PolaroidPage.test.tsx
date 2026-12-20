import { useEffect } from 'react'
import { act, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LocaleProvider } from '../context/LocaleContext'
import { GalleryVisibilityContext, type GalleryVisibilityContextValue } from '../context/gallery-visibility-context'
import type { PrepareUploadRequest, PublicGalleryConfig } from '../../shared/contracts'
import type { BoothPhoto, BoothSettings, LoadedPhoto } from '../features/polaroid/types'
import PolaroidPage from './PolaroidPage'

const engine = vi.hoisted(() => ({
  load: vi.fn(), draw: vi.fn(), export: vi.fn(), bundle: vi.fn(), save: vi.fn(), loadDraft: vi.fn(), saveDraft: vi.fn(), clearDraft: vi.fn(),
  session: vi.fn(), prepare: vi.fn(), transfer: vi.fn(), refresh: vi.fn(), camera: vi.fn(),
}))
vi.mock('../features/polaroid/render', async importOriginal => {
  const actual = await importOriginal<typeof import('../features/polaroid/render')>()
  return { ...actual, loadPolaroidPhoto: engine.load, drawPhotobooth: engine.draw, exportPhotobooth: engine.export, exportPrintBundle: engine.bundle }
})
vi.mock('../features/polaroid/CameraCapture', () => ({
  CameraCapture: ({ shotCount = 1, aspectRatio, onComplete, onClose, onChoosePhoto }: { shotCount?: 1 | 4; aspectRatio?: number; onComplete: (files: File[]) => void; onClose: () => void; onChoosePhoto?: () => void }) => {
    engine.camera(shotCount, aspectRatio)
    return <div role="dialog" aria-label="Camera">
      <button onClick={() => onComplete(Array.from({ length: shotCount }, (_, index) => new File([`camera-${index + 1}`], `camera-${index + 1}.jpg`, { type: 'image/jpeg' })))}>Complete {shotCount}-photo session</button>
      <button onClick={onClose}>Cancel camera</button>
      <button onClick={onChoosePhoto}>Choose a photo instead</button>
    </div>
  },
}))
vi.mock('../features/polaroid/studio/draftStore', () => ({ loadDraft: engine.loadDraft, saveDraft: engine.saveDraft, clearDraft: engine.clearDraft }))
vi.mock('../features/polaroid/studio/savePrint', () => ({ savePrintFile: engine.save }))
vi.mock('../services/api', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/api')>()
  return { ...actual, startBoothSession: engine.session, prepareUploads: engine.prepare }
})
vi.mock('../services/upload', async importOriginal => {
  const actual = await importOriginal<typeof import('../services/upload')>()
  return { ...actual, uploadQueueItem: engine.transfer }
})
vi.mock('../components/upload/TurnstileWidget', () => ({
  TurnstileWidget: ({ onToken }: { onToken: (token: string) => void }) => { useEffect(() => onToken('turnstile-token'), [onToken]); return null },
}))

const photo = (width = 1600, height = 1200) => ({ source: document.createElement('canvas'), width, height, dispose: vi.fn() }) satisfies LoadedPhoto
const file = (name = 'photo.jpg') => new File([name], name, { type: 'image/jpeg' })
const chooser = () => document.querySelector<HTMLInputElement>('input[type=file]')!
/** The live preview's draws (frame thumbnails render too, without slot caching). */
const previewDraws = () => engine.draw.mock.calls.filter(call => (call[3] as { cacheSlots?: boolean } | undefined)?.cacheSlots !== false)
const lastSettings = () => previewDraws().at(-1)![2] as BoothSettings
const lastPhotos = () => previewDraws().at(-1)![1] as (BoothPhoto | null)[]

function policy(mode: PublicGalleryConfig['mode'] = 'solemnisation', uploadsEnabled = true): PublicGalleryConfig {
  const events = (['solemnisation', 'reception'] as const).filter(slug => mode === 'both' || slug === mode).map(slug => ({
    id: `event-${slug}`, slug, name: slug, eventDate: slug === 'solemnisation' ? '2027-08-21' : '2027-08-22', displayName: slug, uploadEnabled: true,
  }))
  return { mode, revision: 'revision-1', events, uploadsEnabled, serverTime: '2027-08-21T00:00:00.000Z', validUntil: '2027-08-21T00:00:30.000Z', nextTransitionAt: null }
}

function setup(config: PublicGalleryConfig | null = policy()) {
  const user = userEvent.setup()
  const status: GalleryVisibilityContextValue['status'] = config ? 'ready' : 'loading'
  engine.refresh.mockImplementation(async () => { if (!config) throw new Error('offline'); return config })
  const tree = <LocaleProvider><GalleryVisibilityContext.Provider value={{ config, status, stale: false, refresh: engine.refresh }}><MemoryRouter initialEntries={['/photobooth']}><PolaroidPage /></MemoryRouter></GalleryVisibilityContext.Provider></LocaleProvider>
  return { user, ...render(tree) }
}

async function chooseFromRoll(user: ReturnType<typeof userEvent.setup>, files: File[]) {
  await user.click(screen.getByRole('button', { name: /Choose from your photos/ }))
  await user.upload(chooser(), files)
}

beforeEach(() => {
  vi.resetAllMocks()
  engine.load.mockImplementation(async () => photo())
  engine.draw.mockResolvedValue(undefined)
  engine.export.mockResolvedValue(new Blob(['print'], { type: 'image/jpeg' }))
  engine.bundle.mockResolvedValue({ print: new Blob(['print'], { type: 'image/jpeg' }), derivatives: [], width: 900, height: 2700 })
  engine.save.mockResolvedValue('shared')
  engine.loadDraft.mockResolvedValue(null)
  engine.saveDraft.mockResolvedValue(undefined)
  engine.clearDraft.mockResolvedValue(undefined)
  engine.session.mockResolvedValue({ token: 'booth-token', serial: 'AN-7K2Q', expiresAt: new Date(Date.now() + 3_600_000).toISOString() })
  engine.prepare.mockImplementation(async (payload: PrepareUploadRequest) => ({ uploads: payload.files.map(item => ({ clientId: item.clientId, mediaId: 'media-1', original: { url: 'mock://upload', requiredHeaders: {}, expiresAt: new Date(Date.now() + 600_000).toISOString() } })) }))
  engine.transfer.mockResolvedValue({ mediaId: 'media-1', status: 'pending' })
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ clearRect: vi.fn(), drawImage: vi.fn(), fillRect: vi.fn(), getImageData: vi.fn(() => ({ data: new Uint8ClampedArray(4) })), putImageData: vi.fn() } as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AA==')
  vi.stubGlobal('URL', class extends URL { static createObjectURL = vi.fn(() => 'blob:print'); static revokeObjectURL = vi.fn() })
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); window.localStorage.clear() })

describe('Wedding photo booth: starting', () => {
  it('opens on a start screen with three clear ways to begin', () => {
    setup()
    expect(screen.getByRole('heading', { name: /Make your Polaroid/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Snap a Polaroid/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Photo strip/ })).toBeEnabled()
    expect(screen.getByRole('button', { name: /Choose from your photos/ })).toBeEnabled()
    expect(screen.getByText(/Nothing is shared until you send it/)).toBeInTheDocument()
  })

  it.each([
    ['a portrait photo becomes a Polaroid', [photo(1200, 1600)], 'single'],
    ['a landscape photo becomes a Wide Polaroid', [photo(2400, 1500)], 'wide'],
    ['four photos become a photo strip', [photo(), photo(), photo(), photo()], 'strip'],
  ] as const)('chooses the layout from the camera roll: %s', async (_, photos, layout) => {
    photos.forEach(entry => engine.load.mockResolvedValueOnce(entry))
    const { user } = setup()
    await chooseFromRoll(user, photos.map((_, index) => file(`pick-${index}.jpg`)))
    await waitFor(() => expect(lastSettings().layout).toBe(layout))
    expect(lastPhotos().filter(Boolean)).toHaveLength(photos.length)
    expect(screen.getByRole('button', { name: /Send to the wall/ })).toBeEnabled()
  })

  it('asks for the missing photos when two are chosen for a strip', async () => {
    const { user } = setup()
    await chooseFromRoll(user, [file('one.jpg'), file('two.jpg')])
    expect(await screen.findByText('Add 2 more photos')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Save to phone/ })).toBeDisabled()
    expect(screen.getByRole('tab', { name: 'Photos' })).toHaveAttribute('aria-selected', 'true')
  })

  it('takes one photo for a Polaroid and four poses for a strip', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: /Photo strip/ }))
    expect(engine.camera).toHaveBeenLastCalledWith(4, 756 / 567)
    await user.click(screen.getByRole('button', { name: 'Complete 4-photo session' }))
    await waitFor(() => expect(lastPhotos().filter(Boolean)).toHaveLength(4))
    expect(lastSettings().layout).toBe('strip')
  })

  it('lets a guest whose camera fails choose a photo instead, in the same tap', async () => {
    const { user } = setup()
    const click = vi.spyOn(chooser(), 'click')
    await user.click(screen.getByRole('button', { name: /Snap a Polaroid/ }))
    expect(engine.camera).toHaveBeenLastCalledWith(1, 1)
    await user.click(screen.getByRole('button', { name: 'Choose a photo instead' }))
    expect(screen.queryByRole('dialog', { name: 'Camera' })).not.toBeInTheDocument()
    expect(click).toHaveBeenCalled()
  })

  it('offers to continue a saved draft and restores each photo to its slot', async () => {
    engine.loadDraft.mockResolvedValue({ version: 1, savedAt: Date.now(), settings: { layout: 'single', frame: 'airmail', caption: 'Back again' }, slots: [{ file: file('saved.jpg'), crop: { zoom: 2, positionX: 0.4, positionY: 0, rotation: 90 } }, null, null, null] })
    const { user } = setup()
    await user.click(await screen.findByRole('button', { name: 'Continue' }))
    await waitFor(() => expect(lastSettings()).toMatchObject({ layout: 'single', frame: 'airmail', caption: 'Back again' }))
    expect(lastPhotos()[0]?.crop).toMatchObject({ zoom: 2, positionX: 0.4, rotation: 90 })
  })
})

describe('Wedding photo booth: studio', () => {
  async function studio(config = policy()) {
    const view = setup(config)
    engine.load.mockImplementation(async () => photo(1200, 1600))
    await chooseFromRoll(view.user, [file('portrait.jpg')])
    await waitFor(() => expect(lastSettings().layout).toBe('single'))
    return view
  }

  it('updates the live print for frame, look and words', async () => {
    const { user } = await studio()
    await user.click(screen.getByRole('tab', { name: 'Frame' }))
    await user.click(screen.getByRole('radio', { name: 'Boarding pass' }))
    await waitFor(() => expect(lastSettings().frame).toBe('boarding'))
    await user.click(screen.getByRole('tab', { name: 'Look' }))
    await user.click(screen.getByRole('radio', { name: 'Golden hour' }))
    await user.click(screen.getByRole('checkbox', { name: 'Light leak' }))
    await waitFor(() => expect(lastSettings()).toMatchObject({ finish: 'golden', leak: true }))
    await user.click(screen.getByRole('tab', { name: 'Words' }))
    await user.type(screen.getByRole('textbox', { name: /A few words/ }), 'Table 12')
    await user.click(screen.getByRole('radio', { name: 'Handwritten' }))
    await user.click(screen.getByRole('radio', { name: 'Wax seal' }))
    await waitFor(() => expect(lastSettings()).toMatchObject({ caption: 'Table 12', captionFont: 'hand', stamp: 'seal', celebration: 'solemnisation', serial: 'AN-7K2Q' }))
  })

  it('applies a whole Couple’s pick in one tap', async () => {
    const { user } = await studio()
    await user.click(screen.getByRole('tab', { name: 'Frame' }))
    await user.click(screen.getByRole('button', { name: 'After dark' }))
    await waitFor(() => expect(lastSettings()).toMatchObject({ frame: 'midnight', finish: 'mono', captionFont: 'serif', stamp: 'seal' }))
    expect(screen.getByRole('button', { name: 'After dark' })).toHaveAttribute('aria-pressed', 'true')
  })

  it('offers only frames that suit the layout', async () => {
    const { user } = await studio()
    await user.click(screen.getByRole('tab', { name: 'Frame' }))
    expect(screen.queryByRole('radio', { name: '35 mm film' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Layout' }))
    await user.click(screen.getByRole('button', { name: /Photo strip/ }))
    await user.click(screen.getByRole('tab', { name: 'Frame' }))
    expect(screen.getByRole('radio', { name: '35 mm film' })).toBeInTheDocument()
  })

  it('saves the finished print as a JPEG through the phone’s share sheet', async () => {
    const { user } = await studio()
    await user.click(screen.getByRole('button', { name: /Save to phone/ }))
    await waitFor(() => expect(engine.save).toHaveBeenCalled())
    const saved = engine.save.mock.calls[0][0] as File
    expect(saved.type).toBe('image/jpeg')
    expect(saved.name).toMatch(/^aleem-nurulain-single-.+\.jpg$/)
    expect(await screen.findByText(/Saved\./)).toBeInTheDocument()
  })

  it('shows the print for a press-and-hold save when the phone cannot share files', async () => {
    engine.save.mockResolvedValue('preview')
    const { user } = await studio()
    await user.click(screen.getByRole('button', { name: /Save to phone/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Save to phone' })
    expect(within(dialog).getByText(/Press and hold the print/)).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: 'Download instead' })).toHaveAttribute('href', 'blob:print')
  })

  it('keeps sending closed while uploads are closed, but saving open', async () => {
    await studio(policy('solemnisation', false))
    expect(screen.getByRole('button', { name: /Send to the wall/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /Save to phone/ })).toBeEnabled()
    expect(screen.getByText(/Sending is closed for this date/)).toBeInTheDocument()
  })

  it('asks for the wedding date when both days are open', async () => {
    const { user } = await studio(policy('both'))
    expect(screen.getByRole('button', { name: /Save to phone/ })).toBeDisabled()
    await user.click(screen.getByRole('tab', { name: 'Words' }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Wedding date' }), 'reception')
    await waitFor(() => expect(screen.getByRole('button', { name: /Save to phone/ })).toBeEnabled())
    expect(lastSettings().celebration).toBe('reception')
  })

  it('sends one finished print with its booth details and shows a receipt', async () => {
    const { user } = await studio()
    await user.click(screen.getByRole('button', { name: /Send to the wall/ }))
    const sheet = await screen.findByRole('dialog', { name: /Send to the wedding wall/ })
    await user.type(within(sheet).getByRole('textbox', { name: /Your name/ }), 'Auntie Mariam')
    await user.click(within(sheet).getByRole('button', { name: 'Send my print' }))
    expect(await within(sheet).findByText('Received with love.')).toBeInTheDocument()
    const payload = engine.prepare.mock.calls[0][0] as PrepareUploadRequest
    expect(payload.files).toHaveLength(1)
    expect(payload.files[0]).toMatchObject({ mimeType: 'image/jpeg', mediaType: 'photo', width: 900, height: 2700 })
    expect(payload).toMatchObject({ eventSlug: 'solemnisation', guestName: 'Auntie Mariam', print: { layout: 'single', frame: 'ivory', templateVersion: 2, boothToken: 'booth-token' } })
    expect(JSON.parse(window.localStorage.getItem('an-my-prints') || '[]')).toEqual([expect.objectContaining({ mediaId: 'media-1', status: 'pending' })])
    expect(window.localStorage.getItem('an-guest-name')).toBe('Auntie Mariam')
  })

  it('keeps the prepared upload and retries the transfer after a dropped connection', async () => {
    const { UploadTransferError } = await import('../services/upload')
    engine.transfer.mockRejectedValueOnce(new UploadTransferError('NETWORK_INTERRUPTED', 'lost')).mockResolvedValueOnce({ mediaId: 'media-1', status: 'pending' })
    const { user } = await studio()
    await user.click(screen.getByRole('button', { name: /Send to the wall/ }))
    const sheet = await screen.findByRole('dialog', { name: /Send to the wedding wall/ })
    await user.click(within(sheet).getByRole('button', { name: 'Send my print' }))
    await user.click(await within(sheet).findByRole('button', { name: 'Try again' }))
    expect(await within(sheet).findByText('Received with love.')).toBeInTheDocument()
    expect(engine.prepare).toHaveBeenCalledTimes(1)
    expect(engine.transfer.mock.calls[1][2]).toEqual({ refreshBeforeUpload: true })
  })

  it('persists the draft while editing', async () => {
    await studio()
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 700)) })
    expect(engine.saveDraft).toHaveBeenCalledWith(expect.objectContaining({ slots: [expect.objectContaining({ file: expect.any(File) }), null, null, null] }))
  })
})

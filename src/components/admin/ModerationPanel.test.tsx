import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AdminMedia, AdminMediaPage } from '../../../shared/contracts'
import { MODERATION_POLL_INTERVAL_MS, ModerationPanel } from './ModerationPanel'

const api = vi.hoisted(() => ({
  deleteAdminMedia: vi.fn(),
  getAdminMedia: vi.fn(),
  updateAdminMedia: vi.fn(),
}))

vi.mock('../../services/api', () => api)

const memory = (id: string, status: AdminMedia['status'] = 'pending', overrides: Partial<AdminMedia> = {}): AdminMedia => ({
  id,
  eventSlug: 'solemnisation',
  eventDisplayName: 'Solemnisation',
  mediaType: 'photo',
  mimeType: 'image/jpeg',
  originalFilename: `${id}.jpg`,
  guestName: 'Guest',
  guestMessage: null,
  status,
  derivativeStatus: 'ready',
  sizeBytes: 1024,
  createdAt: '2027-08-21T12:00:00.000Z',
  thumbnailUrl: '/sample.webp',
  originalDownloadUrl: '/original.jpg',
  ...overrides,
})

/** Newest first, as the Worker lists them. */
const queueOf = (...ids: string[]) => ids.map((id, index) => memory(id, 'pending', {
  guestName: `Guest ${id}`,
  createdAt: new Date(Date.UTC(2027, 7, 21, 12, 30 - index)).toISOString(),
  originalDownloadUrl: `/original-${id}.jpg`,
}))

const page = (items: AdminMedia[], nextCursor: string | null = null): AdminMediaPage => ({ items, nextCursor })
const card = (id: string) => screen.queryByText(`${id}.jpg · 1 KB · Derivatives: ready`)

function deferred<T>() {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((done) => { resolve = done })
  return { promise, resolve }
}

const pollOnce = async () => { await act(async () => { vi.advanceTimersByTime(MODERATION_POLL_INTERVAL_MS) }) }

class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  state: AudioContextState = 'running'
  currentTime = 0
  destination = {}
  tones = 0
  constructor() { FakeAudioContext.instances.push(this) }
  createGain() { return { gain: { value: 0, setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn() } }
  createOscillator() { this.tones += 1; return { type: 'sine', frequency: { value: 0 }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() } }
  resume() { return Promise.resolve() }
  close() { return Promise.resolve() }
}
const tonesPlayed = () => FakeAudioContext.instances.reduce((total, context) => total + context.tones, 0)

describe('moderation panel', () => {
  beforeEach(() => {
    api.deleteAdminMedia.mockReset()
    api.getAdminMedia.mockReset()
    api.updateAdminMedia.mockReset()
    api.updateAdminMedia.mockImplementation(async (ids: string[]) => ({ updated: ids.length }))
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    FakeAudioContext.instances = []
    Reflect.deleteProperty(window, 'AudioContext')
  })

  it('makes the next cursor reachable with a load-more control', async () => {
    api.getAdminMedia
      .mockResolvedValueOnce(page([memory('first')], 'next-page'))
      .mockResolvedValueOnce(page([memory('second')]))

    render(<ModerationPanel />)

    expect(await screen.findByText('first.jpg · 1 KB · Derivatives: ready')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'pending 1+' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: 'Load more memories' }))

    expect(await screen.findByText('second.jpg · 1 KB · Derivatives: ready')).toBeInTheDocument()
    expect(api.getAdminMedia).toHaveBeenLastCalledWith({ status: 'pending', event: undefined, type: undefined, cursor: 'next-page' })
    expect(screen.getByText('End of the current results')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'pending 2' })).toBeInTheDocument()
  })

  it('locks a moderation mutation and reports failures without changing the item', async () => {
    let rejectUpdate: ((reason?: unknown) => void) | undefined
    api.getAdminMedia.mockResolvedValue(page([memory('locked')]))
    api.updateAdminMedia.mockReturnValue(new Promise((_, reject) => { rejectUpdate = reject }))

    render(<ModerationPanel />)
    await screen.findByText('locked.jpg · 1 KB · Derivatives: ready')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Select locked.jpg' }))
    const approve = screen.getByRole('button', { name: 'Approve selected' })
    fireEvent.click(approve)
    fireEvent.click(approve)

    expect(api.updateAdminMedia).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('status')).toHaveTextContent('Approving 1 memory')

    await act(async () => { rejectUpdate?.(new Error('Network unavailable')) })

    expect(await screen.findByRole('alert')).toHaveTextContent('not updated')
    expect(screen.getByText('locked.jpg · 1 KB · Derivatives: ready')).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Select locked.jpg' })).toBeChecked())
  })

  it('copies a stable public-gallery link for approved media', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    api.getAdminMedia.mockResolvedValue(page([memory('approved-memory', 'approved')]))

    render(<ModerationPanel />)
    fireEvent.click(await screen.findByRole('button', { name: 'Copy approved media link' }))

    await waitFor(() => expect(writeText).toHaveBeenCalledWith('https://gallery.aleemxnurul.love/gallery?memory=approved-memory'))
    expect(screen.getByRole('button', { name: 'Public link copied' })).toBeInTheDocument()
  })

  it('gives every card large labelled Approve and Reject buttons', async () => {
    api.getAdminMedia.mockResolvedValue(page(queueOf('one', 'two')))

    render(<ModerationPanel />)
    await screen.findByText('one.jpg · 1 KB · Derivatives: ready')
    fireEvent.click(screen.getByRole('button', { name: 'Reject two.jpg' }))

    await waitFor(() => expect(card('two')).not.toBeInTheDocument())
    expect(api.updateAdminMedia).toHaveBeenCalledWith(['two'], 'rejected')
    expect(screen.getByRole('button', { name: 'Approve one.jpg' })).toHaveTextContent('Approve')
  })

  describe('pending queue polling', () => {
    beforeEach(() => { vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }) })

    it('checks for new memories every 10 seconds, badges the count and marks arrivals', async () => {
      const [newer, older] = queueOf('newer', 'older')
      api.getAdminMedia.mockResolvedValueOnce(page([older])).mockResolvedValue(page([newer, older]))
      document.title = 'Gallery control'

      const { unmount } = render(<ModerationPanel />)
      await screen.findByText('older.jpg · 1 KB · Derivatives: ready')
      expect(screen.getByRole('button', { name: 'pending 1' })).toBeInTheDocument()
      expect(document.title).toBe('(1) Gallery control')
      expect(screen.getByText('Live. New memories appear here automatically.')).toBeInTheDocument()

      await act(async () => { vi.advanceTimersByTime(MODERATION_POLL_INTERVAL_MS - 1) })
      expect(api.getAdminMedia).toHaveBeenCalledTimes(1)
      await act(async () => { vi.advanceTimersByTime(1) })

      expect(api.getAdminMedia).toHaveBeenCalledTimes(2)
      expect(api.getAdminMedia).toHaveBeenLastCalledWith({ status: 'pending', event: undefined, type: undefined })
      expect(await screen.findByText('newer.jpg · 1 KB · Derivatives: ready')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'pending 2' })).toBeInTheDocument()
      expect(screen.getByText('1 memory just arrived.')).toBeInTheDocument()
      const cards = screen.getAllByRole('article')
      expect(within(cards[0]).getByText('New')).toBeInTheDocument()
      expect(within(cards[1]).queryByText('New')).not.toBeInTheDocument()
      expect(document.title).toBe('(2) Gallery control')
      unmount()
      expect(document.title).toBe('Gallery control')
    })

    it('drops memories reviewed on another device and keeps working image links', async () => {
      const [kept, reviewedElsewhere] = queueOf('kept', 'elsewhere')
      api.getAdminMedia.mockResolvedValueOnce(page([kept, reviewedElsewhere])).mockResolvedValue(page([{ ...kept, thumbnailUrl: '/sample.webp?fresh-signature' }]))

      render(<ModerationPanel />)
      await screen.findByText('elsewhere.jpg · 1 KB · Derivatives: ready')
      await pollOnce()

      await waitFor(() => expect(card('elsewhere')).not.toBeInTheDocument())
      expect(card('kept')).toBeInTheDocument()
      expect(screen.queryByText(/just arrived/)).not.toBeInTheDocument()
      // An unsigned URL never expires, so the browser keeps the picture it already has.
      expect(screen.getByRole('article').querySelector('img')).toHaveAttribute('src', '/sample.webp')
    })

    it('ignores a refresh that a decision overtook', async () => {
      const [first, second] = queueOf('first', 'second')
      const stale = deferred<AdminMediaPage>()
      api.getAdminMedia.mockResolvedValueOnce(page([first, second])).mockReturnValueOnce(stale.promise)

      render(<ModerationPanel />)
      await screen.findByText('first.jpg · 1 KB · Derivatives: ready')
      await pollOnce()
      fireEvent.click(screen.getByRole('button', { name: 'Approve first.jpg' }))
      await waitFor(() => expect(card('first')).not.toBeInTheDocument())

      await act(async () => { stale.resolve(page([first, second])) })

      expect(card('first')).not.toBeInTheDocument()
      expect(screen.queryByText(/just arrived/)).not.toBeInTheDocument()
    })

    it('polls only while the Pending filter is shown', async () => {
      api.getAdminMedia.mockResolvedValue(page([memory('kept', 'approved')]))

      render(<ModerationPanel />)
      await screen.findByText('kept.jpg · 1 KB · Derivatives: ready')
      fireEvent.click(screen.getByRole('button', { name: 'approved' }))
      await waitFor(() => expect(api.getAdminMedia).toHaveBeenCalledTimes(2))
      await screen.findByText('kept.jpg · 1 KB · Derivatives: ready')

      await pollOnce()
      await pollOnce()

      expect(api.getAdminMedia).toHaveBeenCalledTimes(2)
      expect(screen.queryByText(/New memories appear here automatically/)).not.toBeInTheDocument()
      expect(screen.queryByRole('switch', { name: 'Chime' })).not.toBeInTheDocument()
    })

    it('stays silent by default and chimes for arrivals once the chime is turned on', async () => {
      Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: FakeAudioContext })
      const [third, second, first] = queueOf('third', 'second', 'first')
      api.getAdminMedia
        .mockResolvedValueOnce(page([first]))
        .mockResolvedValueOnce(page([second, first]))
        .mockResolvedValue(page([third, second, first]))

      render(<ModerationPanel />)
      await screen.findByText('first.jpg · 1 KB · Derivatives: ready')
      const chime = screen.getByRole('switch', { name: 'Chime' })
      expect(chime).toHaveAttribute('aria-checked', 'false')

      await pollOnce()
      await screen.findByText('second.jpg · 1 KB · Derivatives: ready')
      expect(tonesPlayed()).toBe(0)

      fireEvent.click(chime)
      expect(chime).toHaveAttribute('aria-checked', 'true')
      expect(window.localStorage.getItem('an-admin-new-memory-chime')).toBe('on')
      expect(tonesPlayed()).toBe(2)

      await pollOnce()
      await screen.findByText('third.jpg · 1 KB · Derivatives: ready')
      expect(tonesPlayed()).toBe(4)
    })
  })

  it('remembers the chime choice and survives storage that refuses access', async () => {
    Object.defineProperty(window, 'AudioContext', { configurable: true, writable: true, value: FakeAudioContext })
    api.getAdminMedia.mockResolvedValue(page(queueOf('one')))
    window.localStorage.setItem('an-admin-new-memory-chime', 'on')

    const { unmount } = render(<ModerationPanel />)
    expect(await screen.findByRole('switch', { name: 'Chime' })).toHaveAttribute('aria-checked', 'true')
    unmount()

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('Storage denied') })
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('Storage denied') })
    render(<ModerationPanel />)
    const chime = await screen.findByRole('switch', { name: 'Chime' })
    expect(chime).toHaveAttribute('aria-checked', 'false')
    fireEvent.click(chime)
    expect(chime).toHaveAttribute('aria-checked', 'true')
  })

  describe('keyboard shortcuts', () => {
    it('approves with A, moves with the arrow keys and rejects with R', async () => {
      api.getAdminMedia.mockResolvedValue(page(queueOf('one', 'two', 'three')))

      render(<ModerationPanel />)
      await screen.findByText('one.jpg · 1 KB · Derivatives: ready')
      expect(screen.getAllByRole('article')[0]).toHaveClass('is-active')

      fireEvent.keyDown(document.body, { key: 'a' })
      expect(api.updateAdminMedia).toHaveBeenLastCalledWith(['one'], 'approved')
      await waitFor(() => expect(card('one')).not.toBeInTheDocument())
      expect(screen.getAllByRole('article')[0]).toHaveClass('is-active')
      // Focus follows to the next card a moment after the decided one leaves; wait for it to settle.
      await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Preview memory from Guest two' })))

      fireEvent.keyDown(document.body, { key: 'ArrowRight' })
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Preview memory from Guest three' }))
      fireEvent.keyDown(document.body, { key: 'ArrowRight' })
      fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Preview memory from Guest two' }))
      fireEvent.keyDown(document.body, { key: 'ArrowRight' })

      fireEvent.keyDown(document.activeElement ?? document.body, { key: 'R' })
      expect(api.updateAdminMedia).toHaveBeenLastCalledWith(['three'], 'rejected')
      await waitFor(() => expect(card('three')).not.toBeInTheDocument())
      await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Preview memory from Guest two' })))
    })

    it('does not fire while typing, choosing from a list or holding a modifier', async () => {
      api.getAdminMedia.mockResolvedValue(page(queueOf('one', 'two')))

      render(<><label>Note<input /></label><ModerationPanel /></>)
      await screen.findByText('one.jpg · 1 KB · Derivatives: ready')

      fireEvent.keyDown(screen.getByLabelText('Note'), { key: 'a' })
      fireEvent.keyDown(screen.getByLabelText('Note'), { key: 'r' })
      fireEvent.keyDown(screen.getByRole('combobox', { name: 'Filter by date' }), { key: 'ArrowRight' })
      fireEvent.keyDown(document.body, { key: 'a', ctrlKey: true })
      fireEvent.keyDown(document.body, { key: 'r', metaKey: true })

      expect(api.updateAdminMedia).not.toHaveBeenCalled()
      expect(screen.getAllByRole('article')[0]).toHaveClass('is-active')
    })
  })

  describe('full-screen preview', () => {
    it('shows the whole print with the guest’s name and words, and steps between memories', async () => {
      const [first, second] = queueOf('first', 'second')
      api.getAdminMedia.mockResolvedValue(page([{ ...first, guestName: 'Aisyah', guestMessage: 'Selamat pengantin baru!' }, second]))

      render(<ModerationPanel />)
      fireEvent.click(await screen.findByRole('button', { name: 'Preview memory from Aisyah' }))

      const dialog = screen.getByRole('dialog', { name: 'Aisyah' })
      expect(within(dialog).getByText('1 of 2')).toBeInTheDocument()
      expect(within(dialog).getByText('“Selamat pengantin baru!”')).toBeInTheDocument()
      expect(within(dialog).getByRole('img', { name: 'Memory from Aisyah' })).toHaveAttribute('src', '/original-first.jpg')
      expect(within(dialog).getByRole('button', { name: 'Previous memory' })).toBeDisabled()

      fireEvent.click(within(dialog).getByRole('button', { name: 'Next memory' }))
      expect(screen.getByRole('dialog', { name: 'Guest second' })).toHaveTextContent('2 of 2')
      expect(within(dialog).getByText('No caption or message.')).toBeInTheDocument()
      expect(within(dialog).getByRole('button', { name: 'Next memory' })).toBeDisabled()

      fireEvent.keyDown(document.body, { key: 'ArrowLeft' })
      expect(screen.getByRole('dialog', { name: 'Aisyah' })).toHaveTextContent('1 of 2')

      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Preview memory from Aisyah' })))
    })

    it('approves and rejects from the preview, moving on to the next memory until the queue is clear', async () => {
      api.getAdminMedia.mockResolvedValue(page(queueOf('first', 'second')))

      render(<ModerationPanel />)
      await screen.findByText('first.jpg · 1 KB · Derivatives: ready')
      fireEvent.click(screen.getByRole('button', { name: 'Review one by one' }))

      fireEvent.click(within(screen.getByRole('dialog', { name: 'Guest first' })).getByRole('button', { name: 'Approve' }))
      expect(api.updateAdminMedia).toHaveBeenLastCalledWith(['first'], 'approved')
      expect(await screen.findByRole('dialog', { name: 'Guest second' })).toHaveTextContent('1 of 1')

      fireEvent.keyDown(document.body, { key: 'r' })
      expect(api.updateAdminMedia).toHaveBeenLastCalledWith(['second'], 'rejected')
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(screen.getByText('All caught up. New memories will appear here automatically.')).toBeInTheDocument()
    })

    it('keeps the preview open with the error when a decision fails', async () => {
      api.getAdminMedia.mockResolvedValue(page(queueOf('first')))
      api.updateAdminMedia.mockRejectedValue(new Error('Network unavailable'))

      render(<ModerationPanel />)
      fireEvent.click(await screen.findByRole('button', { name: 'Preview memory from Guest first' }))
      const dialog = screen.getByRole('dialog', { name: 'Guest first' })
      fireEvent.click(within(dialog).getByRole('button', { name: 'Approve' }))

      expect(await within(dialog).findByRole('alert')).toHaveTextContent('not updated. Network unavailable')
      expect(within(dialog).getByRole('button', { name: 'Approve' })).toBeEnabled()
    })
  })
})

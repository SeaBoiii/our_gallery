import { describe, expect, it } from 'vitest'
import type { AdminMedia } from '../../../shared/contracts'
import { keepWorkingUrl, signedUrlExpiry } from './moderationMedia'
import { activeItemId, emptyModerationQueue, moderationQueueReducer as reduce, type ModerationQueue } from './moderationQueue'

const item = (id: string, minute: number, overrides: Partial<AdminMedia> = {}): AdminMedia => ({
  id,
  eventSlug: 'reception',
  eventDisplayName: 'Reception',
  mediaType: 'photo',
  mimeType: 'image/png',
  originalFilename: `${id}.png`,
  guestName: null,
  guestMessage: null,
  status: 'pending',
  derivativeStatus: 'ready',
  sizeBytes: 2048,
  createdAt: new Date(Date.UTC(2027, 7, 22, 20, minute)).toISOString(),
  thumbnailUrl: `/thumb-${id}.webp`,
  originalDownloadUrl: `/original-${id}.png`,
  ...overrides,
})

const ids = (queue: ModerationQueue) => queue.items.map((entry) => entry.id)
const loaded = (...items: AdminMedia[]) => reduce(emptyModerationQueue, { type: 'replace', items })

describe('moderation queue', () => {
  const [d, c, b, a] = [item('d', 4), item('c', 3), item('b', 2), item('a', 1)]

  it('moves the cursors to the next memory when one is reviewed, and back at the end', () => {
    let queue = reduce(loaded(d, c, b), { type: 'open', id: 'c' })
    queue = reduce(queue, { type: 'moderated', ids: ['c'], status: 'approved', keep: false })
    expect(ids(queue)).toEqual(['d', 'b'])
    expect(queue.previewId).toBe('b')
    expect(queue.activeId).toBe('b')

    queue = reduce(queue, { type: 'moderated', ids: ['b'], status: 'rejected', keep: false })
    expect(queue.previewId).toBe('d')
    queue = reduce(queue, { type: 'deleted', id: 'd' })
    expect(queue.previewId).toBeNull()
    expect(activeItemId(queue)).toBeNull()
  })

  it('still advances when the filter keeps the reviewed memory in view', () => {
    let queue = reduce(loaded(d, c), { type: 'open', id: 'd' })
    queue = reduce(queue, { type: 'moderated', ids: ['d'], status: 'approved', keep: true })
    expect(queue.items[0].status).toBe('approved')
    expect(queue.previewId).toBe('c')
    expect(reduce(queue, { type: 'moderated', ids: ['c'], status: 'approved', keep: true }).previewId).toBe('c')
  })

  it('steps within the list without wrapping', () => {
    let queue = loaded(d, c, b)
    expect(activeItemId(queue)).toBe('d')
    queue = reduce(queue, { type: 'step', delta: -1 })
    expect(activeItemId(queue)).toBe('d')
    queue = reduce(reduce(queue, { type: 'step', delta: 1 }), { type: 'step', delta: 1 })
    expect(activeItemId(queue)).toBe('b')
    expect(queue.previewId).toBeNull()
    expect(reduce(queue, { type: 'step', delta: 1 }).activeId).toBe('b')
  })

  it('puts arrivals first and drops memories the refreshed page no longer lists', () => {
    const queue = reduce(loaded(c, b, a), { type: 'poll', items: [d, c, a], arrivals: [d], complete: true, now: 0 })
    expect(ids(queue)).toEqual(['d', 'c', 'a'])
  })

  it('keeps memories beyond the refreshed page that were loaded with Load more', () => {
    expect(ids(reduce(loaded(c, b, a), { type: 'poll', items: [d, c], arrivals: [d], complete: false, now: 0 }))).toEqual(['d', 'c', 'b', 'a'])
    // c is newer than b, the last memory on the refreshed page, so its absence means it was reviewed; a lies beyond b.
    expect(ids(reduce(loaded(d, c, b, a), { type: 'poll', items: [d, b], arrivals: [], complete: false, now: 0 }))).toEqual(['d', 'b', 'a'])
  })

  it('moves an open preview on when its memory is reviewed on another device', () => {
    const queue = reduce(reduce(loaded(c, b, a), { type: 'open', id: 'b' }), { type: 'poll', items: [c, a], arrivals: [], complete: true, now: 0 })
    expect(queue.previewId).toBe('a')
  })

  it('keeps signed links that still work and swaps those about to expire', () => {
    const signed = (signedAt: string, path = '/thumb-c.webp') => `https://r2.example${path}?X-Amz-Date=${signedAt}&X-Amz-Expires=600&X-Amz-Signature=abc`
    const now = Date.UTC(2027, 7, 22, 20, 0, 0)
    expect(signedUrlExpiry(signed('20270822T200000Z'))).toBe(now + 600_000)
    expect(signedUrlExpiry('/sample.webp')).toBeNull()

    const fresh = signed('20270822T200500Z')
    expect(keepWorkingUrl(signed('20270822T200000Z'), fresh, now + 60_000)).toBe(signed('20270822T200000Z'))
    expect(keepWorkingUrl(signed('20270822T200000Z'), fresh, now + 540_000)).toBe(fresh)
    expect(keepWorkingUrl(signed('20270822T200000Z', '/thumb-other.webp'), fresh, now)).toBe(fresh)
    expect(keepWorkingUrl(null, fresh, now)).toBe(fresh)

    const queue = reduce(loaded(item('c', 3, { thumbnailUrl: signed('20270822T200000Z') })), { type: 'poll', items: [item('c', 3, { thumbnailUrl: fresh })], arrivals: [], complete: true, now: now + 60_000 })
    expect(queue.items[0].thumbnailUrl).toBe(signed('20270822T200000Z'))
  })
})

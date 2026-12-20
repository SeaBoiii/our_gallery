import type { AdminMedia } from '../../../shared/contracts'
import { keepWorkingUrl } from './moderationMedia'

/**
 * The moderation list and the two cursors that walk it. Keeping them in one reducer
 * means a cursor never points at a memory that has just left the list: when one
 * leaves, the memory after it (or, at the end, the one before it) takes its place.
 */
export type ModerationQueue = {
  items: AdminMedia[]
  /** The card keyboard shortcuts act on; null means the first card. */
  activeId: string | null
  /** The memory open in the full-screen preview; null when it is closed. */
  previewId: string | null
}

export type ModerationQueueAction =
  | { type: 'replace'; items: AdminMedia[] }
  | { type: 'append'; items: AdminMedia[] }
  /** A refreshed first page. `complete` is true when the server has no further pages. */
  | { type: 'poll'; items: AdminMedia[]; arrivals: AdminMedia[]; complete: boolean; now: number }
  /** `keep` is true when the current filter still shows the new status. */
  | { type: 'moderated'; ids: string[]; status: 'approved' | 'rejected'; keep: boolean }
  | { type: 'deleted'; id: string }
  | { type: 'activate'; id: string }
  | { type: 'open'; id: string }
  | { type: 'close' }
  | { type: 'step'; delta: 1 | -1 }

export const emptyModerationQueue: ModerationQueue = { items: [], activeId: null, previewId: null }

export const activeItemId = (queue: ModerationQueue) => queue.activeId ?? queue.items[0]?.id ?? null

/** The server lists newest first, ties broken by id (`ORDER BY created_at DESC, id DESC`). */
const listedAtOrBefore = (item: AdminMedia, boundary: AdminMedia) =>
  item.createdAt > boundary.createdAt || (item.createdAt === boundary.createdAt && item.id >= boundary.id)

function survivor(id: string | null, before: AdminMedia[], after: AdminMedia[]) {
  if (id === null || after.some((item) => item.id === id)) return id
  const remaining = new Set(after.map((item) => item.id))
  const index = before.findIndex((item) => item.id === id)
  if (index < 0) return null
  for (let next = index + 1; next < before.length; next += 1) if (remaining.has(before[next].id)) return before[next].id
  for (let previous = index - 1; previous >= 0; previous -= 1) if (remaining.has(before[previous].id)) return before[previous].id
  return null
}

function withItems(queue: ModerationQueue, items: AdminMedia[]): ModerationQueue {
  return { items, activeId: survivor(queue.activeId, queue.items, items), previewId: survivor(queue.previewId, queue.items, items) }
}

export function moderationQueueReducer(queue: ModerationQueue, action: ModerationQueueAction): ModerationQueue {
  switch (action.type) {
    case 'replace':
      return { items: action.items, activeId: null, previewId: null }
    case 'append': {
      const known = new Set(queue.items.map((item) => item.id))
      return { ...queue, items: [...queue.items, ...action.items.filter((item) => !known.has(item.id))] }
    }
    case 'poll': {
      const fresh = new Map(action.items.map((item) => [item.id, item]))
      const oldest = action.items.at(-1)
      // A known memory missing from the refreshed page was reviewed elsewhere, unless it
      // sits beyond that page, on one loaded with "Load more".
      const covered = (item: AdminMedia) => action.complete || (oldest !== undefined && listedAtOrBefore(item, oldest))
      const kept = queue.items
        .filter((item) => fresh.has(item.id) || !covered(item))
        .map((item) => {
          const update = fresh.get(item.id)
          if (!update) return item
          return {
            ...update,
            thumbnailUrl: keepWorkingUrl(item.thumbnailUrl, update.thumbnailUrl, action.now),
            originalDownloadUrl: keepWorkingUrl(item.originalDownloadUrl, update.originalDownloadUrl, action.now),
          }
        })
      const keptIds = new Set(kept.map((item) => item.id))
      return withItems(queue, [...action.arrivals.filter((item) => !keptIds.has(item.id)), ...kept])
    }
    case 'moderated': {
      const changed = new Set(action.ids)
      const active = activeItemId(queue)
      const items = queue.items
        .filter((item) => action.keep || !changed.has(item.id))
        .map((item) => changed.has(item.id) ? { ...item, status: action.status } : item)
      const next = withItems({ ...queue, activeId: active }, items)
      if (!action.keep || action.ids.length !== 1) return next
      // Reviewing one memory moves on to the next even when the filter keeps it in view.
      const advance = (id: string | null) => {
        if (id === null || !changed.has(id)) return id
        const index = items.findIndex((item) => item.id === id)
        return items[index + 1]?.id ?? id
      }
      return { ...next, activeId: advance(next.activeId), previewId: advance(next.previewId) }
    }
    case 'deleted':
      return withItems(queue, queue.items.filter((item) => item.id !== action.id))
    case 'activate':
      return queue.activeId === action.id || !queue.items.some((item) => item.id === action.id) ? queue : { ...queue, activeId: action.id }
    case 'open':
      return queue.items.some((item) => item.id === action.id) ? { ...queue, activeId: action.id, previewId: action.id } : queue
    case 'close':
      return queue.previewId === null ? queue : { ...queue, previewId: null }
    case 'step': {
      const current = queue.previewId ?? activeItemId(queue)
      if (current === null) return queue
      const index = queue.items.findIndex((item) => item.id === current)
      const target = queue.items[Math.min(queue.items.length - 1, Math.max(0, index + action.delta))]
      if (!target) return queue
      return { ...queue, activeId: target.id, previewId: queue.previewId === null ? null : target.id }
    }
  }
}

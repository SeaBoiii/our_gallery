import { useCallback, useEffect, useEffectEvent, useMemo, useReducer, useRef, useState } from 'react'
import { Bell, BellOff, Check, Copy, Download, LoaderCircle, Play, RefreshCw, Trash2, TriangleAlert, X } from 'lucide-react'
import type { AdminMedia, EventSlug, MediaStatus } from '../../../shared/contracts'
import { PUBLIC_GALLERY_URL } from '../../config'
import { deleteAdminMedia, getAdminMedia, updateAdminMedia } from '../../services/api'
import { formatBytes } from '../../utils/files'
import { ModerationPreview } from './ModerationPreview'
import { chimeSupported, createChime, readChimePreference, writeChimePreference, type Chime } from './moderationChime'
import { dayLabel, fullPreviewUrl, guestLabel } from './moderationMedia'
import { activeItemId, emptyModerationQueue, moderationQueueReducer } from './moderationQueue'

/** Booth prints are shown by format, so moderators know what they are approving. */
const printLabels = { strip: 'Photo strip', grid: 'Four-frame print', single: 'Polaroid', wide: 'Wide Polaroid' } as const

type Filters = { status: MediaStatus | 'all'; event: EventSlug | 'all'; type: 'photo' | 'video' | 'all' }
type Decision = 'approved' | 'rejected'

/** How often the Pending queue checks for new memories. */
export const MODERATION_POLL_INTERVAL_MS = 10_000

const TEXT_FREE_INPUTS = new Set(['button', 'checkbox', 'color', 'file', 'image', 'radio', 'reset', 'submit'])

/** Shortcuts stay out of the way while someone types or picks from a list. */
function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement || target instanceof HTMLMediaElement) return true
  if (target instanceof HTMLInputElement) return !TEXT_FREE_INPUTS.has(target.type)
  return target.isContentEditable || Boolean(target.closest('[contenteditable=""],[contenteditable="true"]'))
}

const memories = (count: number) => `${count} ${count === 1 ? 'memory' : 'memories'}`

export function ModerationPanel() {
  const [queue, dispatch] = useReducer(moderationQueueReducer, emptyModerationQueue)
  const [filters, setFilters] = useState<Filters>({ status: 'pending', event: 'all', type: 'all' })
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [loading, setLoading] = useState(true)
  const [loadingMore, setLoadingMore] = useState(false)
  const [cursor, setCursor] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [paginationError, setPaginationError] = useState<string | null>(null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [mutation, setMutation] = useState<{ ids: string[]; label: string } | null>(null)
  const [copyingId, setCopyingId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [newIds, setNewIds] = useState<Set<string>>(new Set())
  const [arrivalNotice, setArrivalNotice] = useState<{ key: number; text: string } | null>(null)
  const [pollFailed, setPollFailed] = useState(false)
  const [chimeOn, setChimeOn] = useState(readChimePreference)
  const requestVersion = useRef(0)
  const mutationLock = useRef(false)
  const mutationEpoch = useRef(0)
  const pageBusy = useRef(false)
  const seenIds = useRef(new Set<string>())
  const copyLock = useRef<string | null>(null)
  const copiedTimer = useRef<number | null>(null)
  const chime = useRef<Chime | null>(null)
  const mediaButtons = useRef(new Map<string, HTMLButtonElement>())
  const keyboardMoved = useRef(false)
  const focusMemory = useRef<{ active: string | null; previewing: boolean }>({ active: null, previewing: false })
  const query = useMemo(() => ({ status: filters.status === 'all' ? undefined : filters.status, event: filters.event === 'all' ? undefined : filters.event, type: filters.type === 'all' ? undefined : filters.type }), [filters])
  const { items } = queue
  const reviewingPending = filters.status === 'pending'
  const activeId = activeItemId(queue)
  const previewIndex = queue.previewId === null ? -1 : items.findIndex((item) => item.id === queue.previewId)
  const previewItem = previewIndex >= 0 ? items[previewIndex] : null
  const itemIds = useMemo(() => new Set(items.map((item) => item.id)), [items])
  // A memory reviewed on another device leaves the list; it must not stay selected.
  const selectedIds = useMemo(() => [...selected].filter((id) => itemIds.has(id)), [itemIds, selected])
  const countLabel = `${items.length}${cursor ? '+' : ''}`
  const canChime = chimeSupported()

  const load = useCallback(async (nextCursor?: string) => {
    const append = Boolean(nextCursor)
    const requestId = ++requestVersion.current
    pageBusy.current = true
    if (append) {
      setLoadingMore(true)
      setPaginationError(null)
    } else {
      setLoading(true)
      setError(null)
      setPaginationError(null)
      setCursor(null)
    }
    try {
      const page = await getAdminMedia({ ...query, cursor: nextCursor })
      if (requestId !== requestVersion.current) return
      if (append) {
        for (const item of page.items) seenIds.current.add(item.id)
        dispatch({ type: 'append', items: page.items })
      } else {
        seenIds.current = new Set(page.items.map((item) => item.id))
        dispatch({ type: 'replace', items: page.items })
        setSelected(new Set())
        setNewIds(new Set())
        setArrivalNotice(null)
        setPollFailed(false)
      }
      setCursor(page.nextCursor)
    } catch (reason) {
      if (requestId !== requestVersion.current) return
      const message = reason instanceof Error ? reason.message : 'Moderation queue could not be loaded.'
      if (append) setPaginationError(message)
      else setError(message)
    } finally {
      if (requestId === requestVersion.current) {
        pageBusy.current = false
        if (append) setLoadingMore(false)
        else setLoading(false)
      }
    }
  }, [query])
  useEffect(() => { const timer = window.setTimeout(() => void load(), 0); return () => window.clearTimeout(timer) }, [load])

  useEffect(() => () => {
    if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current)
    chime.current?.close()
  }, [])

  const announceArrivals = useEffectEvent((arrivals: AdminMedia[]) => {
    setNewIds((current) => new Set([...current, ...arrivals.map((item) => item.id)]))
    setArrivalNotice({ key: Date.now(), text: `${memories(arrivals.length)} just arrived.` })
    if (!chimeOn || !canChime) return
    chime.current ??= createChime()
    chime.current.play()
  })

  // While the Pending queue is shown, check for new memories so the live wall keeps moving.
  useEffect(() => {
    if (!reviewingPending) return
    let inFlight = false
    const poll = async () => {
      if (inFlight || pageBusy.current || mutationLock.current) return
      inFlight = true
      const version = requestVersion.current
      const epoch = mutationEpoch.current
      try {
        const page = await getAdminMedia(query)
        // A reload or a decision made while this request was out makes its answer stale.
        if (version !== requestVersion.current || epoch !== mutationEpoch.current || mutationLock.current) return
        const arrivals = page.items.filter((item) => !seenIds.current.has(item.id))
        for (const item of arrivals) seenIds.current.add(item.id)
        dispatch({ type: 'poll', items: page.items, arrivals, complete: page.nextCursor === null, now: Date.now() })
        setPollFailed(false)
        if (arrivals.length) announceArrivals(arrivals)
      } catch {
        if (version === requestVersion.current) setPollFailed(true)
      } finally {
        inFlight = false
      }
    }
    const timer = window.setInterval(() => void poll(), MODERATION_POLL_INTERVAL_MS)
    const onVisibilityChange = () => { if (document.visibilityState === 'visible') void poll() }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [query, reviewingPending])

  useEffect(() => {
    if (!arrivalNotice) return
    const timer = window.setTimeout(() => setArrivalNotice((current) => current?.key === arrivalNotice.key ? null : current), 8000)
    return () => window.clearTimeout(timer)
  }, [arrivalNotice])

  // The tab title carries the count, for a moderator working in another tab.
  useEffect(() => {
    if (!reviewingPending || loading || error || !items.length) return
    const previous = document.title
    document.title = `(${countLabel}) ${previous}`
    return () => { document.title = previous }
  }, [countLabel, error, items.length, loading, reviewingPending])

  // Browsers start audio only from a gesture, so a chime left on from an earlier visit waits for one.
  useEffect(() => {
    if (!chimeOn || !canChime) return
    const unlock = () => {
      chime.current ??= createChime()
      chime.current.unlock()
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    window.addEventListener('keydown', unlock, { once: true })
    return () => {
      window.removeEventListener('pointerdown', unlock)
      window.removeEventListener('keydown', unlock)
    }
  }, [canChime, chimeOn])

  const toggleChime = () => {
    const next = !chimeOn
    setChimeOn(next)
    writeChimePreference(next)
    if (!next) return
    chime.current ??= createChime()
    chime.current.unlock()
    chime.current.play()
  }

  const applyStatus = async (ids: string[], status: Decision) => {
    if (!ids.length || mutationLock.current) return
    mutationLock.current = true
    mutationEpoch.current += 1
    setMutationError(null)
    setMutation({ ids, label: `${status === 'approved' ? 'Approving' : 'Rejecting'} ${memories(ids.length)}…` })
    try {
      await updateAdminMedia(ids, status)
      const changed = new Set(ids)
      dispatch({ type: 'moderated', ids, status, keep: filters.status === 'all' || filters.status === status })
      setSelected((current) => new Set([...current].filter((id) => !changed.has(id))))
      setNewIds((current) => new Set([...current].filter((id) => !changed.has(id))))
    } catch (reason) {
      const detail = reason instanceof Error && reason.message ? ` ${reason.message}` : ''
      setMutationError(`The selected ${ids.length === 1 ? 'memory was' : 'memories were'} not updated.${detail}`)
    } finally {
      mutationLock.current = false
      setMutation(null)
    }
  }
  const remove = async (item: AdminMedia) => {
    if (mutationLock.current) return
    if (!window.confirm(`Permanently delete ${item.originalFilename} and all R2 variants? This cannot be undone.`)) return
    mutationLock.current = true
    mutationEpoch.current += 1
    setMutationError(null)
    setMutation({ ids: [item.id], label: `Deleting ${item.originalFilename}…` })
    try {
      await deleteAdminMedia(item.id)
      dispatch({ type: 'deleted', id: item.id })
      setSelected((current) => { const next = new Set(current); next.delete(item.id); return next })
    } catch (reason) {
      const detail = reason instanceof Error && reason.message ? ` ${reason.message}` : ''
      setMutationError(`${item.originalFilename} was not deleted.${detail}`)
    } finally {
      mutationLock.current = false
      setMutation(null)
    }
  }
  const copyPublicLink = async (item: AdminMedia) => {
    if (copyLock.current || item.status !== 'approved') return
    copyLock.current = item.id
    setCopyingId(item.id)
    setMutationError(null)
    try {
      if (!navigator.clipboard?.writeText) throw new Error('Clipboard access is unavailable in this browser.')
      const link = new URL('/gallery', PUBLIC_GALLERY_URL)
      link.searchParams.set('memory', item.id)
      await navigator.clipboard.writeText(link.toString())
      setCopiedId(item.id)
      if (copiedTimer.current !== null) window.clearTimeout(copiedTimer.current)
      copiedTimer.current = window.setTimeout(() => setCopiedId(null), 2500)
    } catch (reason) {
      const detail = reason instanceof Error && reason.message ? ` ${reason.message}` : ''
      setMutationError(`The public media link could not be copied.${detail}`)
    } finally {
      copyLock.current = null
      setCopyingId(null)
    }
  }
  const toggle = (id: string) => {
    if (mutationLock.current) return
    setSelected((current) => { const next = new Set(current); if (next.has(id)) next.delete(id); else next.add(id); return next })
  }

  // A approves, R rejects, the arrow keys move through the list or the preview, Escape closes it.
  const onShortcut = useEffectEvent((event: KeyboardEvent) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.isComposing || isTypingTarget(event.target)) return
    if (loading || error || !items.length) return
    if (event.key === 'Escape') {
      if (queue.previewId === null) return
      event.preventDefault()
      dispatch({ type: 'close' })
      return
    }
    const currentId = queue.previewId ?? activeId
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault()
      const index = items.findIndex((item) => item.id === currentId)
      const delta = event.key === 'ArrowRight' ? 1 : -1
      if (!items[index + delta]) return
      keyboardMoved.current = queue.previewId === null
      dispatch({ type: 'step', delta })
      return
    }
    const key = event.key.toLowerCase()
    if (key !== 'a' && key !== 'r') return
    const target = items.find((item) => item.id === currentId)
    const status: Decision = key === 'a' ? 'approved' : 'rejected'
    if (!target || target.status === status) return
    event.preventDefault()
    void applyStatus([target.id], status)
  })
  useEffect(() => {
    const listener = (event: KeyboardEvent) => onShortcut(event)
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])

  // Keep keyboard focus on the card being reviewed: after arrow keys, after the preview
  // closes, and when the focused card leaves the list.
  useEffect(() => {
    const before = focusMemory.current
    focusMemory.current = { active: activeId, previewing: queue.previewId !== null }
    if (queue.previewId !== null || activeId === null) return
    const focusLost = !document.activeElement || document.activeElement === document.body
    const activeLeft = before.active !== null && before.active !== activeId && !itemIds.has(before.active)
    if (!keyboardMoved.current && !before.previewing && !(activeLeft && focusLost)) return
    keyboardMoved.current = false
    const button = mediaButtons.current.get(activeId)
    button?.focus({ preventScroll: true })
    button?.scrollIntoView?.({ block: 'nearest' })
  }, [activeId, itemIds, queue.previewId])

  // Warm the cache with the next full-size print so moving forward feels instant.
  const nextPreviewUrl = previewIndex >= 0 && items[previewIndex + 1] ? fullPreviewUrl(items[previewIndex + 1]) : null
  useEffect(() => {
    if (!nextPreviewUrl) return
    const image = new Image()
    image.src = nextPreviewUrl
  }, [nextPreviewUrl])

  const mutationIds = new Set<string>(mutation?.ids ?? [])
  const busy = Boolean(mutation)
  const pending = reviewingPending && !loading && !error

  return (
    <div className="moderation-panel">
      <div className="admin-section-heading"><div><p className="eyebrow">Photo & video review</p><h1>Wedding memories.</h1></div><p>Only approved memories appear in the public gallery or live wall.</p></div>
      <div className="moderation-toolbar">
        <div className="admin-filter-group">{(['pending', 'approved', 'rejected', 'all'] as const).map((status) => <button type="button" key={status} aria-pressed={filters.status === status} onClick={() => setFilters({ ...filters, status })} disabled={busy}>{status}{status === 'pending' && pending ? <> <span className="filter-count">{countLabel}</span></> : null}</button>)}</div>
        <select aria-label="Filter by date" value={filters.event} onChange={(event) => setFilters({ ...filters, event: event.target.value as Filters['event'] })} disabled={busy}><option value="all">Both days</option><option value="solemnisation">21 August</option><option value="reception">22 August</option></select>
        <select aria-label="Filter by media type" value={filters.type} onChange={(event) => setFilters({ ...filters, type: event.target.value as Filters['type'] })} disabled={busy}><option value="all">All types</option><option value="photo">Photos</option><option value="video">Videos</option></select>
        <button type="button" className="refresh-button" onClick={() => void load()} aria-label="Refresh moderation queue" disabled={loading || loadingMore || busy}><RefreshCw className={loading ? 'spin' : undefined} aria-hidden="true" /></button>
      </div>
      {pending ? (
        <div className="moderation-live">
          <p aria-live="polite"><span className={`live-dot${pollFailed ? ' is-offline' : ''}`} aria-hidden="true" />{pollFailed ? 'Connection lost. Trying again every 10 seconds.' : arrivalNotice?.text ?? 'Live. New memories appear here automatically.'}</p>
          {canChime ? <button type="button" className="chime-toggle" role="switch" aria-checked={chimeOn} onClick={toggleChime}>{chimeOn ? <Bell aria-hidden="true" /> : <BellOff aria-hidden="true" />}Chime<span aria-hidden="true">{chimeOn ? 'On' : 'Off'}</span></button> : null}
          {items.length ? <button type="button" className="button button-primary moderation-start" onClick={() => dispatch({ type: 'open', id: items[0].id })}>Review one by one</button> : null}
        </div>
      ) : null}
      {!loading && !error && items.length ? <p className="moderation-shortcuts"><span><kbd>A</kbd> approve</span><span><kbd>R</kbd> reject</span><span><kbd>←</kbd><kbd>→</kbd> move</span><span><kbd>Enter</kbd> preview</span></p> : null}
      {selectedIds.length ? <div className="batch-bar"><span>{selectedIds.length} selected</span><button type="button" onClick={() => void applyStatus(selectedIds, 'approved')} disabled={busy}><Check aria-hidden="true" />Approve selected</button><button type="button" onClick={() => void applyStatus(selectedIds, 'rejected')} disabled={busy}><X aria-hidden="true" />Reject selected</button></div> : null}
      {mutation ? <div className="moderation-notice" role="status"><LoaderCircle className="spin" aria-hidden="true" /><span>{mutation.label}</span></div> : null}
      {mutationError ? <div className="moderation-notice moderation-notice--error" role="alert"><TriangleAlert aria-hidden="true" /><span>{mutationError}</span><button type="button" onClick={() => setMutationError(null)}>Dismiss</button></div> : null}
      {error ? <div className="admin-state" role="alert"><p>{error}</p><button type="button" className="button button-secondary" onClick={() => void load()}>Try again</button></div> : null}
      {loading ? <div className="admin-state"><LoaderCircle className="spin" aria-hidden="true" />Loading memories…</div> : null}
      {!loading && !error ? (
        <div className="moderation-grid" aria-busy={busy}>
          {items.map((item) => {
            const guest = guestLabel(item)
            const selectedItem = selected.has(item.id)
            return (
              <article key={item.id} className={[selectedItem && 'is-selected', mutationIds.has(item.id) && 'is-busy', item.id === activeId && 'is-active'].filter(Boolean).join(' ') || undefined} aria-busy={mutationIds.has(item.id)} onFocus={() => dispatch({ type: 'activate', id: item.id })} onPointerDown={() => dispatch({ type: 'activate', id: item.id })}>
                <label className="media-select"><input type="checkbox" checked={selectedItem} onChange={() => toggle(item.id)} disabled={busy} /><span aria-hidden="true"><Check /></span><span className="visually-hidden">Select {item.originalFilename}</span></label>
                <button type="button" className="moderation-media" aria-haspopup="dialog" aria-label={`Preview memory from ${guest}`} ref={(node) => { if (node) mediaButtons.current.set(item.id, node); else mediaButtons.current.delete(item.id) }} onClick={() => dispatch({ type: 'open', id: item.id })}>
                  {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" loading="lazy" decoding="async" /> : <span>No preview</span>}
                  {item.mediaType === 'video' ? <i><Play aria-hidden="true" fill="currentColor" /></i> : null}
                  <b className={`status-pill status-${item.status}`}>{item.status}</b>
                  {newIds.has(item.id) ? <b className="new-pill">New</b> : null}
                </button>
                <div className="moderation-copy"><p><span>{dayLabel(item)} · {item.print ? `${printLabels[item.print.layout]} · ${item.print.frame}` : item.mediaType}</span><strong>{guest}</strong></p>{item.guestMessage ? <blockquote>“{item.guestMessage}”</blockquote> : null}<small>{item.originalFilename} · {formatBytes(item.sizeBytes)} · Derivatives: {item.derivativeStatus}</small></div>
                <div className="moderation-decision">
                  <button type="button" className="decision-reject" onClick={() => void applyStatus([item.id], 'rejected')} aria-label={`Reject ${item.originalFilename}`} aria-keyshortcuts="R" disabled={busy || item.status === 'rejected'}><X aria-hidden="true" />Reject</button>
                  <button type="button" className="decision-approve" onClick={() => void applyStatus([item.id], 'approved')} aria-label={`Approve ${item.originalFilename}`} aria-keyshortcuts="A" disabled={busy || item.status === 'approved'}><Check aria-hidden="true" />Approve</button>
                </div>
                <div className="moderation-actions">{item.status === 'approved' ? <button className="copy-action" type="button" onClick={() => void copyPublicLink(item)} aria-label={copiedId === item.id ? 'Public link copied' : 'Copy approved media link'} disabled={copyingId === item.id || busy}>{copyingId === item.id ? <LoaderCircle className="spin" /> : copiedId === item.id ? <Check /> : <Copy />}</button> : null}{item.originalDownloadUrl ? <a href={item.originalDownloadUrl} download={item.originalFilename} aria-label="Download original"><Download /></a> : null}<button className="delete-action" type="button" onClick={() => void remove(item)} aria-label="Delete" disabled={busy}><Trash2 /></button></div>
              </article>
            )
          })}
        </div>
      ) : null}
      {!loading && !error && !items.length ? <div className="admin-state">{reviewingPending ? 'All caught up. New memories will appear here automatically.' : 'No memories match these filters.'}</div> : null}
      {!loading && !error && items.length ? <div className="moderation-pagination"><p>Showing {memories(items.length)}</p>{paginationError ? <span role="alert">{paginationError}</span> : null}{cursor ? <button type="button" className="button button-secondary" onClick={() => void load(cursor)} disabled={loadingMore || busy}>{loadingMore ? <LoaderCircle className="spin" aria-hidden="true" /> : null}{loadingMore ? 'Loading more…' : paginationError ? 'Try loading more again' : 'Load more memories'}</button> : <small>End of the current results</small>}</div> : null}
      {previewItem && !loading && !error ? (
        <ModerationPreview
          item={previewItem}
          positionLabel={`${previewIndex + 1} of ${countLabel}`}
          busy={busy}
          busyLabel={mutation?.label ?? null}
          error={mutationError}
          onApprove={() => void applyStatus([previewItem.id], 'approved')}
          onReject={() => void applyStatus([previewItem.id], 'rejected')}
          onPrevious={previewIndex > 0 ? () => dispatch({ type: 'step', delta: -1 }) : undefined}
          onNext={previewIndex < items.length - 1 ? () => dispatch({ type: 'step', delta: 1 }) : undefined}
          onClose={() => dispatch({ type: 'close' })}
          onDismissError={() => setMutationError(null)}
        />
      ) : null}
    </div>
  )
}

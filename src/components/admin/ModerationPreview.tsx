import { useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, LoaderCircle, TriangleAlert, X } from 'lucide-react'
import type { AdminMedia } from '../../../shared/contracts'
import { useModalFocus } from '../../hooks/useModalFocus'
import { dayLabel, fullPreviewUrl, guestLabel } from './moderationMedia'

type ModerationPreviewProps = {
  item: AdminMedia
  positionLabel: string
  busy: boolean
  busyLabel: string | null
  error: string | null
  onApprove: () => void
  onReject: () => void
  onPrevious?: () => void
  onNext?: () => void
  onClose: () => void
  onDismissError: () => void
}

/** Shows the thumbnail at once, then the full-size print over it when that has loaded. */
function PreviewPicture({ item }: { item: AdminMedia }) {
  const full = fullPreviewUrl(item)
  const [fullState, setFullState] = useState<'loading' | 'ready' | 'failed'>('loading')
  if (item.mediaType === 'video' && item.originalDownloadUrl) {
    return <video src={item.originalDownloadUrl} poster={item.thumbnailUrl ?? undefined} controls playsInline preload="metadata" aria-label={`Video from ${guestLabel(item)}`} />
  }
  const showFull = Boolean(full) && fullState !== 'failed'
  if (!showFull && !item.thumbnailUrl) return <p className="moderation-preview-missing">No preview available</p>
  const alt = `Memory from ${guestLabel(item)}`
  return (
    <>
      {item.thumbnailUrl && (!showFull || fullState === 'loading') ? <img src={item.thumbnailUrl} alt={showFull ? '' : alt} /> : null}
      {showFull && full ? <img className={fullState === 'ready' ? undefined : 'is-loading'} src={full} alt={alt} onLoad={() => setFullState('ready')} onError={() => setFullState('failed')} /> : null}
    </>
  )
}

export function ModerationPreview({ item, positionLabel, busy, busyLabel, error, onApprove, onReject, onPrevious, onNext, onClose, onDismissError }: ModerationPreviewProps) {
  const dialogRef = useRef<HTMLDivElement>(null)
  const touchStart = useRef<{ x: number; y: number } | null>(null)
  useModalFocus(dialogRef, true)

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [])

  return (
    <div ref={dialogRef} className="moderation-preview" role="dialog" aria-modal="true" aria-labelledby="moderation-preview-title" tabIndex={-1}>
      <div className="moderation-preview-bar">
        <p>{positionLabel}</p>
        <button type="button" className="moderation-preview-close" onClick={onClose} aria-label="Close preview" aria-keyshortcuts="Escape" data-modal-focus-recovery><X aria-hidden="true" /></button>
      </div>
      <figure
        className="moderation-preview-stage"
        onTouchStart={(event) => {
          const touch = event.touches.length === 1 ? event.touches[0] : null
          touchStart.current = touch ? { x: touch.clientX, y: touch.clientY } : null
        }}
        onTouchCancel={() => { touchStart.current = null }}
        onTouchEnd={(event) => {
          const start = touchStart.current
          touchStart.current = null
          const touch = event.changedTouches[0]
          if (!start || !touch) return
          const across = touch.clientX - start.x
          if (Math.abs(across) < 55 || Math.abs(across) < Math.abs(touch.clientY - start.y) * 1.4) return
          if (across > 0) onPrevious?.()
          else onNext?.()
        }}
      >
        <PreviewPicture key={item.id} item={item} />
      </figure>
      <div className="moderation-preview-side">
        <div className="moderation-preview-details">
          <p className="moderation-preview-meta"><span>{dayLabel(item)} · {item.mediaType}</span><b className={`status-pill status-${item.status}`}>{item.status}</b></p>
          <h2 id="moderation-preview-title">{guestLabel(item)}</h2>
          {item.guestMessage ? <blockquote>“{item.guestMessage}”</blockquote> : <p className="moderation-preview-empty">No caption or message.</p>}
        </div>
        {busyLabel ? <p className="moderation-preview-status" role="status"><LoaderCircle className="spin" aria-hidden="true" />{busyLabel}</p> : null}
        {error ? <div className="moderation-notice moderation-notice--error" role="alert"><TriangleAlert aria-hidden="true" /><span>{error}</span><button type="button" onClick={onDismissError}>Dismiss</button></div> : null}
        <p className="moderation-preview-shortcuts"><kbd>A</kbd> approve <kbd>R</kbd> reject <kbd>←</kbd><kbd>→</kbd> move <kbd>Esc</kbd> close</p>
        <div className="moderation-preview-actions">
          <button type="button" className="preview-step" onClick={onPrevious} disabled={!onPrevious} aria-label="Previous memory" aria-keyshortcuts="ArrowLeft"><ChevronLeft aria-hidden="true" /></button>
          <button type="button" className="preview-reject" onClick={onReject} disabled={busy || item.status === 'rejected'} aria-keyshortcuts="R"><X aria-hidden="true" />Reject</button>
          <button type="button" className="preview-approve" onClick={onApprove} disabled={busy || item.status === 'approved'} aria-keyshortcuts="A"><Check aria-hidden="true" />Approve</button>
          <button type="button" className="preview-step" onClick={onNext} disabled={!onNext} aria-label="Next memory" aria-keyshortcuts="ArrowRight"><ChevronRight aria-hidden="true" /></button>
        </div>
      </div>
    </div>
  )
}

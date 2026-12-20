import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Check, LoaderCircle, Plane, X } from 'lucide-react'
import type { EventSlug, PrepareUploadRequest } from '../../../../shared/contracts'
import { PRINT_TEMPLATE_VERSION, type PrintFrameId, type PrintLayoutId } from '../../../../shared/printTemplates'
import { USE_MOCK_DATA } from '../../../config'
import { useLocale } from '../../../context/useLocale'
import { useGalleryVisibility } from '../../../context/useGalleryVisibility'
import { useModalFocus } from '../../../hooks/useModalFocus'
import { copy } from '../../../i18n/copy'
import { GalleryApiError, prepareUploads } from '../../../services/api'
import { UploadTransferError, uploadQueueItem } from '../../../services/upload'
import type { UploadQueueItem } from '../../../types/upload'
import { fingerprintFile } from '../../../utils/files'
import { TurnstileWidget } from '../../../components/upload/TurnstileWidget'
import type { PrintBundle } from '../render'
import { readGuestName, rememberGuestName, rememberPrint } from './myPrints'

const sheetCopy = {
  en: {
    title: 'Send to the wedding wall',
    body: 'Your print goes to the couple’s gallery and the screen at the venue.',
    notice: 'Anyone with the gallery link can see approved prints. Yours may appear on the wedding screen.',
    name: 'Your name', namePlaceholder: 'e.g. Auntie Mariam', optional: 'optional',
    verification: 'Quick security check',
    send: 'Send my print', sending: 'Sending your print…', close: 'Close',
    receivedTitle: 'Received with love.',
    pending: 'It will appear on the wall once the couple’s team approves it.',
    approved: 'It’s in the gallery now. Look out for it on the screen!',
    makeAnother: 'Make another', viewGallery: 'See the gallery', keepEditing: 'Keep editing',
    retry: 'Try again', changedDate: 'The wedding date changed. Check it and send again. Your print is safe.',
  },
  ms: {
    title: 'Hantar ke dinding perkahwinan',
    body: 'Cetakan anda akan ke galeri pasangan dan skrin di majlis.',
    notice: 'Sesiapa yang mempunyai pautan galeri boleh melihat cetakan yang diluluskan. Cetakan anda mungkin dipaparkan pada skrin di majlis.',
    name: 'Nama anda', namePlaceholder: 'cth. Mak Cik Mariam', optional: 'pilihan',
    verification: 'Semakan keselamatan ringkas',
    send: 'Hantar cetakan saya', sending: 'Menghantar cetakan anda…', close: 'Tutup',
    receivedTitle: 'Diterima dengan penuh kasih.',
    pending: 'Cetakan anda akan dipaparkan di dinding selepas diluluskan oleh pasukan pengantin.',
    approved: 'Cetakan anda kini dalam galeri. Nantikan di skrin!',
    makeAnother: 'Buat lagi', viewGallery: 'Lihat galeri', keepEditing: 'Terus menyunting',
    retry: 'Cuba lagi', changedDate: 'Tarikh perkahwinan telah berubah. Semak dan hantar semula. Cetakan anda selamat.',
  },
}

type Props = {
  open: boolean
  previewUrl: string | null
  layout: PrintLayoutId
  frame: PrintFrameId
  celebration: EventSlug | null
  caption: string
  /** Renders the print plus its gallery copies; called when the guest taps Send. */
  prepare: () => Promise<PrintBundle & { serial: string }>
  boothToken: () => Promise<string>
  onClose: () => void
  onMakeAnother: () => void
  onViewGallery: () => void
}

type Phase = 'form' | 'sending' | 'done'

export function SendPrintSheet({ open, previewUrl, layout, frame, celebration, caption, prepare, boothToken, onClose, onMakeAnother, onViewGallery }: Props) {
  const { locale } = useLocale()
  const s = sheetCopy[locale]
  const u = copy[locale].upload
  const { refresh } = useGalleryVisibility()
  const dialogRef = useRef<HTMLDivElement>(null)
  const nameId = useId()
  const [name, setName] = useState(readGuestName)
  const [phase, setPhase] = useState<Phase>('form')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [status, setStatus] = useState<'pending' | 'approved'>('pending')
  const [turnstileToken, setTurnstileToken] = useState('')
  const [verificationVersion, setVerificationVersion] = useState(0)
  const pendingItem = useRef<UploadQueueItem | null>(null)
  /** Mirrors pendingItem for rendering: a prepared upload can be retried without a new check. */
  const [resumable, setResumable] = useState(false)
  /** The print just made for sending, shown when no earlier preview is ready. */
  const [sentPreview, setSentPreview] = useState<string | null>(null)
  const shownPreview = previewUrl ?? sentPreview
  useEffect(() => () => { if (sentPreview) URL.revokeObjectURL(sentPreview) }, [sentPreview])
  const requestId = useRef(crypto.randomUUID())

  useModalFocus(dialogRef, open)

  const reset = useCallback(() => {
    setPhase('form'); setProgress(0); setError(''); setTurnstileToken('')
    setVerificationVersion(value => value + 1)
    pendingItem.current = null
    setResumable(false)
    requestId.current = crypto.randomUUID()
  }, [])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape' && phase !== 'sending') onClose() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, phase, onClose])

  const message = (reason: unknown) => {
    if (reason instanceof UploadTransferError) {
      if (reason.code === 'NETWORK_INTERRUPTED') return u.networkInterrupted
      if (reason.code === 'UPLOAD_STALLED') return u.uploadStalled
      return u.uploadRejected
    }
    if (reason instanceof GalleryApiError) {
      if (['UPLOADS_CLOSED', 'EVENT_UPLOADS_CLOSED'].includes(reason.code)) return u.checkInClosed
      if (['EVENT_NOT_AVAILABLE', 'EVENT_NOT_VISIBLE', 'DATE_CHANGED'].includes(reason.code)) return s.changedDate
      if (['TURNSTILE_REQUIRED', 'TURNSTILE_FAILED', 'TURNSTILE_UNAVAILABLE'].includes(reason.code)) return u.verificationFailed
      if (reason.code === 'DUPLICATE_FILE') return u.alreadyUploaded
      if (reason.code === 'RATE_LIMITED' || reason.code === 'BOOTH_LIMIT') return u.rateLimited
      if (reason.code === 'STORAGE_LIMIT') return u.storageFull
      if (reason.code === 'NETWORK_ERROR' || reason.code.startsWith('HTTP_')) return u.connectionLost
      return locale === 'en' ? reason.message : u.uploadFailed
    }
    return u.connectionLost
  }

  const transfer = async (item: UploadQueueItem, retry: boolean) => {
    const result = await uploadQueueItem(item, value => setProgress(Math.min(99, value)), { refreshBeforeUpload: retry })
    pendingItem.current = null
    setResumable(false)
    setProgress(100)
    setStatus(result.status)
    rememberPrint({ mediaId: result.mediaId, sentAt: Date.now(), layout, status: result.status })
    setPhase('done')
  }

  const send = async () => {
    if (phase === 'sending' || !celebration) return
    setError(''); setPhase('sending'); setProgress(0)
    rememberGuestName(name)
    try {
      if (pendingItem.current) { await transfer(pendingItem.current, true); return }
      const policy = await refresh()
      const day = policy.events.find(event => event.slug === celebration)
      if (!day) throw new GalleryApiError(s.changedDate, 'DATE_CHANGED')
      if (!policy.uploadsEnabled || !day.uploadEnabled) throw new GalleryApiError(u.checkInClosed, 'UPLOADS_CLOSED')
      const [bundle, token] = await Promise.all([prepare(), boothToken()])
      if (!previewUrl) setSentPreview(URL.createObjectURL(bundle.print))
      const file = new File([bundle.print], `aleem-nurulain-${layout}-${bundle.serial || Date.now()}.jpg`, { type: 'image/jpeg' })
      const fingerprint = await fingerprintFile(file)
      const clientId = crypto.randomUUID()
      const payload: PrepareUploadRequest = {
        requestId: requestId.current,
        eventSlug: celebration,
        guestName: name.trim() || undefined,
        guestMessage: caption.trim() || undefined,
        turnstileToken: turnstileToken || 'development-bypass',
        files: [{ clientId, filename: file.name, mimeType: 'image/jpeg', size: file.size, mediaType: 'photo', fingerprint, width: bundle.width, height: bundle.height, variants: bundle.derivatives.map(item => item.intent) }],
        print: { layout, frame, templateVersion: PRINT_TEMPLATE_VERSION, boothToken: token },
      }
      const response = await prepareUploads(payload)
      const prepared = response.uploads.find(upload => upload.clientId === clientId)
      if (!prepared) throw new GalleryApiError(u.uploadFailed, 'PREPARE_FAILED')
      const item: UploadQueueItem = { clientId, file, mediaType: 'photo', previewUrl: '', fingerprint, derivatives: bundle.derivatives, derivativeStatus: 'pending', prepared, state: 'uploading', progress: 0 }
      pendingItem.current = item
      setResumable(true)
      await transfer(item, false)
    } catch (reason) {
      if (reason instanceof GalleryApiError && ['UPLOAD_AUTHORIZATION_EXPIRED', 'INVALID_UPLOAD_STATE', 'REQUEST_ID_CONFLICT'].includes(reason.code)) {
        pendingItem.current = null
        setResumable(false)
        requestId.current = crypto.randomUUID()
      }
      if (!pendingItem.current) { setTurnstileToken(''); setVerificationVersion(value => value + 1) }
      setError(message(reason))
      setPhase('form')
    }
  }

  if (!open) return null
  const canSend = Boolean(celebration) && (Boolean(turnstileToken) || USE_MOCK_DATA || resumable)

  return (
    <div className="send-overlay" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget && phase !== 'sending') onClose() }}>
      <div ref={dialogRef} className="send-sheet" role="dialog" aria-modal="true" aria-labelledby="send-title" tabIndex={-1}>
        <button type="button" className="send-close" onClick={phase === 'done' ? () => { reset(); onClose() } : onClose} disabled={phase === 'sending'} aria-label={s.close} data-modal-autofocus><X aria-hidden="true" /></button>
        {phase === 'done' ? <div className="send-receipt" role="status">
          <div className="send-receipt-print">{shownPreview ? <img src={shownPreview} alt="" /> : null}<span className="send-receipt-badge"><Check size={16} aria-hidden="true" /></span></div>
          <h2 id="send-title" data-modal-focus-recovery tabIndex={-1}>{s.receivedTitle}</h2>
          <p>{status === 'approved' ? s.approved : s.pending}</p>
          <div className="send-actions">
            <button type="button" className="button button-primary" onClick={() => { reset(); onMakeAnother() }}>{s.makeAnother}</button>
            <button type="button" className="button button-secondary" onClick={() => { reset(); onViewGallery() }}>{s.viewGallery}</button>
          </div>
        </div> : <>
          <div className="send-head">
            {shownPreview ? <img className="send-thumb" src={shownPreview} alt="" /> : <span className="send-thumb send-thumb--empty" aria-hidden="true" />}
            <div><h2 id="send-title" data-modal-focus-recovery tabIndex={-1}>{s.title}</h2><p>{s.body}</p></div>
          </div>
          <label className="send-field" htmlFor={nameId}><span>{s.name} <small>{s.optional}</small></span>
            <input id={nameId} value={name} maxLength={80} autoComplete="name" placeholder={s.namePlaceholder} onChange={event => setName(event.target.value)} disabled={phase === 'sending'} />
          </label>
          <p className="send-notice">{s.notice}</p>
          {!resumable ? <div className="send-verification"><span>{s.verification}</span><TurnstileWidget resetKey={verificationVersion} onToken={setTurnstileToken} onError={setError} /></div> : null}
          {error ? <p className="send-error" role="alert">{error}</p> : null}
          {phase === 'sending' ? <div className="send-progress" role="progressbar" aria-label={s.sending} aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress}><span style={{ width: `${progress}%` }} /><Plane aria-hidden="true" style={{ left: `calc(${progress}% - 9px)` }} /></div> : null}
          <div className="send-actions">
            <button type="button" className="button button-primary" onClick={() => void send()} disabled={!canSend || phase === 'sending'}>{phase === 'sending' ? <><LoaderCircle className="spin" size={17} aria-hidden="true" />{s.sending}</> : error && resumable ? s.retry : s.send}</button>
            <button type="button" className="booth-link" onClick={onClose} disabled={phase === 'sending'}>{s.keepEditing}</button>
          </div>
        </>}
      </div>
    </div>
  )
}

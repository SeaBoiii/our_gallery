import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Check, Download, LoaderCircle, Send } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { LanguageToggle } from '../components/LanguageToggle'
import { WeddingMonogram } from '../components/WeddingMonogram'
import { useLocale } from '../context/useLocale'
import { useGalleryVisibility } from '../context/useGalleryVisibility'
import type { BoothSessionResponse } from '../../shared/contracts'
import { startBoothSession } from '../services/api'
import { CameraCapture } from '../features/polaroid/CameraCapture'
import { polaroidCopy } from '../features/polaroid/copy'
import { exportPhotobooth, exportPrintBundle, getBoothLayout, normalizePhotoCrop } from '../features/polaroid/render'
import type { BoothLayout, BoothSettings } from '../features/polaroid/types'
import { StartScreen } from '../features/polaroid/studio/StartScreen'
import { StudioStage } from '../features/polaroid/studio/StudioStage'
import { StudioTools, type ToolTab } from '../features/polaroid/studio/StudioTools'
import { SendPrintSheet } from '../features/polaroid/studio/SendPrintSheet'
import { clearDraft, loadDraft, saveDraft, type StoredDraft } from '../features/polaroid/studio/draftStore'
import { savePrintFile } from '../features/polaroid/studio/savePrint'
import { useBoothDraft, type Slot } from '../features/polaroid/studio/useBoothDraft'
import '../styles/polaroid.css'

type PageError = 'exportError' | 'visibilityError' | 'dateChanged' | 'uploadsClosed' | 'renderError'
type CameraSession = { count: 1 | 4; target: number | null; aspectRatio: number }
type Prepared = { key: string; file: File; url: string }

const printKey = (settings: BoothSettings, slots: Slot[]) => JSON.stringify({ settings, slots: slots.map(slot => slot ? [slot.file.name, slot.file.size, slot.file.lastModified, normalizePhotoCrop(slot.crop)] : null) })

export default function PolaroidPage() {
  const { locale } = useLocale()
  const t = polaroidCopy[locale]
  const navigate = useNavigate()
  const { config, status: visibilityStatus, refresh } = useGalleryVisibility()
  const draft = useBoothDraft({ locale })
  const { slots, settings, update, addFiles, complete, required, filled, loading } = draft
  const chooserRef = useRef<HTMLInputElement>(null)
  const chooserIntent = useRef<{ target: number | null; chooseLayout: boolean }>({ target: null, chooseLayout: false })
  const session = useRef<Promise<BoothSessionResponse> | null>(null)
  const [phase, setPhase] = useState<'start' | 'studio'>('start')
  const [storedDraft, setStoredDraft] = useState<StoredDraft | null>(null)
  const [tab, setTab] = useState<ToolTab>('photos')
  const [camera, setCamera] = useState<CameraSession | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<PageError | null>(null)
  const [savedKey, setSavedKey] = useState<string | null>(null)
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null)
  const [sendOpen, setSendOpen] = useState(false)
  const [prepared, setPrepared] = useState<Prepared | null>(null)
  const [rendered, setRendered] = useState(false)
  const key = useMemo(() => printKey(settings, slots), [settings, slots])

  useEffect(() => { document.title = `Aleem & Nurulain — ${t.title}` }, [t.title])
  useEffect(() => { window.scrollTo({ top: 0 }) }, [phase])
  useEffect(() => { if (settings.locale !== locale) update({ locale }) }, [locale, settings.locale, update])

  // Offer to resume a draft left from a reload or an accidental swipe back.
  useEffect(() => {
    let alive = true
    void loadDraft().then(found => { if (alive) setStoredDraft(found) })
    return () => { alive = false }
  }, [])

  // Keep the printed date in step with the server: a single visible day is assigned; on the
  // both-days policy the guest chooses, and a choice that is no longer visible is cleared.
  useEffect(() => {
    if (visibilityStatus !== 'ready' || !config) return
    const next = config.mode !== 'both' ? config.mode : settings.celebration && config.events.some(event => event.slug === settings.celebration) ? settings.celebration : null
    if (next !== settings.celebration) update({ celebration: next })
  }, [config, visibilityStatus, settings.celebration, update])

  const ensureSession = useCallback(async () => {
    const pending = session.current ?? startBoothSession()
    session.current = pending
    try {
      const current = await pending
      if (Date.parse(current.expiresAt) - Date.now() < 60_000) throw new Error('expired')
      return current
    } catch (reason) {
      session.current = null
      throw reason
    }
  }, [])

  // A booth session gives the print its serial number and lets the Worker accept it.
  useEffect(() => {
    if (phase !== 'studio' || settings.serial) return
    let alive = true
    void ensureSession().then(current => { if (alive) update({ serial: current.serial }) }).catch(() => undefined)
    return () => { alive = false }
  }, [phase, settings.serial, ensureSession, update])

  // Persist the working draft so a reload never loses a guest's photos.
  useEffect(() => {
    if (phase !== 'studio') return
    const timer = window.setTimeout(() => { void saveDraft({ settings, slots: slots.map(slot => slot ? { file: slot.file, crop: slot.crop } : null) }) }, 600)
    return () => window.clearTimeout(timer)
  }, [phase, settings, slots])

  // Render the finished print ahead of time, so "Save to phone" can open the share sheet
  // straight from the tap (iOS refuses a share that starts after a slow export).
  useEffect(() => {
    if (!complete || !settings.celebration || !rendered) return
    let alive = true
    const timer = window.setTimeout(() => {
      void exportPhotobooth(slots, settings).then(blob => {
        if (!alive) return
        const file = new File([blob], `aleem-nurulain-${settings.layout}-${settings.serial || Date.now()}.jpg`, { type: 'image/jpeg' })
        setPrepared(current => { if (current) URL.revokeObjectURL(current.url); return { key, file, url: URL.createObjectURL(file) } })
      }).catch(() => undefined)
    }, 700)
    return () => { alive = false; window.clearTimeout(timer) }
  }, [complete, settings, slots, key, rendered])
  useEffect(() => () => { if (prepared) URL.revokeObjectURL(prepared.url) }, [prepared])

  const onRendered = useCallback((ok: boolean) => { setRendered(ok); setError(current => ok ? (current === 'renderError' ? null : current) : 'renderError') }, [])

  const openChooser = (target: number | null, chooseLayout = false) => {
    chooserIntent.current = { target, chooseLayout }
    const input = chooserRef.current
    if (!input) return
    input.multiple = target === null
    input.click()
  }
  const openCamera = (target: number | null, layout?: BoothLayout) => {
    const geometry = getBoothLayout(layout ?? settings.layout)
    const rect = geometry.photoRects[target ?? 0]
    setCamera({ count: target === null && geometry.photoRects.length > 1 ? 4 : 1, target, aspectRatio: rect.width / rect.height })
  }
  const enterStudio = (nextTab: ToolTab = 'frame') => { setPhase('studio'); setTab(nextTab) }

  const startFresh = async (layout: BoothLayout | null) => {
    draft.clear()
    setStoredDraft(null)
    void clearDraft()
    if (layout) { update({ layout }); openCamera(null, layout) }
    else openChooser(null, true)
  }

  const resume = async () => {
    const stored = storedDraft
    if (!stored) return
    setStoredDraft(null)
    if (await draft.restore(stored.slots, { ...stored.settings, locale, serial: '' })) enterStudio()
  }

  const onFiles = async (files: File[]) => {
    const { target, chooseLayout } = chooserIntent.current
    const ok = await addFiles(files, { target, chooseLayout })
    // Photos still to add? Start on the Photos tab; otherwise go straight to frames.
    if (ok && phase === 'start') enterStudio(chooseLayout && files.length > 1 && files.length < 4 ? 'photos' : 'frame')
  }

  const save = async () => {
    if (!complete || !settings.celebration || busy) return
    setError(null)
    let file = prepared?.key === key ? prepared.file : null
    if (!file) {
      setBusy(true)
      try {
        const blob = await exportPhotobooth(slots, settings)
        file = new File([blob], `aleem-nurulain-${settings.layout}-${settings.serial || Date.now()}.jpg`, { type: 'image/jpeg' })
      } catch { setError('exportError'); return } finally { setBusy(false) }
    }
    const outcome = await savePrintFile(file, 'Aleem & Nurulain')
    if (outcome === 'preview') setFallbackUrl(URL.createObjectURL(file))
    else if (outcome !== 'cancelled') setSavedKey(key)
  }

  const uploadAllowed = Boolean(visibilityStatus === 'ready' && config?.uploadsEnabled && config.events.find(event => event.slug === settings.celebration)?.uploadEnabled)
  const disabled = loading || busy
  const remaining = required - filled
  const visibleError = error ?? draft.error ?? (visibilityStatus === 'error' && !config ? 'visibilityError' : null)

  return <main className={`booth booth--${phase}`}>
    <header className="booth-header">
      <Link className="booth-back" to="/gallery#gallery"><ArrowLeft size={16} aria-hidden="true" /><span>{t.back}</span></Link>
      <Link className="booth-brand" to="/" aria-label="Aleem & Nurulain"><WeddingMonogram compact /></Link>
      <LanguageToggle />
    </header>

    {phase === 'start'
      ? <StartScreen t={t} disabled={disabled} hasDraft={Boolean(storedDraft)} onSnapOne={() => void startFresh('single')} onSnapStrip={() => void startFresh('strip')} onChoose={() => void startFresh(null)} onResume={() => void resume()} onDiscardDraft={() => { setStoredDraft(null); void clearDraft() }} />
      : <div className="booth-studio">
        <h1 className="visually-hidden">{t.title}</h1>
        <StudioStage draft={draft} t={t} disabled={disabled} onEmptySlot={index => openChooser(index)} onRendered={onRendered} />
        <StudioTools draft={draft} t={t} tab={tab} onTab={setTab} disabled={disabled} config={config} visibilityStatus={visibilityStatus} celebration={settings.celebration}
          onChoose={target => openChooser(target)} onCamera={target => openCamera(target)} />
        <div className="booth-actions">
          {visibleError ? <div className="booth-error" role="alert"><p>{t.errors[visibleError]}</p>{visibleError === 'visibilityError' ? <button type="button" className="booth-link" onClick={() => void refresh().catch(() => undefined)}>{t.retry}</button> : null}</div> : null}
          {!complete ? <p className="booth-actions-note">{t.remaining(remaining)}</p>
            : !settings.celebration ? <p className="booth-actions-note">{visibilityStatus === 'loading' ? t.checkingDates : t.dateRequired}</p>
            : !uploadAllowed && visibilityStatus === 'ready' ? <p className="booth-actions-note">{t.uploadsClosed}</p>
            : savedKey === key ? <p className="booth-actions-note booth-actions-note--done" role="status"><Check size={14} aria-hidden="true" />{t.saved}</p> : null}
          <div className="booth-actions-buttons">
            <button type="button" className="button button-secondary" disabled={!complete || !settings.celebration || disabled} onClick={() => void save()}>{busy ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}{busy ? t.saving : t.save}</button>
            <button type="button" className="button button-primary" disabled={!complete || !settings.celebration || !uploadAllowed || disabled} onClick={() => setSendOpen(true)}><Send size={17} aria-hidden="true" />{t.send}</button>
          </div>
        </div>
      </div>}

    <footer className="booth-footer">Aleem <i>&amp;</i> Nurulain <span>·</span> {t.footer}</footer>

    <input ref={chooserRef} className="visually-hidden" type="file" multiple accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif" tabIndex={-1} aria-hidden="true" onChange={event => { void onFiles(Array.from(event.currentTarget.files || [])); event.currentTarget.value = '' }} />
    {camera ? <CameraCapture shotCount={camera.count} aspectRatio={camera.aspectRatio} onClose={() => setCamera(null)}
      onChoosePhoto={() => { const target = camera.target; setCamera(null); openChooser(target, phase === 'start' && target === null) }} onComplete={files => { const target = camera.target; setCamera(null); void addFiles(files, { target }).then(ok => { if (ok && phase === 'start') enterStudio() }) }} /> : null}
    {fallbackUrl ? <div className="booth-save-fallback" role="dialog" aria-modal="true" aria-label={t.save}>
      <img src={fallbackUrl} alt={t.preview} />
      <p>{t.pressToSave}</p>
      <div><a className="button button-secondary" href={fallbackUrl} download={`aleem-nurulain-${settings.layout}.jpg`}>{t.download}</a><button type="button" className="button button-primary" onClick={() => { URL.revokeObjectURL(fallbackUrl); setFallbackUrl(null); setSavedKey(key) }}>{t.done}</button></div>
    </div> : null}
    <SendPrintSheet open={sendOpen} previewUrl={prepared?.key === key ? prepared.url : null} layout={settings.layout} frame={settings.frame} celebration={settings.celebration} caption={settings.caption}
      prepare={async () => ({ ...await exportPrintBundle(slots, settings), serial: settings.serial })}
      boothToken={async () => (await ensureSession()).token}
      onClose={() => setSendOpen(false)}
      onMakeAnother={() => { setSendOpen(false); draft.clear(); void clearDraft(); update({ caption: '', serial: '' }); setPhase('start') }}
      onViewGallery={() => { setSendOpen(false); void clearDraft(); navigate('/gallery#gallery') }} />
  </main>
}

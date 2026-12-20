import { useEffect, useId, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Camera, Check, ImagePlus, RotateCcw, RotateCw } from 'lucide-react'
import type { EventSlug, PublicGalleryConfig } from '../../../../shared/contracts'
import { CAPTION_FONT_IDS, PRINT_FRAMES, PRINT_FRAME_IDS, PRINT_LAYOUT_IDS, PRINT_LOOK_IDS, STAMP_IDS, frameSupportsLayout, type PaperTintId, type PrintFrameId, type PrintLookId } from '../../../../shared/printTemplates'
import { applyPhotoFinish, drawPhotobooth, MAX_CAPTION_LENGTH, MAX_SIGNATURE_LENGTH } from '../render'
import type { StudioCopy } from '../copy'
import type { BoothSettings } from '../types'
import type { BoothDraft, Slot } from './useBoothDraft'

export type ToolTab = 'photos' | 'layout' | 'frame' | 'look' | 'words'
const TABS: ToolTab[] = ['photos', 'layout', 'frame', 'look', 'words']

type Props = {
  draft: BoothDraft
  t: StudioCopy
  tab: ToolTab
  onTab: (tab: ToolTab) => void
  disabled: boolean
  config: PublicGalleryConfig | null
  visibilityStatus: 'loading' | 'ready' | 'error'
  celebration: EventSlug | null
  onChoose: (target: number | null) => void
  onCamera: (target: number | null) => void
}

/** The thumb-zone tool tray: one tab at a time, so every change shows on the print above. */
export function StudioTools(props: Props) {
  const { t, tab, onTab } = props
  const tabsId = useId()
  return (
    <section className="booth-tools">
      <div className="booth-tabs" role="tablist" aria-label={t.preview}>
        {TABS.map(name => <button key={name} type="button" role="tab" id={`${tabsId}-${name}`} aria-selected={tab === name} aria-controls={`${tabsId}-panel`} tabIndex={tab === name ? 0 : -1}
          onClick={() => onTab(name)}
          onKeyDown={event => {
            const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0
            if (!step) return
            event.preventDefault()
            const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length]
            onTab(next)
            document.getElementById(`${tabsId}-${next}`)?.focus()
          }}>{t.tabs[name]}</button>)}
      </div>
      <div className="booth-panel" role="tabpanel" id={`${tabsId}-panel`} aria-labelledby={`${tabsId}-${tab}`}>
        <fieldset disabled={props.disabled}>
          {tab === 'photos' ? <PhotosPanel {...props} /> : null}
          {tab === 'layout' ? <LayoutPanel {...props} /> : null}
          {tab === 'frame' ? <FramePanel {...props} /> : null}
          {tab === 'look' ? <LookPanel {...props} /> : null}
          {tab === 'words' ? <WordsPanel {...props} /> : null}
        </fieldset>
      </div>
    </section>
  )
}

function SlotThumbnail({ slot }: { slot: Slot }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const context = ref.current?.getContext('2d')
    if (!context || !slot) return
    const { photo } = slot
    const scale = Math.max(96 / photo.width, 96 / photo.height)
    context.clearRect(0, 0, 96, 96)
    context.drawImage(photo.source, (96 - photo.width * scale) / 2, (96 - photo.height * scale) / 2, photo.width * scale, photo.height * scale)
  }, [slot])
  return <canvas ref={ref} width={96} height={96} aria-hidden="true" />
}

function PhotosPanel({ draft, t, onChoose, onCamera }: Props) {
  const { slots, selected, setSelected, required, updateCrop, move } = draft
  const slot = slots[selected]
  const crop = slot?.crop
  return (
    <div className="booth-photos">
      <div className="booth-shot-list">
        {slots.slice(0, required).map((entry, index) => <button type="button" key={index} aria-pressed={selected === index} aria-label={`${t.shot} ${index + 1}${entry ? '' : ` — ${t.emptyShot}`}`} onClick={() => setSelected(index)}>
          {entry ? <SlotThumbnail slot={entry} /> : <ImagePlus size={18} aria-hidden="true" />}<span>{index + 1}</span>
        </button>)}
      </div>
      <div className="booth-chip-row">
        <button type="button" className="booth-chip" onClick={() => onCamera(selected)}><Camera size={15} aria-hidden="true" />{slot ? t.retake : t.takePhoto}</button>
        <button type="button" className="booth-chip" onClick={() => onChoose(selected)}><ImagePlus size={15} aria-hidden="true" />{slot ? t.replace : t.choosePhoto}</button>
        {slot && crop ? <>
          <button type="button" className="booth-chip" onClick={() => updateCrop({ rotation: ((crop.rotation + 90) % 360) as 0 | 90 | 180 | 270, positionX: 0, positionY: 0 }, selected)}><RotateCw size={15} aria-hidden="true" />{t.rotate}</button>
          <button type="button" className="booth-chip" onClick={() => updateCrop({ zoom: 1, positionX: 0, positionY: 0, rotation: 0 }, selected)}><RotateCcw size={15} aria-hidden="true" />{t.resetCrop}</button>
        </> : null}
        {required > 1 ? <>
          <button type="button" className="booth-chip" onClick={() => move(selected, -1)} disabled={selected === 0} aria-label={t.earlier}><ArrowLeft size={15} aria-hidden="true" /></button>
          <button type="button" className="booth-chip" onClick={() => move(selected, 1)} disabled={selected === required - 1} aria-label={t.later}><ArrowRight size={15} aria-hidden="true" /></button>
        </> : null}
      </div>
      {slot && crop ? <label className="booth-range">
        <span>{t.zoom}<output>{crop.zoom.toFixed(1)}×</output></span>
        <input type="range" min="1" max="3" step="0.05" value={crop.zoom} aria-valuetext={`${crop.zoom.toFixed(1)}×`} onChange={event => updateCrop({ zoom: Number(event.target.value) }, selected)} />
      </label> : null}
      <p className="booth-note">{t.cropHint}</p>
    </div>
  )
}

function LayoutPanel({ draft, t }: Props) {
  const { settings, update } = draft
  return (
    <div className="booth-option-grid booth-option-grid--layouts">
      {PRINT_LAYOUT_IDS.map(layout => <button type="button" key={layout} className="booth-option" aria-pressed={settings.layout === layout} onClick={() => update({ layout })}>
        <span className={`booth-layout-icon booth-layout-icon--${layout}`} aria-hidden="true">{Array.from({ length: layout === 'single' || layout === 'wide' ? 1 : 4 }, (_, index) => <i key={index} />)}</span>
        <span className="booth-option-label">{t.layouts[layout]}<small>{t.layoutDetails[layout]}</small></span>
        {settings.layout === layout ? <Check className="booth-option-check" size={15} aria-hidden="true" /> : null}
      </button>)}
    </div>
  )
}

/** Thumbnails are drawn one at a time so the preview stays responsive. */
let thumbnailQueue: Promise<void> = Promise.resolve()

function FrameThumb({ draft, frame }: { draft: BoothDraft; frame: PrintFrameId }) {
  const ref = useRef<HTMLCanvasElement>(null)
  const { slots, settings } = draft
  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      thumbnailQueue = thumbnailQueue.then(() => controller.signal.aborted ? undefined : drawPhotobooth(canvas, slots, { ...settings, frame, caption: '', signature: '', stamp: 'none', dateStamp: false, serial: '' }, { scale: 0.25, cacheSlots: false, signal: controller.signal })).catch(() => undefined)
    }, 180)
    return () => { controller.abort(); window.clearTimeout(timer) }
  }, [slots, settings, frame])
  return <canvas ref={ref} className="booth-frame-thumb" aria-hidden="true" />
}

const tintSwatch: Record<PaperTintId, string> = { ivory: '#f8f3ea', blush: '#f6e9e3', sage: '#e9ede3', navy: '#0b3445', black: '#17191c' }

/** One tap sets a whole look the couple chose: frame, paper, film look, writing style and stamp. */
const COUPLES_PICKS = [
  { id: 'boarding', settings: { frame: 'boarding', paper: 'ivory', finish: 'warm', captionFont: 'type', stamp: 'none' } },
  { id: 'midnight', settings: { frame: 'midnight', paper: 'ivory', finish: 'mono', captionFont: 'serif', stamp: 'seal' } },
  { id: 'orchid', settings: { frame: 'orchid', paper: 'ivory', finish: 'golden', captionFont: 'hand', stamp: 'none' } },
  { id: 'songket', settings: { frame: 'songket', paper: 'navy', finish: 'original', captionFont: 'serif', stamp: 'none' } },
  { id: 'scrapbook', settings: { frame: 'kraft', paper: 'ivory', finish: 'disposable', captionFont: 'hand', stamp: 'hearts' } },
] as const satisfies readonly { id: keyof StudioCopy['picks']; settings: Partial<BoothSettings> }[]

function FramePanel({ draft, t }: Props) {
  const { settings, update } = draft
  const frames = PRINT_FRAME_IDS.filter(frame => PRINT_FRAMES[frame].released && frameSupportsLayout(frame, settings.layout))
  const picks = COUPLES_PICKS.filter(pick => PRINT_FRAMES[pick.settings.frame].released && frameSupportsLayout(pick.settings.frame, settings.layout))
  const papers: PaperTintId[] = settings.frame === 'ivory' ? ['ivory', 'blush', 'sage', 'navy', 'black'] : settings.frame === 'songket' ? ['ivory', 'navy'] : []
  return (
    <div className="booth-frames">
      <div className="booth-field booth-picks">
        <span className="booth-field-label">{t.picksLabel}</span>
        <div className="booth-chip-row">{picks.map(pick => <button type="button" key={pick.id} className="booth-chip" aria-pressed={Object.entries(pick.settings).every(([key, value]) => settings[key as keyof BoothSettings] === value)} onClick={() => update({ ...pick.settings })}>{t.picks[pick.id]}</button>)}</div>
      </div>
      <div className="booth-scroll-row" role="radiogroup" aria-label={t.tabs.frame}>
        {frames.map(frame => <button type="button" key={frame} role="radio" aria-checked={settings.frame === frame} className="booth-frame-option" onClick={() => update({ frame })}>
          <span className={`booth-frame-preview booth-frame-preview--${settings.layout}`}><FrameThumb draft={draft} frame={frame} />{settings.frame === frame ? <Check size={14} aria-hidden="true" /> : null}</span>
          <span>{t.frames[frame]}</span>
        </button>)}
      </div>
      {papers.length ? <div className="booth-field">
        <span className="booth-field-label">{t.paperLabel}</span>
        <div className="booth-swatches" role="radiogroup" aria-label={t.paperLabel}>
          {papers.map(paper => <button type="button" key={paper} role="radio" aria-checked={settings.paper === paper || (settings.frame === 'songket' && paper === 'ivory' && settings.paper !== 'navy')} aria-label={t.papers[paper]} title={t.papers[paper]} style={{ background: tintSwatch[paper] }} onClick={() => update({ paper })} />)}
        </div>
      </div> : null}
    </div>
  )
}

function LookChip({ slot, look }: { slot: Slot; look: PrintLookId }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const context = canvas?.getContext('2d', { willReadFrequently: true })
    if (!canvas || !context) return
    context.fillStyle = '#e9e5dd'
    context.fillRect(0, 0, 72, 72)
    if (!slot) return
    const { photo } = slot
    const scale = Math.max(72 / photo.width, 72 / photo.height)
    context.drawImage(photo.source, (72 - photo.width * scale) / 2, (72 - photo.height * scale) / 2, photo.width * scale, photo.height * scale)
    if (look === 'original') return
    try {
      const pixels = context.getImageData(0, 0, 72, 72)
      applyPhotoFinish(pixels.data, look)
      context.putImageData(pixels, 0, 0)
    } catch { /* A tainted or unavailable canvas keeps the plain thumbnail. */ }
  }, [slot, look])
  return <canvas ref={ref} width={72} height={72} aria-hidden="true" />
}

function LookPanel({ draft, t }: Props) {
  const { settings, update, slots, selected } = draft
  const slot = slots[selected] ?? slots.find(Boolean) ?? null
  return (
    <div className="booth-looks">
      <div className="booth-scroll-row" role="radiogroup" aria-label={t.tabs.look}>
        {PRINT_LOOK_IDS.map(look => <button type="button" key={look} role="radio" aria-checked={settings.finish === look} className="booth-look-option" onClick={() => update({ finish: look })}>
          <span className="booth-look-preview"><LookChip slot={slot} look={look} />{settings.finish === look ? <Check size={14} aria-hidden="true" /> : null}</span>
          <span>{t.looks[look]}</span>
        </button>)}
      </div>
      {settings.finish !== 'original' ? <label className="booth-range">
        <span>{t.strength}<output>{Math.round(settings.strength * 100)}%</output></span>
        <input type="range" min="0.2" max="1" step="0.05" value={settings.strength} onChange={event => update({ strength: Number(event.target.value) })} />
      </label> : null}
      <label className="booth-toggle"><input type="checkbox" checked={settings.grain} onChange={event => update({ grain: event.target.checked })} /><span>{t.grain}</span></label>
      <label className="booth-toggle"><input type="checkbox" checked={settings.leak} onChange={event => update({ leak: event.target.checked })} /><span>{t.leak}</span></label>
    </div>
  )
}

function WordsPanel({ draft, t, config, visibilityStatus, celebration }: Props) {
  const { settings, update } = draft
  const captionId = useId()
  const signatureId = useId()
  const dateId = useId()
  const [chipsOpen, setChipsOpen] = useState(false)
  return (
    <div className="booth-words">
      <div className="booth-field">
        <label htmlFor={captionId} className="booth-field-label">{t.caption} <small>{t.optional}</small></label>
        <input id={captionId} value={settings.caption} maxLength={MAX_CAPTION_LENGTH} placeholder={t.captionPlaceholder} autoComplete="off" enterKeyHint="done" onChange={event => update({ caption: event.target.value })} />
        <div className="booth-field-meta"><button type="button" className="booth-link" aria-expanded={chipsOpen} onClick={() => setChipsOpen(open => !open)}>{t.captionIdeas}</button><span>{settings.caption.length} / {MAX_CAPTION_LENGTH}</span></div>
        {chipsOpen ? <div className="booth-chip-row">{t.captionChips.map(chip => <button type="button" key={chip} className="booth-chip" onClick={() => { update({ caption: chip }); setChipsOpen(false) }}>{chip}</button>)}</div> : null}
      </div>
      <div className="booth-field">
        <span className="booth-field-label">{t.fontLabel}</span>
        <div className="booth-segmented" role="radiogroup" aria-label={t.fontLabel}>
          {CAPTION_FONT_IDS.map(font => <button type="button" key={font} role="radio" aria-checked={settings.captionFont === font} className={`booth-font-${font}`} onClick={() => update({ captionFont: font })}>{t.fonts[font]}</button>)}
        </div>
      </div>
      <div className="booth-field">
        <label htmlFor={signatureId} className="booth-field-label">{t.signature} <small>{t.optional}</small></label>
        <input id={signatureId} value={settings.signature} maxLength={MAX_SIGNATURE_LENGTH} placeholder={t.signaturePlaceholder} autoComplete="name" onChange={event => update({ signature: event.target.value })} />
      </div>
      {visibilityStatus === 'ready' && config ? config.mode === 'both' ? <div className="booth-field">
        <label htmlFor={dateId} className="booth-field-label">{t.date}</label>
        <select id={dateId} value={celebration || ''} onChange={event => update({ celebration: event.target.value === 'solemnisation' || event.target.value === 'reception' ? event.target.value : null })}>
          <option value="">{t.chooseDate}</option>
          {config.events.map(event => <option key={event.slug} value={event.slug}>{event.slug === 'solemnisation' ? t.dayOne : t.dayTwo}</option>)}
        </select>
        {!celebration ? <p className="booth-note" role="status">{t.dateRequired}</p> : null}
      </div> : null : visibilityStatus === 'loading' ? <p className="booth-note" role="status">{t.checkingDates}</p> : null}
      <div className="booth-field">
        <span className="booth-field-label">{t.stampLabel}</span>
        <div className="booth-chip-row" role="radiogroup" aria-label={t.stampLabel}>
          {STAMP_IDS.map(stamp => <button type="button" key={stamp} role="radio" aria-checked={settings.stamp === stamp} className="booth-chip" onClick={() => update({ stamp })}>{t.stamps[stamp]}</button>)}
        </div>
      </div>
      <label className="booth-toggle"><input type="checkbox" checked={settings.dateStamp} onChange={event => update({ dateStamp: event.target.checked })} /><span>{t.dateStamp}</span></label>
    </div>
  )
}

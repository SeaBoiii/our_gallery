import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react'
import { ImagePlus, LoaderCircle, Maximize2, X } from 'lucide-react'
import { DEFAULT_PHOTO_CROP, boothPositionDelta, drawPhotobooth, getBoothLayout } from '../render'
import type { PhotoCrop } from '../types'
import type { StudioCopy } from '../copy'
import type { BoothDraft } from './useBoothDraft'

type Gesture = {
  index: number
  pointers: Map<number, { x: number; y: number }>
  startCrop: PhotoCrop
  startX: number
  startY: number
  startDistance: number
  moved: boolean
}

const distance = (points: { x: number; y: number }[]) => Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
const midpoint = (points: { x: number; y: number }[]) => ({ x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 })

type Props = {
  draft: BoothDraft
  t: StudioCopy
  disabled: boolean
  onEmptySlot: (index: number) => void
  onRendered?: (ok: boolean) => void
}

/** The live print, always in view: drag to move a photo, pinch to zoom, double-tap to reset. */
export function StudioStage({ draft, t, disabled, onEmptySlot, onRendered }: Props) {
  const { slots, slotsRef, settings, selected, setSelected, updateCrop, loading } = draft
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const gesture = useRef<Gesture | null>(null)
  const lastTap = useRef<{ index: number; time: number } | null>(null)
  const [scale, setScale] = useState(0.5)
  const [rendering, setRendering] = useState(false)
  const [expanded, setExpanded] = useState<string | null>(null)
  const layout = getBoothLayout(settings.layout)

  // Draw at the size the preview is displayed (sharp on high-density screens, cheap on phones).
  useLayoutEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const measure = () => {
      const width = wrap.getBoundingClientRect().width || 300
      setScale(Math.min(1, Math.max(0.35, (width * Math.min(window.devicePixelRatio || 1, 2.5)) / layout.width)))
    }
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(wrap)
    return () => observer.disconnect()
  }, [layout.width])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const controller = new AbortController()
    // oxlint-disable-next-line react/set-state-in-effect -- The effect owns the asynchronous preview render.
    setRendering(true)
    const frame = window.requestAnimationFrame(() => {
      void drawPhotobooth(canvas, slots, settings, { signal: controller.signal, scale })
        .then(() => { if (!controller.signal.aborted) { setRendering(false); onRendered?.(true) } })
        .catch(() => { if (!controller.signal.aborted) { setRendering(false); onRendered?.(false) } })
    })
    return () => { controller.abort(); window.cancelAnimationFrame(frame) }
  }, [slots, settings, scale, onRendered])

  const toPrint = () => layout.width / (wrapRef.current?.getBoundingClientRect().width || layout.width)

  const onPointerDown = (event: PointerEvent<HTMLDivElement>, index: number) => {
    if (disabled || (event.pointerType === 'mouse' && event.button !== 0)) return
    const slot = slotsRef.current[index]
    if (!slot) return
    setSelected(index)
    event.currentTarget.setPointerCapture?.(event.pointerId)
    const current = gesture.current?.index === index ? gesture.current : null
    const pointers = current?.pointers ?? new Map<number, { x: number; y: number }>()
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = [...pointers.values()]
    const anchor = points.length === 2 ? midpoint(points) : { x: event.clientX, y: event.clientY }
    gesture.current = { index, pointers, startCrop: slot.crop, startX: anchor.x, startY: anchor.y, startDistance: points.length === 2 ? distance(points) : 0, moved: current?.moved ?? false }
  }

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = gesture.current
    if (!active || !active.pointers.has(event.pointerId)) return
    active.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const slot = slotsRef.current[active.index]
    if (!slot) return
    const rect = layout.photoRects[active.index]
    const points = [...active.pointers.values()]
    const factor = toPrint()
    if (points.length >= 2 && active.startDistance > 0) {
      const zoom = Math.min(3, Math.max(1, active.startCrop.zoom * distance(points.slice(0, 2)) / active.startDistance))
      const mid = midpoint(points.slice(0, 2))
      const pan = boothPositionDelta(slot.photo, { ...active.startCrop, zoom }, rect, (mid.x - active.startX) * factor, (mid.y - active.startY) * factor)
      active.moved = true
      updateCrop({ zoom, ...pan }, active.index)
      return
    }
    const dx = event.clientX - active.startX
    const dy = event.clientY - active.startY
    if (Math.hypot(dx, dy) > 6) active.moved = true
    updateCrop(boothPositionDelta(slot.photo, active.startCrop, rect, dx * factor, dy * factor), active.index)
  }

  const onPointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const active = gesture.current
    if (!active || !active.pointers.has(event.pointerId)) return
    active.pointers.delete(event.pointerId)
    if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    if (active.pointers.size) {
      // One finger left after a pinch: continue as a drag from here.
      const [rest] = [...active.pointers.values()]
      const slot = slotsRef.current[active.index]
      if (slot) gesture.current = { ...active, startCrop: slot.crop, startX: rest.x, startY: rest.y, startDistance: 0 }
      return
    }
    gesture.current = null
    if (active.moved) return
    const now = event.timeStamp
    if (lastTap.current && lastTap.current.index === active.index && now - lastTap.current.time < 320) {
      updateCrop({ ...DEFAULT_PHOTO_CROP }, active.index)
      lastTap.current = null
    } else lastTap.current = { index: active.index, time: now }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>, index: number) => {
    const steps: Record<string, [number, number]> = { ArrowLeft: [-35, 0], ArrowRight: [35, 0], ArrowUp: [0, -35], ArrowDown: [0, 35] }
    const delta = steps[event.key]
    const slot = slotsRef.current[index]
    if (!delta || !slot || disabled) return
    event.preventDefault()
    updateCrop(boothPositionDelta(slot.photo, slot.crop, layout.photoRects[index], delta[0], delta[1]), index)
  }

  const label = `${t.preview} — ${t.layouts[settings.layout]}, ${t.frames[settings.frame]}${settings.caption ? ` — ${settings.caption}` : ''}`
  const wrapStyle = { '--print-aspect': `${layout.width / layout.height}` } as CSSProperties

  return (
    <section className={`booth-stage booth-stage--${settings.layout}`} aria-label={t.preview}>
      <div ref={wrapRef} className="booth-print" style={wrapStyle}>
        <canvas ref={canvasRef} className="booth-canvas" role="img" aria-label={label} />
        {layout.photoRects.map((rect, index) => {
          const position: CSSProperties = { left: `${rect.x / layout.width * 100}%`, top: `${rect.y / layout.height * 100}%`, width: `${rect.width / layout.width * 100}%`, height: `${rect.height / layout.height * 100}%` }
          return slots[index]
            ? <div key={index} style={position} className={`booth-slot${selected === index ? ' is-selected' : ''}`} role="group" aria-label={`${t.shot} ${index + 1}`} aria-describedby="booth-crop-hint" tabIndex={disabled ? -1 : 0}
                onFocus={() => setSelected(index)} onPointerDown={event => onPointerDown(event, index)} onPointerMove={onPointerMove} onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd}
                onKeyDown={event => onKeyDown(event, index)} />
            : <button key={index} type="button" style={position} className="booth-slot booth-slot--empty" disabled={disabled} aria-label={`${t.addPhoto} — ${t.shot} ${index + 1}`} onClick={() => onEmptySlot(index)}>
                <ImagePlus aria-hidden="true" /><span>{index + 1}</span>
              </button>
        })}
        {loading ? <div className="booth-print-busy" role="status"><LoaderCircle className="spin" aria-hidden="true" />{t.loading}</div> : null}
      </div>
      <div className="booth-stage-meta">
        <p id="booth-crop-hint">{rendering ? <><LoaderCircle size={13} className="spin" aria-hidden="true" />{t.rendering}</> : t.previewHint}<span className="visually-hidden"> {t.keyboardCrop}</span></p>
        <button type="button" className="booth-expand" onClick={() => setExpanded(canvasRef.current?.toDataURL('image/jpeg', 0.9) ?? null)} aria-label={t.expand}><Maximize2 size={16} aria-hidden="true" /></button>
      </div>
      {expanded ? <div className="booth-expanded" role="dialog" aria-modal="true" aria-label={t.preview} onClick={() => setExpanded(null)}>
        <img src={expanded} alt={label} />
        <button type="button" onClick={() => setExpanded(null)} aria-label={t.closeExpanded}><X aria-hidden="true" /></button>
      </div> : null}
    </section>
  )
}

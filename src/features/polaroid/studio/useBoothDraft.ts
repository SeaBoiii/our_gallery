import { useCallback, useEffect, useRef, useState } from 'react'
import { frameSupportsLayout } from '../../../../shared/printTemplates'
import { MAX_IMAGE_SIZE } from '../../../config'
import { validateFile } from '../../../utils/files'
import { DEFAULT_BOOTH_SETTINGS, DEFAULT_PHOTO_CROP, getBoothLayout, loadPolaroidPhoto, normalizePhotoCrop } from '../render'
import type { BoothLayout, BoothPhoto, BoothSettings, PhotoCrop } from '../types'

export type DraftError = 'loadError' | 'sizeError' | 'formatError' | 'batchError'
export type Slot = (BoothPhoto & { file: File }) | null
const EMPTY: Slot[] = [null, null, null, null]

/** One photo is a Polaroid (wide when landscape); two to four make a strip. */
export function layoutForPhotos(count: number, firstAspect: number): BoothLayout {
  if (count <= 1) return firstAspect > 1.15 ? 'wide' : 'single'
  return 'strip'
}

/**
 * The booth's working copy: up to four decoded photos with their crops, the print settings
 * and the selected slot. Each decoded photo is owned here and released when replaced.
 */
export function useBoothDraft(initial: Partial<BoothSettings> = {}) {
  const [slots, setSlots] = useState<Slot[]>(EMPTY)
  const [settings, setSettings] = useState<BoothSettings>({ ...DEFAULT_BOOTH_SETTINGS, ...initial })
  const [selected, setSelected] = useState(0)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<DraftError | null>(null)
  const slotsRef = useRef<Slot[]>(EMPTY)
  const sequence = useRef(0)
  const active = useRef(true)

  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
      sequence.current += 1
      slotsRef.current.forEach(slot => slot?.photo.dispose())
      slotsRef.current = EMPTY
    }
  }, [])

  const commit = useCallback((next: Slot[]) => { slotsRef.current = next; setSlots(next) }, [])
  const required = getBoothLayout(settings.layout).photoRects.length

  const update = useCallback((patch: Partial<BoothSettings>) => {
    setSettings(current => {
      const next = { ...current, ...patch }
      // Changing layout keeps the chosen frame only if that frame suits the new layout.
      if (patch.layout && !frameSupportsLayout(next.frame, next.layout)) next.frame = 'ivory'
      return next
    })
    if (patch.layout) setSelected(index => Math.min(index, getBoothLayout(patch.layout!).photoRects.length - 1))
    setError(null)
  }, [])

  /**
   * Opens files into slots. `target` replaces one slot; otherwise photos fill the empty slots
   * in order. With `chooseLayout`, the layout follows the number and shape of the photos.
   */
  const addFiles = useCallback(async (files: File[], options: { target?: number | null; chooseLayout?: boolean } = {}) => {
    if (!files.length) return false
    const run = ++sequence.current
    setError(null)
    if (files.length > 4 || (options.target != null && files.length > 1)) { setError('batchError'); return false }
    for (const file of files) {
      const validation = validateFile(file)
      if (file.size > MAX_IMAGE_SIZE) { setError('sizeError'); return false }
      if (!validation.valid || validation.mediaType !== 'photo') { setError('formatError'); return false }
    }
    setLoading(true)
    const decoded: (BoothPhoto & { file: File })[] = []
    try {
      for (const file of files) {
        const photo = await loadPolaroidPhoto(file)
        decoded.push({ photo, crop: { ...DEFAULT_PHOTO_CROP }, file })
        if (!active.current || run !== sequence.current) { decoded.forEach(entry => entry.photo.dispose()); return false }
      }
      let layout = settings.layout
      if (options.chooseLayout) {
        layout = layoutForPhotos(decoded.length, decoded[0].photo.width / decoded[0].photo.height)
        setSettings(current => ({ ...current, layout, frame: frameSupportsLayout(current.frame, layout) ? current.frame : 'ivory' }))
      }
      const capacity = getBoothLayout(layout).photoRects.length
      const next = [...slotsRef.current]
      let destinations: number[]
      if (options.target != null) destinations = [options.target]
      else if (options.chooseLayout) destinations = decoded.map((_, index) => index)
      else {
        const empty = next.slice(0, capacity).flatMap((slot, index) => slot ? [] : [index])
        destinations = empty.length >= decoded.length ? empty.slice(0, decoded.length) : decoded.map((_, index) => index)
      }
      if (options.chooseLayout) next.forEach((slot, index) => { if (slot && !destinations.includes(index)) { slot.photo.dispose(); next[index] = null } })
      destinations.forEach((index, offset) => { next[index]?.photo.dispose(); next[index] = decoded[offset] })
      commit(next)
      setSelected(destinations[0] ?? 0)
      return true
    } catch {
      decoded.forEach(entry => entry.photo.dispose())
      if (active.current && run === sequence.current) setError('loadError')
      return false
    } finally {
      if (active.current && run === sequence.current) setLoading(false)
    }
  }, [commit, settings.layout])

  const updateCrop = useCallback((patch: Partial<PhotoCrop>, index: number) => {
    const slot = slotsRef.current[index]
    if (!slot) return
    const next = [...slotsRef.current]
    next[index] = { ...slot, crop: normalizePhotoCrop({ ...slot.crop, ...patch }) }
    commit(next)
  }, [commit])

  const move = useCallback((from: number, direction: -1 | 1) => {
    const to = from + direction
    if (to < 0 || to >= required) return
    const next = [...slotsRef.current]
    ;[next[from], next[to]] = [next[to], next[from]]
    commit(next)
    setSelected(to)
  }, [commit, required])

  const clear = useCallback(() => {
    sequence.current += 1
    slotsRef.current.forEach(slot => slot?.photo.dispose())
    commit(EMPTY)
    setSelected(0)
    setError(null)
    setLoading(false)
  }, [commit])

  /** Restores a saved draft exactly: each photo returns to its own slot with its own crop. */
  const restore = useCallback(async (entries: ({ file: File; crop: PhotoCrop } | null)[], saved: Partial<BoothSettings>) => {
    const run = ++sequence.current
    setLoading(true)
    setError(null)
    const next: Slot[] = [null, null, null, null]
    try {
      for (const [index, entry] of entries.slice(0, 4).entries()) {
        if (!entry) continue
        const photo = await loadPolaroidPhoto(entry.file)
        next[index] = { photo, crop: normalizePhotoCrop(entry.crop), file: entry.file }
        if (!active.current || run !== sequence.current) { next.forEach(slot => slot?.photo.dispose()); return false }
      }
      slotsRef.current.forEach(slot => slot?.photo.dispose())
      commit(next)
      setSettings(current => ({ ...current, ...saved }))
      setSelected(0)
      return true
    } catch {
      next.forEach(slot => slot?.photo.dispose())
      if (active.current && run === sequence.current) setError('loadError')
      return false
    } finally {
      if (active.current && run === sequence.current) setLoading(false)
    }
  }, [commit])

  const filled = slots.slice(0, required).filter(Boolean).length
  return { slots, slotsRef, settings, selected, setSelected, loading, error, setError, required, filled, complete: filled === required, update, addFiles, updateCrop, move, clear, restore }
}

export type BoothDraft = ReturnType<typeof useBoothDraft>

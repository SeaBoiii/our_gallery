import type { EventSlug } from '../../../shared/contracts'

/** User-perceived characters: keeps flags, skin tones and ZWJ emoji in one piece. */
export function graphemes(text: string): string[] {
  if (typeof Intl !== 'undefined' && 'Segmenter' in Intl) {
    return Array.from(new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text), (part) => part.segment)
  }
  return Array.from(text)
}

/** Fits an entire caption into one or two balanced lines, including unbroken words. */
export function fitCaptionLines(text: string, maxWidth: number, measure: (value: string) => number): string[] {
  if (!text) return []
  if (measure(text) <= maxWidth) return [text]
  const letters = graphemes(text)
  const candidates: { lines: string[]; score: number }[] = []
  for (let index = 1; index < letters.length; index += 1) {
    const first = letters.slice(0, index).join('').trim()
    const second = letters.slice(index).join('').trim()
    const firstWidth = measure(first)
    const secondWidth = measure(second)
    if (!first || !second || firstWidth > maxWidth || secondWidth > maxWidth) continue
    const wordBoundary = letters[index - 1] === ' ' || letters[index] === ' '
    candidates.push({ lines: [first, second], score: Math.abs(firstWidth - secondWidth) + (wordBoundary ? 0 : maxWidth) })
  }
  candidates.sort((first, second) => first.score - second.score)
  return candidates[0]?.lines ?? []
}

export type PrintLocale = 'en' | 'ms'

const months: Record<PrintLocale, string> = { en: 'AUGUST', ms: 'OGOS' }
const shortMonths: Record<PrintLocale, string> = { en: 'AUG', ms: 'OGOS' }
const place: Record<PrintLocale, string> = { en: 'SINGAPORE', ms: 'SINGAPURA' }
const day = (celebration: EventSlug) => (celebration === 'solemnisation' ? 21 : 22)

/** `21 AUGUST 2027` / `21 OGOS 2027`. */
export const printDateLabel = (celebration: EventSlug, locale: PrintLocale = 'en') => `${day(celebration)} ${months[locale]} 2027`
/** `21 AUG 2027` for compact fields such as a boarding-pass stub. */
export const printShortDate = (celebration: EventSlug, locale: PrintLocale = 'en') => `${day(celebration)} ${shortMonths[locale]} 2027`
/** The single data line under the names: `21 AUGUST 2027 · SINGAPORE`. */
export const printDataLine = (celebration: EventSlug, locale: PrintLocale = 'en') => `${printDateLabel(celebration, locale)}  ·  ${place[locale]}`
/** Flight codes from the invitation: AN2108 for the 21st, AN2208 for the 22nd. */
export const flightCode = (celebration: EventSlug) => (celebration === 'solemnisation' ? 'AN2108' : 'AN2208')
/** The orange camera date stamp: `'27 8 21`. */
export const cameraDateStamp = (celebration: EventSlug) => `'27 8 ${day(celebration)}`

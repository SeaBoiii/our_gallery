/**
 * The prints this browser has sent, so the gallery can say "Developing…" and then
 * "On the wall". Only media IDs are stored; the Worker answers for this session only.
 */
export type SentPrint = { mediaId: string; sentAt: number; layout: string; status: 'pending' | 'approved' | 'not_shown' }

const KEY = 'an-my-prints'
const NAME_KEY = 'an-guest-name'
export const MY_PRINTS_EVENT = 'an-my-prints-changed'

export function readMyPrints(): SentPrint[] {
  try {
    const value = JSON.parse(window.localStorage.getItem(KEY) || '[]') as unknown
    return Array.isArray(value) ? value.filter((item): item is SentPrint => Boolean(item && typeof item.mediaId === 'string')).slice(0, 30) : []
  } catch { return [] }
}

function write(prints: SentPrint[]) {
  try { window.localStorage.setItem(KEY, JSON.stringify(prints.slice(0, 30))) } catch { /* storage blocked: keep going */ }
  window.dispatchEvent(new Event(MY_PRINTS_EVENT))
}

export function rememberPrint(print: SentPrint) {
  write([print, ...readMyPrints().filter(item => item.mediaId !== print.mediaId)])
}

export function updatePrintStatus(mediaId: string, status: SentPrint['status']) {
  const prints = readMyPrints()
  if (!prints.some(item => item.mediaId === mediaId && item.status !== status)) return
  write(prints.map(item => item.mediaId === mediaId ? { ...item, status } : item))
}

export function readGuestName() {
  try { return window.localStorage.getItem(NAME_KEY) || '' } catch { return '' }
}

export function rememberGuestName(name: string) {
  try { window.localStorage.setItem(NAME_KEY, name.trim().slice(0, 80)) } catch { /* storage blocked */ }
}

export type SaveOutcome = 'shared' | 'downloaded' | 'preview' | 'cancelled'

const isAppleTouch = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isTouchPhone = () => isAppleTouch() || /Android/i.test(navigator.userAgent)
/** WhatsApp, Instagram, Facebook, LINE and Telegram open links in web views that ignore downloads. */
export const isInAppBrowser = () => /WhatsApp|Instagram|FBAN|FBAV|Line\/|Telegram/i.test(navigator.userAgent)

export function downloadFile(file: File) {
  const url = URL.createObjectURL(file)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = file.name
  document.body.append(anchor)
  try { anchor.click() } finally { anchor.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 60_000) }
}

/**
 * Saves a finished print the way each phone expects. On iPhone and Android the share sheet
 * offers "Save Image" to the camera roll (a download would land in Files). It must run
 * straight from the tap, so pass a file that is already rendered. Returns 'preview' when the
 * browser can do neither, so the caller can show the print for a long-press save instead.
 */
export async function savePrintFile(file: File, title: string): Promise<SaveOutcome> {
  const touch = isTouchPhone()
  if (touch && typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title })
      return 'shared'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
      return 'preview'
    }
  }
  if (isAppleTouch() || isInAppBrowser()) return 'preview'
  downloadFile(file)
  return 'downloaded'
}

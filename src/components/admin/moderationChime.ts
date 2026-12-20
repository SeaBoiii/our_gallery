const CHIME_PREFERENCE_KEY = 'an-admin-new-memory-chime'

type AudioContextConstructor = new () => AudioContext

function audioContextConstructor(): AudioContextConstructor | undefined {
  if (typeof window === 'undefined') return undefined
  return window.AudioContext ?? (window as Window & { webkitAudioContext?: AudioContextConstructor }).webkitAudioContext
}

export const chimeSupported = () => Boolean(audioContextConstructor())

/** The chime is off unless this browser was told otherwise. */
export function readChimePreference() {
  try { return window.localStorage.getItem(CHIME_PREFERENCE_KEY) === 'on' } catch { return false }
}

export function writeChimePreference(enabled: boolean) {
  try { window.localStorage.setItem(CHIME_PREFERENCE_KEY, enabled ? 'on' : 'off') } catch { /* Private browsing: the choice lasts for this visit. */ }
}

export type Chime = { unlock: () => void; play: () => void; close: () => void }

/** A soft two-note chime made with Web Audio, so no sound file has to load. */
export function createChime(): Chime {
  let context: AudioContext | null = null
  const ensure = () => {
    if (context) return context
    const Constructor = audioContextConstructor()
    if (!Constructor) return null
    try { context = new Constructor() } catch { return null }
    return context
  }
  // Browsers start audio only after a tap or key press, so the first gesture resumes it.
  const resume = (audio: AudioContext) => {
    if (audio.state === 'suspended') void Promise.resolve(audio.resume()).catch(() => undefined)
  }
  return {
    unlock() {
      const audio = ensure()
      if (audio) resume(audio)
    },
    play() {
      const audio = ensure()
      if (!audio) return
      resume(audio)
      try {
        const start = audio.currentTime + 0.02
        const volume = audio.createGain()
        volume.gain.value = 0.16
        volume.connect(audio.destination)
        for (const [frequency, offset] of [[880, 0], [1318.51, 0.15]] as const) {
          const tone = audio.createOscillator()
          const envelope = audio.createGain()
          tone.type = 'sine'
          tone.frequency.value = frequency
          envelope.gain.setValueAtTime(0.0001, start + offset)
          envelope.gain.exponentialRampToValueAtTime(1, start + offset + 0.02)
          envelope.gain.exponentialRampToValueAtTime(0.0001, start + offset + 0.9)
          tone.connect(envelope)
          envelope.connect(volume)
          tone.start(start + offset)
          tone.stop(start + offset + 0.95)
        }
      } catch { /* A missed chime must never interrupt moderation. */ }
    },
    close() {
      const audio = context
      context = null
      if (audio) void Promise.resolve(audio.close()).catch(() => undefined)
    },
  }
}

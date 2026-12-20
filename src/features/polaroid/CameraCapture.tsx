import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { Camera, Flashlight, FlashlightOff, ImagePlus, RotateCcw, SwitchCamera, Timer, Volume2, VolumeX, X } from 'lucide-react'
import { useLocale } from '../../context/useLocale'
import { useModalFocus } from '../../hooks/useModalFocus'
import { DEFAULT_PHOTO_CROP, getPhotoGeometry, MAX_PHOTO_DIMENSION } from './render'
import '../../styles/camera.css'

type Props = {
  shotCount?: 1 | 4
  aspectRatio?: number
  onComplete?: (files: File[]) => void
  onCapture?: (file: File) => void
  onClose: () => void
  /**
   * Offered beside retry when the camera can't open. It runs inside the tap,
   * so the parent can close the camera and open its file picker straight away.
   * Without it, the button closes the camera.
   */
  onChoosePhoto?: () => void
}

type CameraError = 'permission' | 'unavailable' | 'busy' | 'capture'
type CameraStatus = 'loading' | 'ready' | 'capturing' | 'error'
type Facing = 'user' | 'environment'
type TimerSeconds = 0 | 3 | 5 | 10
type Review = { shot: number; url: string | null }
type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean }
type TorchConstraintSet = MediaTrackConstraintSet & { torch?: boolean }
type AudioWindow = Window & { webkitAudioContext?: typeof AudioContext }

const TIMER_OPTIONS: readonly TimerSeconds[] = [0, 3, 5, 10]
const DEFAULT_TIMER: TimerSeconds = 3
/** How long a session shows the photo just taken before the next countdown. */
const REVIEW_MS = 1200
const FLASH_MS = 150
const SOUND_KEY = 'an-gallery-camera-sound'
const IN_APP_BROWSER = /WhatsApp|Instagram|FBAN|FBAV|Line|Telegram/i

const messages = {
  en: {
    title: 'A little moment, just for you',
    description: (seconds: number) => seconds === 0
      ? 'Find your light. Your photo is taken the moment you tap.'
      : `Find your light. Your photo will be taken after a ${seconds}-second countdown.`,
    sessionDescription: (seconds: number) => seconds === 0
      ? 'Four poses, one little keepsake. Each photo is taken straight away, with a short pause to see it.'
      : `Four poses, one little keepsake. Each photo has its own ${seconds}-second countdown.`,
    close: 'Close camera',
    loading: 'Opening your camera…',
    shutter: 'Take photo',
    startSession: 'Start 4-photo session',
    capturing: 'Making your photo…',
    cancel: 'Cancel',
    cancelCountdown: 'Cancel countdown',
    cancelSession: 'Cancel session',
    retry: 'Try camera again',
    choosePhoto: 'Choose a photo instead',
    countdown: (seconds: number) => `Photo in ${seconds}`,
    preview: 'Live camera preview',
    progress: (shot: number, total: number) => `Photo ${shot} of ${total}`,
    sessionProgress: 'Photo session progress',
    switchCamera: 'Switch camera',
    torch: 'Torch',
    sound: 'Shutter sound',
    timer: 'Timer',
    timerOption: (seconds: number) => seconds === 0 ? 'No timer' : `${seconds}-second timer`,
    timerShort: (seconds: number) => seconds === 0 ? 'Off' : `${seconds}s`,
    poses: ['Heart hands', 'Peace signs', 'Cheek to cheek', 'Group hug'],
    pose: (pose: string) => `Pose: ${pose}`,
    saved: (shot: number) => `Photo ${shot} saved`,
    nextPose: (pose: string) => `Next: ${pose}`,
    review: (shot: number) => `Photo ${shot}, just taken`,
    noOtherCamera: 'We couldn’t find another camera on this device.',
    inAppHint: 'This page seems to be open inside another app. To use the camera, open it in Safari or Chrome.',
    errors: {
      permission: 'Camera access is turned off. Allow camera access in your browser settings, then try again.',
      unavailable: 'The camera is not available in this browser. Open this page in a browser with camera access, or choose a photo instead.',
      busy: 'We couldn’t open your camera. Close any other app using it, then try again.',
      capture: 'We couldn’t take that photo. Please try opening the camera again.',
    },
  },
  ms: {
    title: 'Momen kecil, khas untuk anda',
    description: (seconds: number) => seconds === 0
      ? 'Cari cahaya yang sesuai. Foto diambil sebaik sahaja anda tekan.'
      : `Cari cahaya yang sesuai. Foto akan diambil selepas kira detik ${seconds} saat.`,
    sessionDescription: (seconds: number) => seconds === 0
      ? 'Empat gaya, satu kenangan. Setiap foto diambil serta-merta, dengan jeda singkat untuk melihatnya.'
      : `Empat gaya, satu kenangan. Setiap foto diambil selepas kira detik ${seconds} saat.`,
    close: 'Tutup kamera',
    loading: 'Membuka kamera anda…',
    shutter: 'Ambil foto',
    startSession: 'Mulakan sesi 4 foto',
    capturing: 'Menyediakan foto anda…',
    cancel: 'Batal',
    cancelCountdown: 'Batalkan kira detik',
    cancelSession: 'Batalkan sesi',
    retry: 'Cuba kamera lagi',
    choosePhoto: 'Pilih foto sedia ada',
    countdown: (seconds: number) => `Foto dalam ${seconds} saat`,
    preview: 'Pratonton kamera langsung',
    progress: (shot: number, total: number) => `Foto ${shot} daripada ${total}`,
    sessionProgress: 'Kemajuan sesi foto',
    switchCamera: 'Tukar kamera',
    torch: 'Lampu suluh',
    sound: 'Bunyi kamera',
    timer: 'Pemasa',
    timerOption: (seconds: number) => seconds === 0 ? 'Tanpa pemasa' : `Pemasa ${seconds} saat`,
    timerShort: (seconds: number) => seconds === 0 ? 'Tiada' : `${seconds}s`,
    poses: ['Tangan bentuk hati', 'Tanda peace', 'Pipi ke pipi', 'Peluk beramai-ramai'],
    pose: (pose: string) => `Gaya: ${pose}`,
    saved: (shot: number) => `Foto ${shot} disimpan`,
    nextPose: (pose: string) => `Seterusnya: ${pose}`,
    review: (shot: number) => `Foto ${shot}, baru diambil`,
    noOtherCamera: 'Kamera lain tidak ditemui pada peranti ini.',
    inAppHint: 'Halaman ini nampaknya dibuka dalam aplikasi lain. Untuk menggunakan kamera, buka halaman ini dalam Safari atau Chrome.',
    errors: {
      permission: 'Akses kamera dimatikan. Benarkan akses kamera dalam tetapan pelayar, kemudian cuba lagi.',
      unavailable: 'Kamera tidak tersedia dalam pelayar ini. Buka halaman ini dalam pelayar yang menyokong akses kamera, atau pilih foto sedia ada.',
      busy: 'Kamera tidak dapat dibuka. Tutup aplikasi lain yang menggunakan kamera, kemudian cuba lagi.',
      capture: 'Foto tidak dapat diambil. Cuba buka kamera sekali lagi.',
    },
  },
}

function cameraError(error: unknown): CameraError {
  const name = typeof error === 'object' && error !== null && 'name' in error ? error.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') return 'permission'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'NotSupportedError') return 'unavailable'
  return 'busy'
}

function prefersReducedMotion() {
  try {
    return window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
  } catch {
    return false
  }
}

/** Private browsing and some in-app browsers block storage; the choice then lasts for the visit. */
function readSoundPreference() {
  try {
    return window.localStorage.getItem(SOUND_KEY) !== 'off'
  } catch {
    return true
  }
}

function saveSoundPreference(on: boolean) {
  try { window.localStorage.setItem(SOUND_KEY, on ? 'on' : 'off') } catch { /* keep the in-memory choice */ }
}

function isInAppBrowser() {
  const agent: unknown = typeof navigator === 'undefined' ? '' : navigator.userAgent
  return typeof agent === 'string' && IN_APP_BROWSER.test(agent)
}

function supportsTorch(track: MediaStreamTrack | undefined) {
  try {
    return Boolean((track?.getCapabilities?.() as TorchCapabilities | undefined)?.torch)
  } catch {
    return false
  }
}

function createAudioContext(): AudioContext | null {
  const AudioContextClass = window.AudioContext ?? (window as AudioWindow).webkitAudioContext
  if (!AudioContextClass) return null
  try {
    return new AudioContextClass()
  } catch {
    return null
  }
}

/** A soft two-part mechanical click, synthesised so there's no sound file to fetch over venue Wi-Fi. */
function playShutter(context: AudioContext) {
  const click = (at: number, level: number, frequency: number) => {
    const duration = 0.05
    const length = Math.max(1, Math.ceil(context.sampleRate * duration))
    const buffer = context.createBuffer(1, length, context.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let index = 0; index < length; index += 1) samples[index] = (Math.random() * 2 - 1) * (1 - index / length) ** 4
    const source = context.createBufferSource()
    source.buffer = buffer
    const filter = context.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = frequency
    filter.Q.value = 0.9
    const gain = context.createGain()
    gain.gain.setValueAtTime(level, at)
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration)
    source.connect(filter)
    filter.connect(gain)
    gain.connect(context.destination)
    source.start(at)
    source.stop(at + duration)
  }
  const now = context.currentTime
  click(now, 0.5, 3200)
  click(now + 0.075, 0.32, 1800)
}

async function listCameras(): Promise<MediaDeviceInfo[] | null> {
  if (typeof navigator.mediaDevices?.enumerateDevices !== 'function') return null
  try {
    return (await navigator.mediaDevices.enumerateDevices()).filter((device) => device.kind === 'videoinput')
  } catch {
    return null
  }
}

export function CameraCapture({ shotCount = 1, aspectRatio = 4 / 3, onComplete, onCapture, onClose, onChoosePhoto }: Props) {
  const { locale } = useLocale()
  const t = messages[locale]
  const titleId = useId()
  const descriptionId = useId()
  const timerLabelId = useId()
  const timerName = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | null>(null)
  const holdRef = useRef<number | null>(null)
  const flashRef = useRef<number | null>(null)
  const reviewUrlRef = useRef<string | null>(null)
  const audioRef = useRef<AudioContext | null>(null)
  const facingRef = useRef<Facing>('user')
  const generationRef = useRef(0)
  const activeRef = useRef(false)
  const closingRef = useRef(false)
  const capturingRef = useRef(false)
  const photosRef = useRef<File[]>([])
  const [mirrored, setMirrored] = useState(true)
  const [status, setStatus] = useState<CameraStatus>('loading')
  const [error, setError] = useState<CameraError | null>(null)
  const [countdown, setCountdown] = useState<number | null>(null)
  const [currentShot, setCurrentShot] = useState(1)
  const [completedShots, setCompletedShots] = useState(0)
  const [timerSeconds, setTimerSeconds] = useState<TimerSeconds>(DEFAULT_TIMER)
  const [soundOn, setSoundOn] = useState(readSoundPreference)
  const soundOnRef = useRef(soundOn)
  const [canFlip, setCanFlip] = useState(true)
  const [noOtherCamera, setNoOtherCamera] = useState(false)
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [flashing, setFlashing] = useState(false)
  const [review, setReview] = useState<Review | null>(null)
  const [inAppBrowser] = useState(isInAppBrowser)
  const captureAspectRatio = Number.isFinite(aspectRatio) && aspectRatio > 0 ? aspectRatio : 4 / 3

  useModalFocus(dialogRef, true)

  const clearCountdown = useCallback(() => {
    if (timerRef.current !== null) window.clearInterval(timerRef.current)
    if (holdRef.current !== null) window.clearTimeout(holdRef.current)
    timerRef.current = null
    holdRef.current = null
    capturingRef.current = false
  }, [])

  const clearReview = useCallback(() => {
    if (reviewUrlRef.current) {
      try { URL.revokeObjectURL(reviewUrlRef.current) } catch { /* nothing left to release */ }
    }
    reviewUrlRef.current = null
    setReview(null)
  }, [])

  const stopStream = useCallback(() => {
    const stream = streamRef.current
    streamRef.current = null
    stream?.getTracks().forEach((track) => track.stop())
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  const invalidate = useCallback(() => {
    generationRef.current += 1
    photosRef.current = []
    clearCountdown()
    clearReview()
    stopStream()
  }, [clearCountdown, clearReview, stopStream])

  const isCurrent = useCallback((generation: number) => (
    activeRef.current && !closingRef.current && generationRef.current === generation
  ), [])

  const fail = useCallback((kind: CameraError) => {
    invalidate()
    if (!activeRef.current || closingRef.current) return
    setCountdown(null)
    setCurrentShot(1)
    setCompletedShots(0)
    setTorchSupported(false)
    setTorchOn(false)
    setError(kind)
    setStatus('error')
  }, [invalidate])

  const startCamera = useCallback(async (flip = false) => {
    const previousDeviceId = flip ? streamRef.current?.getVideoTracks()[0]?.getSettings?.().deviceId : undefined
    // Many phones can't open a second camera while the first is live, so the old tracks stop first.
    invalidate()
    const generation = generationRef.current
    setCountdown(null)
    setCurrentShot(1)
    setCompletedShots(0)
    setError(null)
    setNoOtherCamera(false)
    setTorchSupported(false)
    setTorchOn(false)
    setStatus('loading')

    if (window.isSecureContext === false || !navigator.mediaDevices?.getUserMedia) {
      fail('unavailable')
      return
    }

    const size: MediaTrackConstraints = { width: { ideal: 1920 }, height: { ideal: Math.round(1920 / captureAspectRatio) }, aspectRatio: { ideal: captureAspectRatio } }
    const facingConstraints = (facing: Facing, exact: boolean): MediaTrackConstraints => ({ facingMode: exact ? { exact: facing } : { ideal: facing }, ...size })
    const request = (video: MediaTrackConstraints) => navigator.mediaDevices.getUserMedia({ audio: false, video })
    // A refused permission ends the attempt; any other failure moves on to the next way of switching.
    const requestIfPossible = async (video: MediaTrackConstraints) => {
      try {
        return await request(video)
      } catch (reason) {
        if (cameraError(reason) === 'permission') throw reason
        return null
      }
    }
    const releaseIfStale = (stream: MediaStream | null) => {
      if (isCurrent(generation)) return false
      stream?.getTracks().forEach((track) => track.stop())
      return true
    }

    const current = facingRef.current
    let facing: Facing = flip ? (current === 'user' ? 'environment' : 'user') : current
    let switchFailed = false

    try {
      let stream: MediaStream | null = null
      if (flip) {
        stream = await requestIfPossible(facingConstraints(facing, true))
        if (releaseIfStale(stream)) return
        if (!stream) {
          // `exact` is refused by laptops and by some phones that name their cameras differently.
          const other = previousDeviceId ? (await listCameras())?.find((device) => device.deviceId && device.deviceId !== previousDeviceId) : undefined
          if (!isCurrent(generation)) return
          if (other) {
            stream = await requestIfPossible({ ...size, deviceId: { exact: other.deviceId } })
            if (releaseIfStale(stream)) return
            // An unlabelled second webcam still faces the guest, so it stays mirrored unless it says otherwise.
            facing = current
          }
        }
        if (!stream) {
          facing = current
          switchFailed = true
        }
      }
      stream ??= await request(facingConstraints(facing, false))
      // A permission prompt can resolve after the dialog has already closed.
      if (releaseIfStale(stream)) return
      streamRef.current = stream
      const track = stream.getVideoTracks()[0]
      const reported = track?.getSettings?.().facingMode
      facingRef.current = reported === 'user' || reported === 'environment' ? reported : facing
      setMirrored(facingRef.current !== 'environment')
      setTorchSupported(supportsTorch(track))
      if (switchFailed) {
        setNoOtherCamera(true)
        setCanFlip(false)
      }
      const video = videoRef.current
      if (!video) {
        fail('unavailable')
        return
      }
      video.srcObject = stream
      await video.play()
      if (isCurrent(generation) && video.videoWidth > 0 && video.videoHeight > 0) setStatus('ready')
      const cameras = await listCameras()
      if (cameras && cameras.length < 2 && isCurrent(generation)) setCanFlip(false)
    } catch (reason) {
      if (isCurrent(generation)) fail(cameraError(reason))
    }
  }, [captureAspectRatio, fail, invalidate, isCurrent])

  const close = useCallback(() => {
    if (!activeRef.current || closingRef.current) return
    closingRef.current = true
    invalidate()
    onClose()
  }, [invalidate, onClose])

  useEffect(() => {
    const video = videoRef.current
    activeRef.current = true
    closingRef.current = false
    // oxlint-disable-next-line react/set-state-in-effect -- This effect owns the external camera session and its loading/error state.
    void startCamera()
    return () => {
      activeRef.current = false
      invalidate()
      if (video) video.srcObject = null
    }
  }, [invalidate, startCamera])

  useEffect(() => () => {
    if (flashRef.current !== null) window.clearTimeout(flashRef.current)
    flashRef.current = null
    const audio = audioRef.current
    audioRef.current = null
    void audio?.close().catch(() => undefined)
  }, [])

  useEffect(() => {
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [close])

  /** Phones only play sound a tap has unlocked, and the shutter itself fires from a timer. */
  const prepareAudio = () => {
    audioRef.current ??= createAudioContext()
    const context = audioRef.current
    if (!context) return
    try {
      if (context.state === 'suspended') void context.resume().catch(() => undefined)
      const silence = context.createBufferSource()
      silence.buffer = context.createBuffer(1, 1, context.sampleRate)
      silence.connect(context.destination)
      silence.start()
    } catch { /* sound is optional */ }
  }

  const toggleSound = () => {
    const next = !soundOnRef.current
    soundOnRef.current = next
    setSoundOn(next)
    saveSoundPreference(next)
    if (next) prepareAudio()
  }

  const toggleTorch = async () => {
    const stream = streamRef.current
    const track = stream?.getVideoTracks()[0]
    if (!track?.applyConstraints) return
    const next = !torchOn
    // iOS can misreport getSettings().torch, so the button keeps its own state.
    const torch: TorchConstraintSet = { torch: next }
    try {
      await track.applyConstraints({ advanced: [torch] })
      if (streamRef.current === stream) setTorchOn(next)
    } catch {
      if (streamRef.current === stream) {
        setTorchOn(false)
        setTorchSupported(false)
      }
    }
  }

  const giveCaptureFeedback = () => {
    try { navigator.vibrate?.(40) } catch { /* haptics are optional */ }
    const audio = audioRef.current
    if (soundOnRef.current && audio) {
      try {
        if (audio.state === 'suspended') void audio.resume().catch(() => undefined)
        playShutter(audio)
      } catch { /* sound is optional */ }
    }
    if (prefersReducedMotion()) return
    if (flashRef.current !== null) window.clearTimeout(flashRef.current)
    setFlashing(true)
    flashRef.current = window.setTimeout(() => {
      flashRef.current = null
      setFlashing(false)
    }, FLASH_MS)
  }

  const takePhoto = (generation: number, shotIndex: number, afterShot: (blob: Blob) => void) => {
    if (!isCurrent(generation)) return
    setCountdown(null)
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      fail('capture')
      return
    }
    try {
      // Match the viewfinder's centered cover crop to the final photo slot.
      // Camera aspect hints are optional: portrait and wide sensors still use
      // exactly the same framing as the preview and the finished print.
      const crop = getPhotoGeometry(video.videoWidth, video.videoHeight, DEFAULT_PHOTO_CROP, {
        x: 0, y: 0, width: captureAspectRatio, height: 1,
      }).sourceCrop
      const scale = Math.min(1, MAX_PHOTO_DIMENSION / Math.max(crop.width, crop.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(crop.width * scale))
      canvas.height = Math.max(1, Math.round(crop.height * scale))
      const context = canvas.getContext('2d')
      if (!context) {
        fail('capture')
        return
      }
      // Only the preview is mirrored, like a mirror; the keepsake keeps banners and lettering readable.
      context.drawImage(video, crop.x, crop.y, crop.width, crop.height, 0, 0, canvas.width, canvas.height)
      giveCaptureFeedback()
      // A session keeps its live stream between poses; the final frame releases it.
      if (shotIndex === shotCount - 1) stopStream()
      canvas.toBlob((blob) => {
        if (!isCurrent(generation)) return
        if (!blob) {
          fail('capture')
          return
        }
        const filename = shotCount === 1 ? 'wedding-photo.jpg' : `wedding-photo-${shotIndex + 1}.jpg`
        photosRef.current.push(new File([blob], filename, { type: 'image/jpeg' }))
        setCompletedShots(photosRef.current.length)
        if (photosRef.current.length < shotCount) {
          afterShot(blob)
          return
        }
        const photos = [...photosRef.current]
        closingRef.current = true
        invalidate()
        if (onComplete) onComplete(photos)
        else if (shotCount === 1) onCapture?.(photos[0])
      }, 'image/jpeg', 0.92)
    } catch {
      if (isCurrent(generation)) fail('capture')
    }
  }

  const startCountdown = () => {
    if (status !== 'ready' || capturingRef.current || !streamRef.current || closingRef.current) return
    if (soundOnRef.current) prepareAudio()
    capturingRef.current = true
    photosRef.current = []
    setCompletedShots(0)
    setNoOtherCamera(false)
    const generation = generationRef.current
    const seconds = timerSeconds
    setStatus('capturing')

    // Between poses, show the photo just taken so guests know it worked, then count down again.
    const showThenContinue = (shotIndex: number, blob: Blob) => {
      if (!isCurrent(generation)) return
      let url: string | null = null
      try { url = URL.createObjectURL(blob) } catch { /* the pause still happens, with its caption */ }
      reviewUrlRef.current = url
      setReview({ shot: shotIndex + 1, url })
      holdRef.current = window.setTimeout(() => {
        holdRef.current = null
        if (!isCurrent(generation)) return
        clearReview()
        nextShot(shotIndex + 1)
      }, REVIEW_MS)
    }
    const shoot = (shotIndex: number) => takePhoto(generation, shotIndex, (blob) => showThenContinue(shotIndex, blob))
    const nextShot = (shotIndex: number) => {
      if (!isCurrent(generation)) return
      setCurrentShot(shotIndex + 1)
      if (seconds === 0) {
        shoot(shotIndex)
        return
      }
      let remaining: number = seconds
      setCountdown(remaining)
      timerRef.current = window.setInterval(() => {
        if (!isCurrent(generation)) {
          clearCountdown()
          return
        }
        remaining -= 1
        if (remaining > 0) {
          setCountdown(remaining)
        } else {
          if (timerRef.current !== null) window.clearInterval(timerRef.current)
          timerRef.current = null
          shoot(shotIndex)
        }
      }, 1000)
    }
    nextShot(0)
  }

  const cancelCountdown = () => {
    clearCountdown()
    clearReview()
    generationRef.current += 1
    photosRef.current = []
    setCountdown(null)
    setStatus('ready')
  }

  const choosePhoto = () => {
    if (onChoosePhoto) onChoosePhoto()
    else close()
  }

  const isSession = shotCount > 1
  const poseFor = (shotIndex: number) => t.poses[shotIndex % t.poses.length]
  const pose = isSession ? poseFor(currentShot - 1) : null
  const nextPose = review && isSession && review.shot < shotCount ? poseFor(review.shot) : null
  const cameraLive = status === 'ready' || status === 'capturing'

  return (
    <div className="camera-overlay">
      <div ref={dialogRef} className="camera-dialog" role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} tabIndex={-1}>
        <button type="button" className="camera-close" aria-label={t.close} onClick={close} data-modal-autofocus><X aria-hidden="true" /></button>
        <h2 id={titleId} className="camera-heading" data-modal-focus-recovery tabIndex={-1}>{t.title}</h2>
        <p id={descriptionId} className="camera-description">{isSession ? t.sessionDescription(timerSeconds) : t.description(timerSeconds)}</p>
        {shotCount === 4 && <div className="camera-session-progress">
          <p className="camera-progress" role="status">
            <span>{t.progress(currentShot, shotCount)}</span>
            {pose && status !== 'error' && <span className="visually-hidden">. {t.pose(pose)}</span>}
          </p>
          <ol className="camera-shot-indicators" aria-label={t.sessionProgress}>
            {Array.from({ length: shotCount }, (_, index) => <li
              key={index}
              className={`camera-shot-indicator${index < completedShots ? ' is-complete' : index === currentShot - 1 ? ' is-active' : ''}`}
              aria-label={t.progress(index + 1, shotCount)}
              aria-current={index === currentShot - 1 ? 'step' : undefined}
            >{index + 1}</li>)}
          </ol>
        </div>}
        <div className={`camera-viewfinder${status === 'error' ? ' is-error' : ''}`} aria-busy={status === 'loading'} style={{ aspectRatio: captureAspectRatio, maxWidth: `${52 * captureAspectRatio}dvh` }}>
          <video
            ref={videoRef}
            className="camera-video"
            aria-label={t.preview}
            autoPlay
            playsInline
            muted
            style={{ transform: mirrored ? 'scaleX(-1)' : undefined }}
            onCanPlay={() => {
              const video = videoRef.current
              if (activeRef.current && !closingRef.current && !capturingRef.current && streamRef.current && video?.srcObject === streamRef.current && video.videoWidth > 0 && video.videoHeight > 0) setStatus('ready')
            }}
            onError={() => {
              if (activeRef.current && !closingRef.current && streamRef.current) fail('busy')
            }}
          />
          {review && <figure className="camera-review">
            {review.url && <img src={review.url} alt={t.review(review.shot)} />}
            <figcaption className="camera-review-badge" role="status">{t.saved(review.shot)}{nextPose && <> · {t.nextPose(nextPose)}</>}</figcaption>
          </figure>}
          {pose && cameraLive && !review && <p className="camera-pose" aria-hidden="true">{pose}</p>}
          {status === 'loading' && <p className="camera-loading" role="status">{t.loading}</p>}
          {countdown !== null && <span key={countdown} className="camera-countdown" role="status" aria-label={t.countdown(countdown)}>{countdown}</span>}
          {status === 'capturing' && countdown === null && !review && <p className="camera-loading" role="status">{t.capturing}</p>}
          {noOtherCamera && status === 'ready' && <p className="camera-notice" role="status">{t.noOtherCamera}</p>}
          {cameraLive && <div className="camera-tools">
            {canFlip && <button type="button" className="camera-tool" aria-label={t.switchCamera} disabled={status !== 'ready'} onClick={() => void startCamera(true)}><SwitchCamera aria-hidden="true" /></button>}
            <div className="camera-tool-group">
              {torchSupported && <button type="button" className="camera-tool camera-torch" aria-label={t.torch} aria-pressed={torchOn} onClick={() => void toggleTorch()}>
                {torchOn ? <Flashlight aria-hidden="true" /> : <FlashlightOff aria-hidden="true" />}
              </button>}
              <button type="button" className="camera-tool" aria-label={t.sound} aria-pressed={soundOn} onClick={toggleSound}>
                {soundOn ? <Volume2 aria-hidden="true" /> : <VolumeX aria-hidden="true" />}
              </button>
            </div>
          </div>}
        </div>
        {error && <div className="camera-error-panel">
          <div role="alert">
            <p className="camera-error-message">{t.errors[error]}</p>
            {inAppBrowser && error !== 'capture' && <p className="camera-error-hint">{t.inAppHint}</p>}
          </div>
          <div className="camera-error-actions">
            <button type="button" className="button button-primary" onClick={() => void startCamera()}><RotateCcw aria-hidden="true" />{t.retry}</button>
            <button type="button" className="button button-secondary" onClick={choosePhoto}><ImagePlus aria-hidden="true" />{t.choosePhoto}</button>
          </div>
        </div>}
        {status !== 'error' && <div className="camera-timer">
          <span className="camera-timer-label" id={timerLabelId}><Timer aria-hidden="true" />{t.timer}</span>
          <div className="camera-timer-options" role="radiogroup" aria-labelledby={timerLabelId}>
            {TIMER_OPTIONS.map((seconds) => <label key={seconds} className="camera-timer-option">
              <input
                type="radio"
                name={timerName}
                value={seconds}
                checked={timerSeconds === seconds}
                disabled={status === 'capturing'}
                aria-label={t.timerOption(seconds)}
                onChange={() => setTimerSeconds(seconds)}
              />
              <span aria-hidden="true">{t.timerShort(seconds)}</span>
            </label>)}
          </div>
        </div>}
        <div className="camera-controls">
          <button type="button" className="button button-secondary" onClick={shotCount === 1 && countdown !== null ? cancelCountdown : close}>{shotCount === 4 && status === 'capturing' ? t.cancelSession : countdown !== null ? t.cancelCountdown : t.cancel}</button>
          {status !== 'error' && <button type="button" className="button button-primary camera-shutter" disabled={status !== 'ready'} onClick={startCountdown}><Camera aria-hidden="true" />{shotCount === 4 ? t.startSession : t.shutter}</button>}
        </div>
      </div>
      {flashing && <div className="camera-flash" aria-hidden="true" />}
    </div>
  )
}

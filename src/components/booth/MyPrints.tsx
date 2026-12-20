import { useEffect, useState } from 'react'
import { Check, LoaderCircle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../context/useLocale'
import { getUploadStatus } from '../../services/api'
import { MY_PRINTS_EVENT, readMyPrints, updatePrintStatus, type SentPrint } from '../../features/polaroid/studio/myPrints'

const words = {
  en: { title: 'Your prints', developing: 'Developing… waiting for approval', onWall: 'On the wall', notShown: 'Not shown', more: 'Make another' },
  ms: { title: 'Cetakan anda', developing: 'Sedang dicuci… menunggu kelulusan', onWall: 'Di dinding', notShown: 'Tidak dipaparkan', more: 'Buat lagi' },
}

/**
 * The guest's own sent prints, so "Did it work?" has an answer: each one says Developing until
 * the couple's team approves it, then On the wall. Only this browser's uploads are asked about.
 */
export function MyPrints() {
  const { locale } = useLocale()
  const t = words[locale]
  const [prints, setPrints] = useState<SentPrint[]>(readMyPrints)

  useEffect(() => {
    const sync = () => setPrints(readMyPrints())
    window.addEventListener(MY_PRINTS_EVENT, sync)
    window.addEventListener('storage', sync)
    return () => { window.removeEventListener(MY_PRINTS_EVENT, sync); window.removeEventListener('storage', sync) }
  }, [])

  const waiting = prints.filter(print => print.status === 'pending').map(print => print.mediaId).join(',')
  useEffect(() => {
    if (!waiting) return
    let alive = true
    const check = async () => {
      for (const mediaId of waiting.split(',')) {
        try {
          const { status } = await getUploadStatus(mediaId)
          if (!alive) return
          if (status === 'approved' || status === 'not_shown') updatePrintStatus(mediaId, status)
        } catch { /* Offline for a moment: try again on the next round. */ }
      }
    }
    void check()
    const timer = window.setInterval(() => void check(), 30_000)
    return () => { alive = false; window.clearInterval(timer) }
  }, [waiting])

  if (!prints.length) return null
  return (
    <aside className="my-prints" aria-label={t.title}>
      <p className="my-prints-title">{t.title}</p>
      <ul>
        {prints.slice(0, 6).map(print => <li key={print.mediaId} className={`my-prints-item my-prints-item--${print.status}`}>
          {print.status === 'approved' ? <Check size={15} aria-hidden="true" /> : print.status === 'pending' ? <LoaderCircle size={15} className="spin" aria-hidden="true" /> : null}
          <span>{print.status === 'approved' ? t.onWall : print.status === 'pending' ? t.developing : t.notShown}</span>
        </li>)}
      </ul>
      <Link to="/photobooth" className="my-prints-more">{t.more}</Link>
    </aside>
  )
}

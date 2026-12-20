import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../context/useLocale'
import { copy } from '../i18n/copy'
import '../styles/polaroid-teaser.css'

/** Four poses, one strip: the booth explained by a print, not by words. */
export function PolaroidTeaser() {
  const { locale } = useLocale()
  const h = copy[locale].home
  return <section className="polaroid-teaser" aria-labelledby="photobooth-teaser-title">
    <div className="polaroid-teaser-art" aria-hidden="true">
      <div className="photobooth-teaser-strip">
        <div className="photobooth-teaser-shots">{[1, 2, 3, 4].map(pose => <span key={pose} className="photobooth-teaser-shot"><img src={`/print-assets/booth-pose-${pose}.webp`} alt="" width="640" height="480" loading="lazy" decoding="async" /></span>)}</div>
        <span className="photobooth-teaser-signature">Aleem &amp; Nurulain</span>
      </div>
    </div>
    <div className="polaroid-teaser-copy"><p className="eyebrow">{h.teaserEyebrow}</p><h2 id="photobooth-teaser-title">{h.teaserTitle}</h2><p>{h.teaserBody}</p></div>
    <Link to="/photobooth">{h.teaserLink}<ArrowUpRight size={16} aria-hidden="true" /></Link>
  </section>
}

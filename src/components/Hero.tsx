import { ArrowDown, Plane } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../context/useLocale'
import { useGalleryVisibility } from '../context/useGalleryVisibility'
import { galleryDateLabel } from '../utils/date'
import { copy } from '../i18n/copy'
import { BoothGlyph } from './booth/BoothGlyph'
import { PaperPlane } from './PaperPlane'

type HeroProps = { onViewGallery: () => void }

export function Hero({ onViewGallery }: HeroProps) {
  const { locale } = useLocale()
  const { config } = useGalleryVisibility()
  const date = galleryDateLabel(config?.mode ?? null, locale)
  const t = copy[locale]
  const h = t.home
  return (
    <section className="hero" id="top" aria-labelledby="welcome-title">
      <picture className="hero-sky"><source srcSet="/journal-sky.avif" type="image/avif" /><img src="/journal-sky.webp" alt="" width="1440" height="960" fetchPriority="high" /></picture>
      <svg className="hero-flight-path" viewBox="0 0 1200 480" fill="none" aria-hidden="true"><path d="M-30 350C130 235 256 470 150 405S163 123 389 171 625 393 817 263 1008 92 1240 80" stroke="currentColor" strokeDasharray="3 7" /></svg>
      <span className="hero-margin-note" aria-hidden="true">AN / {date.toUpperCase()}</span>
      <div className="hero-plane"><PaperPlane /></div>
      <div className="hero-postmark" aria-hidden="true"><span>{h.postmarkTop}</span><b>A <i>&</i> N</b><span>SINGAPORE · 2027</span></div>
      <div className="hero-copy">
        <p className="eyebrow"><span />{h.eyebrow}<span /></p>
        <h1 id="welcome-title">{h.titleOne}<br /><em>{h.titleTwo}</em></h1>
        <p className="hero-intro">{h.intro}</p>
        <div className="hero-actions">
          <Link className="button button-primary hero-make" to="/photobooth"><BoothGlyph />{h.makePolaroid}</Link>
          <button type="button" className="button button-secondary" onClick={onViewGallery}><ArrowDown size={17} aria-hidden="true" />{h.viewGallery}</button>
        </div>
      </div>
      <div className="hero-itinerary">
        <div><span>{h.newlyweds}</span><strong>Aleem <i>&amp;</i> Nurulain</strong></div>
        <div className="itinerary-route"><span>{h.beginning}</span><strong>{date}</strong></div>
        <div className="itinerary-destination"><span>{t.destination}</span><strong><Plane size={16} aria-hidden="true" />{t.destinationValue}</strong></div>
      </div>
    </section>
  )
}

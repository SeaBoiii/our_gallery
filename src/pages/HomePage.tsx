import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { FlightHeader } from '../components/FlightHeader'
import { Hero } from '../components/Hero'
import { PolaroidTeaser } from '../components/PolaroidTeaser'
import { WeddingMonogram } from '../components/WeddingMonogram'
import { BoothGlyph } from '../components/booth/BoothGlyph'
import { MyPrints } from '../components/booth/MyPrints'
import { GalleryGrid } from '../components/gallery/GalleryGrid'
import { copy } from '../i18n/copy'
import { useLocale } from '../context/useLocale'
import { useGalleryVisibility } from '../context/useGalleryVisibility'
import { galleryDateLabel } from '../utils/date'

/** The phone action bar appears once the hero's own buttons have scrolled away. */
function useHeroOutOfView() {
  const [outOfView, setOutOfView] = useState(false)
  useEffect(() => {
    const hero = document.getElementById('top')
    if (!hero || typeof IntersectionObserver === 'undefined') return
    const observer = new IntersectionObserver(([entry]) => setOutOfView(!entry.isIntersecting), { rootMargin: '0px 0px -35% 0px' })
    observer.observe(hero)
    return () => observer.disconnect()
  }, [])
  return outOfView
}

export function HomePage() {
  const { locale } = useLocale()
  const { config } = useGalleryVisibility()
  const t = copy[locale]
  const h = t.home
  const location = useLocation()
  const navigate = useNavigate()
  const actionBarVisible = useHeroOutOfView()
  const scrollToGallery = () => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    document.getElementById('gallery')?.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
  }

  useEffect(() => {
    document.title = `Aleem & Nurulain — ${h.documentTitle}`
    if (location.hash === '#gallery') {
      const timer = window.setTimeout(() => document.getElementById('gallery')?.scrollIntoView({ behavior: 'auto' }), 0)
      return () => window.clearTimeout(timer)
    }
  }, [h.documentTitle, location.hash])

  return (
    <main className="landing-page">
      <a className="skip-gallery" href="#gallery">{h.skipToGallery}</a>
      <FlightHeader />
      <Hero onViewGallery={scrollToGallery} />
      <PolaroidTeaser />
      <section className="gallery-preview" id="gallery" aria-labelledby="gallery-title" tabIndex={-1}>
        <div className="gallery-heading-row">
          <div><p className="eyebrow">{h.galleryEyebrow}</p><h2 id="gallery-title">{t.galleryTitle}</h2></div>
          <p>{t.galleryBody}</p>
        </div>
        <MyPrints />
        <GalleryGrid onAddMemory={() => navigate('/photobooth')} />
      </section>
      <section className="contribution-note" aria-labelledby="contribution-title">
        <h2 id="contribution-title">{h.contributionOne}<br /><em>{h.contributionTwo}</em></h2>
        <p>{h.contributionBody}</p>
        <Link className="button button-light" to="/photobooth"><BoothGlyph />{h.makePolaroid}</Link>
      </section>
      <footer className="site-footer">
        <div className="footer-signature"><WeddingMonogram compact /><p>Aleem &amp; Nurulain<small>{h.footerLine}</small></p></div>
        <span className="footer-date">{galleryDateLabel(config?.mode ?? null, locale, true)}</span>
        <Link to="/qr">{h.shareQr}<ArrowUpRight size={16} aria-hidden="true" /></Link>
      </footer>
      <div className={`mobile-action-bar${actionBarVisible ? ' is-visible' : ''}`}>
        <Link className="button button-primary" to="/photobooth"><BoothGlyph />{h.makePolaroid}</Link>
      </div>
    </main>
  )
}

import { Link } from 'react-router-dom'
import { copy } from '../i18n/copy'
import { useLocale } from '../context/useLocale'
import { BoothGlyph } from './booth/BoothGlyph'
import { LanguageToggle } from './LanguageToggle'
import { WeddingMonogram } from './WeddingMonogram'

export function FlightHeader() {
  const { locale } = useLocale()
  const t = copy[locale]
  return (
    <header className="site-header">
      <div className="site-header-inner">
        <Link className="brand-lockup" to="/" aria-label={`Aleem & Nurulain — ${t.flightMemories}`}><WeddingMonogram compact /><span><strong>Aleem &amp; Nurulain</strong><small>{t.flightMemories}</small></span></Link>
        <nav className="header-actions" aria-label={t.primaryNavigation}>
          <LanguageToggle />
          <Link className="header-add" to="/photobooth"><BoothGlyph /><span>{t.home.makePolaroid}</span></Link>
        </nav>
      </div>
    </header>
  )
}

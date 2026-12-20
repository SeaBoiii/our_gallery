import { Camera, ImagePlus, RotateCcw } from 'lucide-react'
import type { StudioCopy } from '../copy'

type Props = {
  t: StudioCopy
  disabled: boolean
  hasDraft: boolean
  onSnapOne: () => void
  onSnapStrip: () => void
  onChoose: () => void
  onResume: () => void
  onDiscardDraft: () => void
}

/** First screen of the booth: what you'll make, and three clear ways to start. */
export function StartScreen({ t, disabled, hasDraft, onSnapOne, onSnapStrip, onChoose, onResume, onDiscardDraft }: Props) {
  return (
    <section className="booth-start" aria-labelledby="booth-start-title">
      <div className="booth-start-art" aria-hidden="true">
        <span className="booth-start-print booth-start-print--single"><i /><b>Aleem <em>&amp;</em> Nurulain</b></span>
        <span className="booth-start-print booth-start-print--strip">{[1, 2, 3, 4].map(pose => <img key={pose} src={`/print-assets/booth-pose-${pose}.webp`} alt="" width="640" height="480" decoding="async" />)}<b>A <em>&amp;</em> N</b></span>
      </div>
      <div className="booth-start-copy">
        <p className="eyebrow">{t.startEyebrow}</p>
        <h1 id="booth-start-title">{t.startHeading} <em>{t.startHeadingEm}</em></h1>
        <p>{t.startBody}</p>
      </div>
      {hasDraft ? <div className="booth-resume" role="status">
        <p><strong>{t.resumeTitle}</strong>{t.resumeBody}</p>
        <div><button type="button" className="button button-primary" onClick={onResume} disabled={disabled}><RotateCcw size={17} aria-hidden="true" />{t.resume}</button><button type="button" className="booth-link" onClick={onDiscardDraft} disabled={disabled}>{t.startOver}</button></div>
      </div> : null}
      <div className="booth-start-actions">
        <button type="button" className="booth-start-card booth-start-card--primary" onClick={onSnapOne} disabled={disabled}>
          <span className="booth-start-icon booth-start-icon--single" aria-hidden="true"><Camera size={20} /></span>
          <span><strong>{t.snapOne}</strong><small>{t.snapOneDetail}</small></span>
        </button>
        <button type="button" className="booth-start-card" onClick={onSnapStrip} disabled={disabled}>
          <span className="booth-start-icon booth-start-icon--strip" aria-hidden="true"><i /><i /><i /></span>
          <span><strong>{t.snapStrip}</strong><small>{t.snapStripDetail}</small></span>
        </button>
        <button type="button" className="booth-start-card" onClick={onChoose} disabled={disabled}>
          <span className="booth-start-icon" aria-hidden="true"><ImagePlus size={20} /></span>
          <span><strong>{t.fromRoll}</strong><small>{t.fromRollDetail}</small></span>
        </button>
      </div>
      <p className="booth-privacy">{t.privacy}</p>
    </section>
  )
}

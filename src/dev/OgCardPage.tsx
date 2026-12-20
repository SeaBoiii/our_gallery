import { useEffect, useRef, useState } from 'react'
import { drawOgCard } from './drawOgCard'

/**
 * Development only (`/dev/og`): renders the social preview card and saves it to
 * `public/og.jpg` through the dev server. Not part of the production build.
 */
export default function OgCardPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState('Drawing…')

  useEffect(() => {
    if (!canvasRef.current) return
    void drawOgCard(canvasRef.current).then(() => setStatus('Ready')).catch(error => setStatus(String(error)))
  }, [])

  const save = async () => {
    const canvas = canvasRef.current
    if (!canvas) return
    for (const quality of [0.86, 0.8, 0.74]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', quality))
      if (!blob) { setStatus('Could not encode the card.'); return }
      if (blob.size > 180 * 1024 && quality > 0.74) continue
      const response = await fetch('/__dev/save-asset?name=og.jpg', { method: 'POST', body: blob })
      setStatus(response.ok ? `Saved public/og.jpg (${Math.round(blob.size / 1024)} KB, quality ${quality})` : `Save failed: ${response.status}`)
      return
    }
  }

  return <main style={{ display: 'grid', gap: 16, padding: 24, justifyItems: 'start', background: '#2a2a2a', minHeight: '100vh', color: '#fff' }}>
    <canvas ref={canvasRef} style={{ width: 1200, maxWidth: '100%', height: 'auto', boxShadow: '0 10px 40px #000a' }} />
    <button type="button" onClick={() => void save()} style={{ padding: '10px 18px', fontSize: 16 }}>Save to public/og.jpg</button>
    <p role="status">{status}</p>
  </main>
}

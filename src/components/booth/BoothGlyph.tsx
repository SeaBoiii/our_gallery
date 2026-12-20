/** The photo booth's one icon everywhere: a tiny strip of three frames. */
export function BoothGlyph({ className = '' }: { className?: string }) {
  return <span className={`booth-glyph ${className}`.trim()} aria-hidden="true"><i /><i /><i /></span>
}

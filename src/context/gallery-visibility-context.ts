import { createContext } from 'react'
import type { PublicGalleryConfig } from '../../shared/contracts'

export type GalleryVisibilityContextValue = {
  config: PublicGalleryConfig | null
  status: 'loading' | 'ready' | 'error'
  /** True while the last confirmed policy is still within its lease but a newer check failed. */
  stale: boolean
  refresh: () => Promise<PublicGalleryConfig>
}

export const GalleryVisibilityContext = createContext<GalleryVisibilityContextValue | null>(null)

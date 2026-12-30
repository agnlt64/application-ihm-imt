import { Component, lazy, Suspense, type ReactNode } from 'react'
import type { MapCanvasProps } from '@/components/app/map-canvas'
import { cn } from '@/lib/utils'

// MapLibre est lourd : il n'est téléchargé que sur les écrans qui affichent une carte.
const MapCanvas = lazy(() => import('@/components/app/map-canvas'))

/** Carte réelle (zoom, déplacement), avec la position, des arrêts et éventuellement un trajet. */
export function MapView(props: MapCanvasProps) {
  return (
    <section aria-label={props.label} className="absolute inset-0 bg-[#EEF1EC] dark:bg-[#0C0C0C]">
      <MapBoundary>
        <Suspense fallback={null}>
          <MapCanvas {...props} />
        </Suspense>
      </MapBoundary>
    </section>
  )
}

/** Sans WebGL (ou si le module ne se charge pas), le reste de l'écran doit rester utilisable. */
class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (!this.state.failed) return this.props.children
    return <p className="px-6 pt-20 text-center text-[13px] text-muted-foreground">La carte ne peut pas être affichée sur cet appareil.</p>
  }
}

/** Losange jaune « Signaler un problème », toujours visible sur la carte. */
export function ReportDiamond({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Signaler un problème sur le réseau"
      className={cn('grid size-14 place-items-center drop-shadow-lg transition-transform active:scale-90', className)}
    >
      <svg viewBox="0 0 56 56" className="size-14" aria-hidden>
        <rect x="11" y="11" width="34" height="34" rx="7" transform="rotate(45 28 28)" fill="#F5C518" stroke="#101828" strokeWidth="2" />
        <path d="M28 19v11" stroke="#101828" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="28" cy="36.5" r="2" fill="#101828" />
      </svg>
    </button>
  )
}

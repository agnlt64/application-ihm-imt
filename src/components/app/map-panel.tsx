import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useDragControls } from 'motion/react'

/** Positions du panneau, de la plus basse (carte presque entière) à la plus haute. */
const SNAPS = ['reduit', 'moitie', 'deplie'] as const
export type PanelSnap = (typeof SNAPS)[number]

/** Bande de carte qui reste visible quand le panneau est déplié. */
const TOP_GAP = 56
const DRAG_THRESHOLD = 40

/**
 * Carte plein écran sous un panneau à trois positions. `header` reste visible quand
 * le panneau est réduit ; `map` reçoit la hauteur masquée par le panneau.
 */
export function MapWithPanel({
  label,
  snap,
  onSnapChange,
  map,
  header,
  children,
}: {
  label: string
  snap: PanelSnap
  onSnapChange: (snap: PanelSnap) => void
  map: (bottomInset: number) => ReactNode
  header: ReactNode
  children: ReactNode
}) {
  const areaRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ area: 0, header: 0 })
  const drag = useDragControls()

  useEffect(() => {
    // gardés ici : les refs sont déjà vides si une mesure arrive pendant qu'on quitte l'écran
    const area = areaRef.current!
    const header = headerRef.current!
    const measure = () => setSize({ area: area.clientHeight, header: header.offsetHeight })
    const observer = new ResizeObserver(measure)
    observer.observe(area)
    observer.observe(header)
    measure()
    return () => observer.disconnect()
  }, [])

  const half = Math.round(size.area / 2)
  const tops: Record<PanelSnap, number> = { reduit: size.area - size.header, moitie: half, deplie: TOP_GAP }
  const step = (delta: number) => {
    const next = SNAPS[SNAPS.indexOf(snap) + delta]
    if (next) onSnapChange(next)
  }

  return (
    <div ref={areaRef} className="relative flex-1 overflow-hidden">
      {/* déplié, le panneau recouvre les commandes de la carte : elles restent calées à mi-hauteur, hors du clavier */}
      <div inert={snap === 'deplie'} className="absolute inset-0">
        {size.area > 0 && map(snap === 'reduit' ? size.header : size.area - half)}
      </div>
      <motion.section
        aria-label={label}
        data-position={snap}
        className="absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-3xl bg-card shadow-[0_-4px_16px_rgba(16,24,40,0.12)]"
        initial={false}
        animate={{ top: size.area ? tops[snap] : '50%' }}
        transition={{ type: 'spring', damping: 30, stiffness: 300 }}
        drag="y"
        dragControls={drag}
        dragListener={false}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={0.15}
        onDragEnd={(_, info) => {
          if (info.offset.y < -DRAG_THRESHOLD) step(1)
          if (info.offset.y > DRAG_THRESHOLD) step(-1)
        }}
      >
        {/* seul l'en-tête se glisse : le contenu garde son propre défilement */}
        <div ref={headerRef} onPointerDown={(e) => drag.start(e)} className="shrink-0 touch-none px-5 pb-3 select-none">
          <div className="flex justify-center">
            <button
              type="button"
              aria-label={snap === 'deplie' ? 'Réduire le panneau' : 'Déplier le panneau'}
              aria-expanded={snap !== 'reduit'}
              onClick={() => (snap === 'deplie' ? onSnapChange('reduit') : step(1))}
              className="flex h-6 w-24 cursor-grab items-center justify-center"
            >
              <span className="h-[5px] w-10 rounded-full bg-border" />
            </button>
          </div>
          {header}
        </div>
        <div inert={snap === 'reduit'} className="no-scrollbar flex flex-1 flex-col gap-3 overflow-y-auto px-5 pb-4">
          {children}
        </div>
      </motion.section>
    </div>
  )
}

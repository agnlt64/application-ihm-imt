import { motion } from 'motion/react'
import { useData } from '@/api/data-provider'
import { cn } from '@/lib/utils'

/** Nom court d'une activité (libellés de la roue, puces…). */
export function useShortName() {
  const { activityById } = useData()
  return (id: string) => activityById(id)?.shortName ?? id
}

function truncateLabel(text: string, max = 12) {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

/**
 * Roue des activités. `rotation` est piloté par le parent : on calcule l'angle
 * pour que le secteur tiré s'arrête sous le pointeur.
 */
export function Wheel({
  ids,
  rotation,
  size = 260,
  onDone,
  onSpin,
  disabled,
}: {
  ids: string[]
  rotation: number
  size?: number
  onDone?: () => void
  onSpin?: () => void
  disabled?: boolean
}) {
  const { activityById, categoryStyle } = useData()
  const shortName = useShortName()
  const n = Math.max(ids.length, 1)
  const R = 120
  const c = 130
  const step = 360 / n
  const toXY = (deg: number, r = R) => {
    const a = ((deg - 90) * Math.PI) / 180
    return [c + r * Math.cos(a), c + r * Math.sin(a)]
  }

  // Palette de 3 teintes pour éviter que 2 secteurs voisins (y compris 1er et dernier si n impair) soient identiques
  const sectorColors = ids.map((id, i) => {
    const act = activityById(id)
    const style = act ? categoryStyle(act.category) : { fg: '#2448C9', bg: '#E8EDFC' }
    const prevAct = i > 0 ? activityById(ids[i - 1]) : undefined
    const sameAsPrev = prevAct && act && prevAct.category === act.category
    const wrapsSame = i === n - 1 && n > 2 && activityById(ids[0])?.category === act?.category
    const strong = sameAsPrev || wrapsSame || i % 3 === 0
    return strong ? { fill: style.fg, text: '#FFFFFF' } : { fill: style.bg, text: style.fg }
  })

  return (
    <div className="relative mx-auto" style={{ width: size, height: size + 14 }}>
      {/* Pointeur */}
      <svg viewBox="0 0 24 26" className="pointer-events-none absolute top-0 left-1/2 z-10 w-6 -translate-x-1/2" aria-hidden>
        <path d="M2 2 L22 2 L12 24 Z" fill="#F5C518" stroke="#101828" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <motion.svg
        viewBox="0 0 260 260"
        className={cn('absolute top-3.5 left-0', onSpin && !disabled && 'cursor-pointer')}
        style={{ width: size, height: size }}
        animate={{ rotate: rotation }}
        transition={{ duration: 3.2, ease: [0.15, 0.85, 0.25, 1] }}
        onAnimationComplete={onDone}
        onClick={() => !disabled && onSpin?.()}
        role="img"
        aria-label={`Roue de ${n} activités : ${ids.map(shortName).join(', ')}`}
      >
        {ids.map((id, i) => {
          const [x1, y1] = toXY(i * step)
          const [x2, y2] = toXY((i + 1) * step)
          const [lx, ly] = toXY((i + 0.5) * step, R * 0.62)
          const { fill, text } = sectorColors[i]
          const full = shortName(id)
          return (
            <g key={id}>
              <path
                d={n === 1 ? `M${c} ${c - R} A${R} ${R} 0 1 1 ${c - 0.01} ${c - R} Z` : `M${c} ${c} L${x1} ${y1} A${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${x2} ${y2} Z`}
                fill={fill}
                stroke="#fff"
                strokeWidth="2"
              />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={n > 9 ? '10' : '11'}
                fontWeight="600"
                fill={text}
                transform={`rotate(${labelAngle((i + 0.5) * step)} ${lx} ${ly})`}
              >
                <title>{full}</title>
                {truncateLabel(full)}
              </text>
            </g>
          )
        })}
        <circle cx={c} cy={c} r="18" fill="#fff" stroke="#101828" strokeWidth="2" />
      </motion.svg>
    </div>
  )
}

/** Libellés dans l'axe du rayon, jamais à l'envers. */
function labelAngle(deg: number) {
  return deg <= 180 ? deg - 90 : deg + 90
}

/** Angle final (en degrés) pour que l'index `i` s'arrête sous le pointeur, avec quelques tours complets. */
export function targetRotation(current: number, i: number, n: number) {
  const step = 360 / n
  const center = (i + 0.5) * step
  const base = Math.ceil(current / 360) * 360
  return base + 5 * 360 + (360 - center)
}

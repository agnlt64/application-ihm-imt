import { motion } from 'motion/react'
import { ACTIVITIES } from '@/data'

const SHORT: Record<string, string> = {
  bowling: 'Bowling',
  musee: 'Musée',
  escape: 'Escape game',
  lu: 'Bar',
  versailles: 'Balade',
  karting: 'Karting',
  laser: 'Laser game',
  patinoire: 'Patinoire',
  cinema: 'Cinéma',
}

export const shortName = (id: string) => SHORT[id] ?? ACTIVITIES.find((a) => a.id === id)?.name ?? id

/**
 * Roue des activités. `rotation` est piloté par le parent : on calcule l'angle
 * pour que le secteur tiré s'arrête sous le pointeur.
 */
export function Wheel({ ids, rotation, size = 260, onDone }: { ids: string[]; rotation: number; size?: number; onDone?: () => void }) {
  const n = Math.max(ids.length, 1)
  const R = 120
  const c = 130
  const step = 360 / n
  const toXY = (deg: number, r = R) => {
    const a = ((deg - 90) * Math.PI) / 180
    return [c + r * Math.cos(a), c + r * Math.sin(a)]
  }

  return (
    <div className="relative mx-auto" style={{ width: size, height: size + 14 }}>
      {/* Pointeur */}
      <svg viewBox="0 0 24 26" className="absolute left-1/2 top-0 z-10 w-6 -translate-x-1/2" aria-hidden>
        <path d="M2 2 L22 2 L12 24 Z" fill="#F5C518" stroke="#101828" strokeWidth="2" strokeLinejoin="round" />
      </svg>
      <motion.svg
        viewBox="0 0 260 260"
        className="absolute left-0 top-3.5"
        style={{ width: size, height: size }}
        animate={{ rotate: rotation }}
        transition={{ duration: 3.2, ease: [0.15, 0.85, 0.25, 1] }}
        onAnimationComplete={onDone}
        role="img"
        aria-label={`Roue de ${n} activités : ${ids.map(shortName).join(', ')}`}
      >
        {ids.map((id, i) => {
          const [x1, y1] = toXY(i * step)
          const [x2, y2] = toXY((i + 1) * step)
          const [lx, ly] = toXY((i + 0.5) * step, R * 0.62)
          const dark = i % 2 === 0
          return (
            <g key={id}>
              <path
                d={n === 1 ? `M${c} ${c - R} A${R} ${R} 0 1 1 ${c - 0.01} ${c - R} Z` : `M${c} ${c} L${x1} ${y1} A${R} ${R} 0 ${step > 180 ? 1 : 0} 1 ${x2} ${y2} Z`}
                fill={dark ? '#2448C9' : '#E8EDFC'}
                stroke="#fff"
                strokeWidth="2"
              />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="11"
                fontWeight="600"
                fill={dark ? '#fff' : '#2448C9'}
                transform={`rotate(${labelAngle((i + 0.5) * step)} ${lx} ${ly})`}
              >
                {shortName(id)}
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

import { cn } from '@/lib/utils'

/** Fond de carte stylisé (même dessin que le composant « Carte » de la maquette Figma). */
export function MapView({ variant = 'exploration', className }: { variant?: 'exploration' | 'trajet'; className?: string }) {
  return (
    <svg
      viewBox="0 0 390 520"
      preserveAspectRatio="xMidYMid slice"
      className={cn('absolute inset-0 size-full', className)}
      role="img"
      aria-label={variant === 'trajet' ? 'Carte du trajet choisi' : 'Carte autour de votre position'}
    >
      <rect width="390" height="520" fill="#EEF1EC" />
      <rect x="18" y="70" width="120" height="90" rx="14" fill="#D3EBCF" />
      <rect x="262" y="318" width="110" height="80" rx="14" fill="#D3EBCF" />
      <path d="M-10 225 C 80 185, 160 275, 250 235 S 360 175, 400 205 L400 250 C 360 225, 300 275, 250 285 S 80 245, -10 275 Z" fill="#C5DDF3" />
      <g stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round" fill="none">
        <path d="M0 125 L390 165" />
        <path d="M60 0 L120 520" />
        <path d="M232 0 L200 520" />
        <path d="M0 410 L390 370" />
        <path d="M300 0 L390 90" />
        <path d="M0 45 L180 25" />
        <path d="M320 180 L280 520" />
      </g>
      <path d="M0 330 L390 300" stroke="#F6D88A" strokeWidth="12" strokeLinecap="round" fill="none" />
      {variant === 'exploration' ? (
        <>
          <path d="M150 0 L172 140 L270 190 L330 520" stroke="#D7263D" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".55" />
          <path d="M0 95 L110 120 L180 60 L390 50" stroke="#1B8A3A" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".55" />
        </>
      ) : (
        <>
          <path d="M190 300 L205 270" stroke="#5B6475" strokeWidth="4" strokeDasharray="2 7" strokeLinecap="round" fill="none" />
          <path d="M205 270 L215 180 L262 145" stroke="#1B8A3A" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <path d="M262 145 L300 100 L322 80" stroke="#D7263D" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="262" cy="145" r="6" fill="#fff" stroke="#101828" strokeWidth="3" />
          <path d="M322 82c-10 0-16-8-16-16a16 16 0 0 1 32 0c0 8-6 16-16 16z" fill="#C4261B" />
          <circle cx="322" cy="66" r="5" fill="#fff" />
        </>
      )}
      <circle cx="190" cy="300" r="24" fill="#2448C9" opacity=".15">
        <animate attributeName="r" values="14;28;14" dur="2.4s" repeatCount="indefinite" />
        <animate attributeName="opacity" values=".25;0;.25" dur="2.4s" repeatCount="indefinite" />
      </circle>
      <circle cx="190" cy="300" r="8" fill="#2448C9" stroke="#fff" strokeWidth="3" />
    </svg>
  )
}

/** Losange jaune « Signaler un problème », toujours visible sur la carte. */
export function ReportDiamond({ onClick, className }: { onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Signaler un problème sur le réseau"
      className={cn('absolute grid size-14 place-items-center drop-shadow-lg transition-transform active:scale-90', className)}
    >
      <svg viewBox="0 0 56 56" className="size-14" aria-hidden>
        <rect x="11" y="11" width="34" height="34" rx="7" transform="rotate(45 28 28)" fill="#F5C518" stroke="#101828" strokeWidth="2" />
        <path d="M28 19v11" stroke="#101828" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="28" cy="36.5" r="2" fill="#101828" />
      </svg>
    </button>
  )
}

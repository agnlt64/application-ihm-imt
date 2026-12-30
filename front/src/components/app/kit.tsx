import type { ComponentProps, CSSProperties, ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router'
import {
  Bike,
  Bus,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Clock,
  Compass,
  Film,
  Flag,
  House,
  Info,
  KeyRound,
  Landmark,
  Snowflake,
  Target,
  TramFront,
  Trees,
  User,
  Wine,
  type LucideIcon,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useData } from '@/api/data-provider'
import type { ActivityIcon, Category } from '@/api/types'

/* ------------------------------------------------------------------ */
/* Cadre de l'application                                              */
/* ------------------------------------------------------------------ */

/** Cadre « téléphone » : plein écran sur mobile, centré sur ordinateur. */
export function PhoneFrame({ children }: { children: ReactNode }) {
  return (
    <div className="flex h-full items-center justify-center sm:py-4">
      <div className="relative flex h-full w-full max-w-[430px] flex-col overflow-hidden bg-background sm:h-[min(932px,100%)] sm:rounded-[2.5rem] sm:shadow-2xl sm:ring-8 sm:ring-neutral-900">
        {children}
      </div>
    </div>
  )
}

/** Écran standard : contenu défilant + barre d'onglets optionnelle. */
export function Screen({ children, tabs = true, className }: { children: ReactNode; tabs?: boolean; className?: string }) {
  return (
    <>
      <main className={cn('no-scrollbar flex-1 overflow-y-auto px-5 pt-[max(env(safe-area-inset-top),16px)] pb-6', !tabs && 'pb-[max(env(safe-area-inset-bottom),24px)]', className)}>
        <div className="flex flex-col gap-4">{children}</div>
      </main>
      {tabs && <TabBar />}
    </>
  )
}

const TABS: { to: string; label: string; icon: LucideIcon }[] = [
  { to: '/', label: 'Accueil', icon: House },
  { to: '/horaires', label: 'Horaires', icon: Clock },
  { to: '/infos', label: 'Infos', icon: Info },
  { to: '/activites', label: 'Activités', icon: Compass },
  { to: '/compte', label: 'Compte', icon: User },
]

export function TabBar() {
  return (
    <nav
      aria-label="Navigation principale"
      className="z-20 grid grid-cols-5 border-t bg-card px-1 pt-2 pb-[max(env(safe-area-inset-bottom),12px)]"
    >
      {TABS.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            cn(
              'flex flex-col items-center gap-1 rounded-xl py-1 text-[11px] font-medium transition-colors',
              isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground',
            )
          }
        >
          {({ isActive }) => (
            <>
              <Icon className="size-6" strokeWidth={isActive ? 2.4 : 2} />
              {label}
            </>
          )}
        </NavLink>
      ))}
    </nav>
  )
}

export function TopBar({ title, sub, right, onBack }: { title: string; sub?: string; right?: ReactNode; onBack?: () => void }) {
  const navigate = useNavigate()
  return (
    <header className="flex items-center gap-3">
      <RoundButton aria-label="Retour" onClick={onBack ?? (() => navigate(-1))}>
        <ChevronLeft className="size-5" />
      </RoundButton>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px] leading-tight font-semibold">{title}</h1>
        {sub && <p className="text-[13px] text-muted-foreground">{sub}</p>}
      </div>
      {right}
    </header>
  )
}

export function RoundButton({ className, tone = 'surface', ...props }: ComponentProps<'button'> & { tone?: 'surface' | 'soft' | 'primary' }) {
  return (
    <button
      type="button"
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full transition-transform active:scale-95',
        tone === 'surface' && 'border bg-card text-foreground',
        tone === 'soft' && 'bg-secondary text-primary',
        tone === 'primary' && 'bg-primary text-primary-foreground',
        className,
      )}
      {...props}
    />
  )
}

/* ------------------------------------------------------------------ */
/* Éléments de liste                                                   */
/* ------------------------------------------------------------------ */

export function ListCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('divide-y divide-border/70 rounded-2xl border bg-card px-4', className)}>{children}</div>
}

type RowProps = {
  leading?: ReactNode
  title: ReactNode
  sub?: ReactNode
  trailing?: ReactNode
  onClick?: () => void
  chevron?: boolean
  className?: string
}

export function Row({ leading, title, sub, trailing, onClick, chevron, className }: RowProps) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn('flex w-full items-center gap-3 py-3 text-left', onClick && 'active:opacity-70', className)}
    >
      {leading}
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] leading-snug">{title}</span>
        {sub && <span className="block text-[13px] text-muted-foreground">{sub}</span>}
      </span>
      {trailing}
      {chevron && <ChevronRight className="size-5 shrink-0 text-muted-foreground/60" />}
    </Comp>
  )
}

export function SectionTitle({ children, action }: { children: ReactNode; action?: ReactNode }) {
  // plus proche du contenu qu'il annonce que de ce qui précède
  return (
    <div className="mt-2 -mb-1.5 flex items-center justify-between gap-3">
      <h2 className="text-[17px] font-semibold">{children}</h2>
      {action}
    </div>
  )
}

export function IconBubble({ icon: Icon, className, size = 'md' }: { icon: LucideIcon; className?: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <span
      className={cn(
        'grid shrink-0 place-items-center rounded-full bg-secondary text-primary',
        size === 'sm' && 'size-8 [&_svg]:size-4',
        size === 'md' && 'size-9 [&_svg]:size-[18px]',
        size === 'lg' && 'size-12 [&_svg]:size-6',
        className,
      )}
    >
      <Icon />
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Lignes de transport                                                 */
/* ------------------------------------------------------------------ */

/** Couleur de la marche, dans les étapes et sur la carte. */
export const WALK_COLOR = '#667085'

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Texte blanc ou foncé, selon ce qui contraste le mieux avec la couleur officielle de la ligne. */
function textOn(background: string) {
  const l = luminance(background)
  const dark = '#101828'
  return 1.05 / (l + 0.05) >= (l + 0.05) / (luminance(dark) + 0.05) ? '#FFFFFF' : dark
}

export function LineBadge({ code, className }: { code: string; className?: string }) {
  const background = useData().lineByCode(code)?.color ?? '#475467'
  return (
    <span
      className={cn('inline-flex h-6 min-w-8 items-center justify-center rounded-md px-2 text-[13px] font-semibold', className)}
      style={{ background, color: textOn(background) }}
    >
      {code}
    </span>
  )
}

const MODE_ICON = { bus: Bus, tram: TramFront, velo: Bike }

export function LineChip({ code }: { code: string }) {
  const Icon = MODE_ICON[useData().lineByCode(code)?.mode ?? 'bus']
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="size-[18px] text-muted-foreground" aria-hidden />
      <LineBadge code={code} />
    </span>
  )
}

export function Segments({ codes }: { codes: string[] }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      {codes.map((c, i) => (
        <span key={c + i} className="inline-flex items-center gap-1.5">
          {i > 0 && <ChevronRight className="size-3.5 text-muted-foreground/60" aria-hidden />}
          <LineChip code={c} />
        </span>
      ))}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Activités                                                           */
/* ------------------------------------------------------------------ */

export const ACTIVITY_ICON: Record<ActivityIcon, LucideIcon> = {
  bowling: CircleDot,
  key: KeyRound,
  flag: Flag,
  museum: Landmark,
  target: Target,
  snow: Snowflake,
  wine: Wine,
  trees: Trees,
  film: Film,
}

/** Couleurs de la catégorie, adaptées au thème par la classe `categorie` (cf. index.css). */
export const categoryColors = ({ fg, bg }: { fg: string; bg: string }) => ({ '--categorie-fg': fg, '--categorie-bg': bg }) as CSSProperties

export function CategoryTile({ category, icon, size = 36, round }: { category: Category; icon: ActivityIcon; size?: number; round?: boolean }) {
  const Icon = ACTIVITY_ICON[icon] ?? CircleDot
  const s = useData().categoryStyle(category)
  return (
    <span
      className={cn('categorie grid shrink-0 place-items-center', round ? 'rounded-full' : 'rounded-[10px]')}
      style={{ width: size, height: size, ...categoryColors(s) }}
    >
      <Icon style={{ width: size / 2, height: size / 2 }} />
    </span>
  )
}

export function CategoryTag({ category }: { category: Category }) {
  const s = useData().categoryStyle(category)
  return (
    <span className="categorie rounded-md px-1.5 py-0.5 text-[11px] font-medium" style={categoryColors(s)}>
      {category}
    </span>
  )
}

/* ------------------------------------------------------------------ */
/* Pastilles et puces                                                  */
/* ------------------------------------------------------------------ */

export function ChipButton({ selected, className, ...props }: ComponentProps<'button'> & { selected?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold transition-colors',
        selected ? 'bg-primary text-primary-foreground' : 'border bg-card text-foreground hover:bg-muted',
        className,
      )}
      {...props}
    />
  )
}

export function Callout({ tone = 'info', icon: Icon, children, onClick }: { tone?: 'info' | 'warning' | 'success' | 'danger'; icon: LucideIcon; children: ReactNode; onClick?: () => void }) {
  const Comp = onClick ? 'button' : 'div'
  return (
    <Comp
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'flex w-full items-center gap-3 rounded-2xl px-4 py-3 text-left text-[13px]',
        tone === 'info' && 'bg-secondary text-primary',
        tone === 'warning' && 'bg-warning-soft text-warning',
        tone === 'success' && 'bg-success-soft text-success',
        tone === 'danger' && 'bg-danger-soft text-danger',
      )}
    >
      <Icon className="size-5 shrink-0" />
      <span className="min-w-0 flex-1">{children}</span>
      {onClick && <ChevronRight className="size-5 shrink-0" />}
    </Comp>
  )
}

/** Gros bouton plein largeur, adapté au tactile (48 px). */
export const bigButton = 'h-12 w-full rounded-xl text-[15px] font-semibold'

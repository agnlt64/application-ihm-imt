import { useState } from 'react'
import { useNavigate } from 'react-router'
import { ChevronRight, Crown, Dices, History, KeyRound, Leaf, Medal, Route, RotateCcw, Search, Smartphone, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Progress } from '@/components/ui/progress'
import { NumberTicker } from '@/components/ui/number-ticker'
import { SparklesText } from '@/components/ui/sparkles-text'
import { BlurFade } from '@/components/ui/blur-fade'
import { ChipButton, ListCard, Screen, TopBar } from '@/components/app/kit'
import { QueryState } from '@/components/app/query-state'
import { useStore, type HistoryKind } from '@/store'
import { api } from '@/api/client'
import { useQuery } from '@/api/use-query'
import type { UserStats } from '@/api/types'
import { cn } from '@/lib/utils'

// Les dates de l'API sont des jours (AAAA-MM-JJ, donc en UTC) : on les affiche en UTC.
const dayMonth = (d: Date) => d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
const shortDate = (d: Date) => d.toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit', timeZone: 'UTC' })

/** Courbe du CO₂ économisé, calculée à partir des points renvoyés par l'API. */
function Co2Chart({ evolution }: { evolution: UserStats['evolution'] }) {
  const W = 318
  const H = 140
  const top = 14
  const bottom = 128
  const pts = evolution.points.map((p) => ({ t: new Date(p.date).getTime(), kg: p.kg }))
  if (pts.length < 2) return null
  const t0 = pts[0].t
  const t1 = pts[pts.length - 1].t
  const kgMax = Math.max(...pts.map((p) => p.kg))
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * W
  const y = (kg: number) => bottom - (kg / (kgMax || 1)) * (bottom - top)
  const xy = pts.map((p) => [x(p.t), y(p.kg)] as const)
  // Catmull-Rom → Bézier pour une courbe lisse passant par chaque point
  let line = `M${xy[0][0]} ${xy[0][1]}`
  for (let i = 0; i < xy.length - 1; i++) {
    const [p0, p1, p2, p3] = [xy[i - 1] ?? xy[i], xy[i], xy[i + 1], xy[i + 2] ?? xy[i + 1]]
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    line += ` C ${c1[0]} ${c1[1]}, ${c2[0]} ${c2[1]}, ${p2[0]} ${p2[1]}`
  }
  // graduations : le 1er de chaque mois couvert
  const ticks: Date[] = []
  const first = new Date(t0)
  for (let d = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1)); d.getTime() <= t1; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    if (d.getTime() >= t0) ticks.push(d)
  }
  const milestone = evolution.milestone && { ...evolution.milestone, date: new Date(evolution.milestone.date) }
  const m = milestone && pts.find((p) => p.t === milestone.date.getTime())
  const label = `Évolution du CO₂ économisé du ${dayMonth(new Date(t0))} au ${dayMonth(new Date(t1))}${milestone ? `, rang ${milestone.label} atteint le ${dayMonth(milestone.date)}` : ''}`

  return (
    <>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={label}>
        <g stroke="#E3E6EB">
          <path d={`M0 20H${W}M0 70H${W}M0 120H${W}`} />
        </g>
        <path d={`${line} L${W} ${H} L0 ${H} Z`} fill="#2448C9" opacity=".08" />
        <path d={line} stroke="#2448C9" strokeWidth="3" fill="none" strokeLinecap="round" />
        {m && (
          <>
            <path d={`M${x(m.t)} ${y(m.kg)} V${H} M0 ${y(m.kg)} H${x(m.t)}`} stroke="#5B6475" strokeWidth="1.5" strokeDasharray="4 4" />
            <circle cx={x(m.t)} cy={y(m.kg)} r="6" fill="#fff" stroke="#2448C9" strokeWidth="3" />
          </>
        )}
      </svg>
      {milestone && (
        <span className="w-fit rounded-lg border bg-background px-2 py-1 text-[11px] text-muted-foreground">
          {milestone.label} atteint · {shortDate(milestone.date)}
        </span>
      )}
      <div className="flex justify-between text-[11px] text-muted-foreground">
        {ticks.map((d) => (
          <span key={d.getTime()}>{dayMonth(d)}</span>
        ))}
      </div>
    </>
  )
}

/* G1 · Mon rang */
export function Compte() {
  const navigate = useNavigate()
  const { pseudo, co2BonusKg, reset } = useStore()
  const stats = useQuery('me/stats', api.stats)
  const st = stats.data
  const totalCo2Kg = st ? Math.round((st.co2Kg + co2BonusKg) * 10) / 10 : 0
  const remainingKg = st ? Math.max(0, Math.round((st.level.remainingKg - co2BonusKg) * 10) / 10) : 0
  const progress = st ? Math.min(100, Math.round(st.level.progress + (co2BonusKg / Math.max(st.level.remainingKg, 1)) * (100 - st.level.progress))) : 0
  return (
    <Screen>
      <div className="flex items-center gap-3">
        <span className="grid size-12 place-items-center rounded-full bg-secondary text-xl font-bold text-primary">{pseudo[0]?.toUpperCase()}</span>
        <div className="flex-1">
          <h1 className="text-xl font-bold">{pseudo}</h1>
          <p className="flex items-center gap-1 text-[13px] text-muted-foreground">
            <Smartphone className="size-3.5" /> Profil enregistré sur cet appareil
          </p>
        </div>
      </div>

      <QueryState queries={[stats]} />
      {st && (
        <>
          <BlurFade>
            <section className="flex flex-col gap-2.5 rounded-[20px] bg-gradient-to-br from-[#2448C9] to-[#5C80F2] p-5 text-white">
              <div className="flex items-center gap-3">
                <span className="grid size-12 place-items-center rounded-full bg-white/20">
                  <Medal className="size-6" />
                </span>
                <div>
                  <p className="text-[13px] text-white/85">Mon rang</p>
                  <SparklesText className="text-[28px] font-bold text-white" sparklesCount={6} colors={{ first: '#F5C518', second: '#FFFFFF' }}>
                    {st.level.name}
                  </SparklesText>
                </div>
              </div>
              <Progress value={progress} className="h-2 bg-white/25 [&>*]:bg-white" aria-label={`Progression vers ${st.level.next}`} />
              <p className="text-[13px] text-white/90">
                Encore {remainingKg.toLocaleString('fr-FR')} kg de CO₂ économisés pour passer {st.level.next}
              </p>
            </section>
          </BlurFade>

          <BlurFade delay={0.08}>
            <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
              <div className="flex items-center gap-2">
                <Leaf className="size-5 text-success" />
                <h2 className="flex-1 text-[15px] font-semibold">CO₂ économisé</h2>
                <button type="button" onClick={() => navigate('/compte/classement')} className="flex items-center gap-0.5 text-[13px] font-semibold text-primary">
                  Classement <ChevronRight className="size-4" />
                </button>
              </div>
              <div className="flex items-end gap-4">
                <span className="text-[28px] leading-none font-bold">
                  <NumberTicker value={Math.round(totalCo2Kg)} /> kg
                </span>
                <span className="text-[13px] font-semibold">
                  <span className="block text-muted-foreground">
                    {st.ranking.city} #{st.ranking.position}
                  </span>
                  <span className="block text-success">Top {st.ranking.topPercent} %</span>
                </span>
              </div>
              <Co2Chart evolution={st.evolution} />
            </section>
          </BlurFade>
        </>
      )}

      <button type="button" onClick={() => navigate('/compte/historique')} className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3.5 text-left">
        <span className="grid size-9 place-items-center rounded-[10px] bg-secondary text-primary">
          <History className="size-[18px]" />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-semibold">Historique complet</span>
          <span className="block text-[13px] text-muted-foreground">Trajets, sorties, activités, signalements</span>
        </span>
        <ChevronRight className="size-5 text-muted-foreground/60" />
      </button>

      <button
        type="button"
        onClick={() => {
          reset()
          navigate('/')
        }}
        className="flex items-center justify-center gap-2 py-2 text-[13px] font-semibold text-muted-foreground"
      >
        <RotateCcw className="size-4" /> Réinitialiser la démo
      </button>
    </Screen>
  )
}

/* G2 · Classement global */
export function Classement() {
  const { pseudo, co2BonusKg } = useStore()
  const board = useQuery('leaderboard', api.leaderboard)
  const entries = (board.data?.entries ?? []).map((e) => (e.me ? { ...e, kg: Math.round((e.kg + co2BonusKg) * 10) / 10 } : e))
  const podium = [entries[1], entries[0], entries[2]].filter(Boolean)
  return (
    <Screen>
      <TopBar title="Classement global" sub={board.data ? `CO₂ économisé · ${board.data.scope}` : 'CO₂ économisé'} />
      <QueryState queries={[board]} />
      <div className="flex items-end justify-center gap-3 pt-2">
        {podium.map((p) => {
          const first = p.rank === 1
          return (
            <BlurFade key={p.rank} delay={first ? 0.15 : 0.05} className="flex flex-1 flex-col items-center gap-1.5">
              {first && <Crown className="size-6 fill-[#F5C518] text-[#C99A00]" />}
              <span
                className={cn(
                  'grid place-items-center rounded-full border-2 font-semibold',
                  first ? 'size-[92px] border-primary bg-primary text-[17px] text-white' : 'size-[72px] bg-secondary text-[13px] text-primary',
                )}
              >
                <span>
                  <NumberTicker value={p.kg} className={first ? 'text-white' : 'text-primary'} /> kg
                </span>
              </span>
              <span className="text-[13px] font-semibold">
                {p.rank}. {p.name}
              </span>
            </BlurFade>
          )
        })}
      </div>
      <ListCard className="px-2">
        {entries.slice(3).map((p, i, arr) => (
          <div key={p.rank}>
            {i > 0 && p.rank - arr[i - 1].rank > 1 && <p className="px-2 py-1 text-muted-foreground">…</p>}
            <div className={cn('flex items-center gap-3 rounded-xl px-2 py-2.5', p.me && 'bg-secondary')}>
              <span className={cn('w-8 text-center text-[13px] font-semibold', p.me ? 'text-primary' : 'text-muted-foreground')}>{p.rank}</span>
              <span className={cn('grid size-8 place-items-center rounded-full text-[13px] font-semibold', p.me ? 'bg-primary text-white' : 'bg-muted text-muted-foreground')}>
                {(p.me ? pseudo : p.name)[0]}
              </span>
              <span className={cn('flex-1 text-[15px]', p.me && 'font-semibold text-primary')}>{p.me ? `Moi (${pseudo})` : p.name}</span>
              <span className={cn('text-[15px] font-semibold', p.me && 'text-primary')}>{p.kg} kg</span>
            </div>
          </div>
        ))}
      </ListCard>
      <p className="text-[13px] text-muted-foreground">
        <KeyRound className="mr-1 inline size-3.5" />
        Pas de compte ni de mot de passe : votre pseudo et une clé secrète sont stockés sur l’appareil.
      </p>
    </Screen>
  )
}

const KIND_ICON: Record<HistoryKind, LucideIcon> = { trajet: Route, sortie: Dices, activité: Dices, signalement: TriangleAlert }
const FILTERS: { label: string; kinds: HistoryKind[] }[] = [
  { label: 'Tout', kinds: ['trajet', 'sortie', 'activité', 'signalement'] },
  { label: 'Trajets', kinds: ['trajet'] },
  { label: 'Activités', kinds: ['activité', 'sortie'] },
  { label: 'Signalements', kinds: ['signalement'] },
]

/* G3 · Historique complet */
export function Historique() {
  const { history } = useStore()
  const [filter, setFilter] = useState(FILTERS[0])
  const [q, setQ] = useState('')
  const items = history.filter((h) => filter.kinds.includes(h.kind) && `${h.title} ${h.sub}`.toLowerCase().includes(q.toLowerCase()))
  const days = [...new Set(items.map((h) => h.day))]
  return (
    <Screen>
      <TopBar title="Historique" sub="Trajets, activités, sorties et signalements" />
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        {FILTERS.map((f) => (
          <ChipButton key={f.label} selected={filter.label === f.label} onClick={() => setFilter(f)}>
            {f.label}
          </ChipButton>
        ))}
      </div>
      <label className="flex h-12 items-center gap-2.5 rounded-xl border bg-card px-3.5">
        <Search className="size-5 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher dans l’historique" className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
      </label>
      {days.map((d) => (
        <section key={d} className="flex flex-col gap-2">
          <h2 className="text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{d}</h2>
          <ListCard>
            {items
              .filter((h) => h.day === d)
              .map((h) => {
                const Icon = KIND_ICON[h.kind]
                return (
                  <div key={h.id} className="flex items-center gap-3 py-2.5">
                    <span className={cn('grid size-[34px] shrink-0 place-items-center rounded-[10px]', h.kind === 'signalement' ? 'bg-warning-soft text-warning' : 'bg-secondary text-primary')}>
                      <Icon className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold">{h.title}</span>
                      <span className="block text-[13px] text-muted-foreground">{h.sub}</span>
                    </span>
                    <span className="text-[13px] font-semibold text-muted-foreground">{h.time}</span>
                  </div>
                )
              })}
          </ListCard>
        </section>
      ))}
      {items.length === 0 && <p className="text-[13px] text-muted-foreground">Rien dans l’historique pour ce filtre.</p>}
    </Screen>
  )
}

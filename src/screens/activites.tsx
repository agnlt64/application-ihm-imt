import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import confetti from 'canvas-confetti'
import { toast } from 'sonner'
import { Check, ChevronRight, CircleMinus, Dices, Footprints, GripVertical, History, Hourglass, Leaf, Pencil, Plus, RefreshCw, Search, Funnel, X, Bus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Slider } from '@/components/ui/slider'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { BlurFade } from '@/components/ui/blur-fade'
import { BorderBeam } from '@/components/ui/border-beam'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import { PulsatingButton } from '@/components/ui/pulsating-button'
import { CategoryTag, CategoryTile, ChipButton, LineBadge, ListCard, RoundButton, Row, Screen, SectionTitle, TopBar, bigButton } from '@/components/app/kit'
import { Wheel, targetRotation, useShortName } from '@/components/app/wheel'
import { QueryState } from '@/components/app/query-state'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { useData } from '@/api/data-provider'
import { useQuery } from '@/api/use-query'
import type { Activity, Category } from '@/api/types'
import { cn } from '@/lib/utils'

const km = (n: number) => `${n.toLocaleString('fr-FR')} km`
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}

/** Accès à une activité par son id (les ids viennent de l'état local, issu de l'API). */
function useActivity() {
  const { activityById } = useData()
  return (id: string) => activityById(id)!
}

function SpinsLeft({ left, onClick }: { left: number; onClick?: () => void }) {
  const { dailySpins } = useData().config
  return (
    <button type="button" onClick={onClick} className="mx-auto flex items-center gap-2 text-[13px] font-semibold text-muted-foreground">
      <span className="flex gap-1" aria-hidden>
        {Array.from({ length: dailySpins }, (_, i) => (
          <span key={i} className={cn('size-2 rounded-full', i < left ? 'bg-primary' : 'bg-border')} />
        ))}
      </span>
      {left > 0 ? `${left} tirage${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''} sur ${dailySpins} aujourd’hui` : '0 tirage restant aujourd’hui'}
    </button>
  )
}

/* F1 + F3 · Activités : nouvel affichage, recherche, catégories, filtres */
export function Activites() {
  const navigate = useNavigate()
  const { spinsLeft, activityFilters, maxDistance, setActivityFilters, addHistory } = useStore()
  const { activities, categories, categoryStyle, config } = useData()
  const filterOptions = useQuery('activities/filters', api.activityFilters)
  const range = config.activityDistance
  const [cat, setCat] = useState<Category | 'Toutes'>('Toutes')
  const [filterOpen, setFilterOpen] = useState(false)
  const [draft, setDraft] = useState({ filters: activityFilters, distance: maxDistance })

  const list = activities.filter((a) => (cat === 'Toutes' || a.category === cat) && a.distanceKm <= Math.max(maxDistance, range.min))
  const near = [...list].sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 4)

  const go = (a: Activity) => {
    addHistory({ kind: 'activité', title: a.name, sub: `Activité · ${a.address}` })
    navigate('/trajet')
  }

  return (
    <Screen>
      <div className="flex items-center gap-2">
        <h1 className="flex-1 text-[28px] font-bold tracking-tight">Activités</h1>
        <RoundButton aria-label="Historique" onClick={() => navigate('/compte/historique')}>
          <History className="size-5" />
        </RoundButton>
      </div>
      <button type="button" onClick={() => navigate('/activites/recherche')} className="flex h-12 items-center gap-2.5 rounded-xl border bg-card px-3.5 text-[15px] text-muted-foreground">
        <Search className="size-5" />
        Rechercher une activité, un lieu…
      </button>
      <button type="button" onClick={() => navigate('/activites/roue')} className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-primary px-3.5 py-3 text-left text-white">
        <span className="grid size-10 place-items-center rounded-xl bg-white/20">
          <Dices className="size-[22px]" />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-semibold">Composer une sortie avec la roue</span>
          <span className="block text-[13px] text-white/85">
            {spinsLeft} tirage{spinsLeft > 1 ? 's' : ''} restant{spinsLeft > 1 ? 's' : ''} aujourd’hui
          </span>
        </span>
        <ChevronRight className="size-5" />
        <BorderBeam size={80} duration={6} colorFrom="#ffffff" colorTo="#F5C518" borderWidth={2} />
      </button>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
        <RoundButton
          aria-label="Filtres"
          className="size-9"
          onClick={() => {
            setDraft({ filters: activityFilters, distance: maxDistance })
            setFilterOpen(true)
          }}
        >
          <Funnel className="size-4" />
        </RoundButton>
        {(['Toutes', ...categories.map((c) => c.name)] as (Category | 'Toutes')[]).map((c) => (
          <ChipButton key={c} selected={cat === c} onClick={() => setCat(c)}>
            {c}
          </ChipButton>
        ))}
      </div>

      <SectionTitle action={<span className="text-[13px] font-semibold text-primary">{list.length} activités</span>}>Près de vous</SectionTitle>
      <div className="no-scrollbar -mx-5 flex snap-x gap-3 overflow-x-auto px-5">
        {near.map((a, i) => {
          const s = categoryStyle(a.category)
          return (
            <BlurFade key={a.id} delay={i * 0.06} direction="left" className="snap-start">
              <button type="button" onClick={() => go(a)} className="flex w-[210px] flex-col overflow-hidden rounded-2xl border bg-card text-left active:scale-[0.98]">
                <span className="grid h-[72px] place-items-center" style={{ background: s.bg }}>
                  <CategoryTile category={a.category} icon={a.icon} size={56} />
                </span>
                <span className="flex flex-col gap-1 px-3 py-2.5">
                  <span className="truncate text-[15px] font-semibold">{a.name}</span>
                  <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    <CategoryTag category={a.category} /> {km(a.distanceKm)}
                  </span>
                  <span className="text-[13px] text-muted-foreground">{a.travel}</span>
                </span>
              </button>
            </BlurFade>
          )
        })}
      </div>

      <SectionTitle>Toutes les activités</SectionTitle>
      <ListCard>
        {list.map((a) => (
          <Row
            key={a.id}
            onClick={() => go(a)}
            leading={<CategoryTile category={a.category} icon={a.icon} />}
            title={<span className="font-semibold">{a.name}</span>}
            sub={`${a.category} · ${a.address}`}
            trailing={<span className="text-[13px] font-semibold text-muted-foreground">{km(a.distanceKm)}</span>}
          />
        ))}
        {list.length === 0 && <p className="py-4 text-[13px] text-muted-foreground">Aucune activité dans ce rayon. Augmentez la distance dans les filtres.</p>}
      </ListCard>

      <Drawer open={filterOpen} onOpenChange={setFilterOpen}>
        <DrawerContent className="mx-auto max-w-[430px]">
          <DrawerHeader className="text-left">
            <DrawerTitle className="text-[17px]">Vos envies du moment ?</DrawerTitle>
            <DrawerDescription>Les propositions et la roue en tiennent compte.</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col px-5 pb-[max(env(safe-area-inset-bottom),20px)]">
            <QueryState queries={[filterOptions]} />
            {filterOptions.data?.map((f) => (
              <label key={f} className="flex items-center gap-3 py-2 text-[15px]">
                <Checkbox className="size-5" checked={draft.filters.includes(f)} onCheckedChange={(c) => setDraft((d) => ({ ...d, filters: c ? [...d.filters, f] : d.filters.filter((x) => x !== f) }))} />
                {f}
              </label>
            ))}
            <div className="mt-3 flex justify-between text-[13px] font-semibold">
              <span className="text-muted-foreground">Distance maximale</span>
              <span className="text-primary">{km(draft.distance)}</span>
            </div>
            <Slider className="my-4" min={range.min} max={range.max} step={range.step} value={[draft.distance]} onValueChange={([v]) => setDraft((d) => ({ ...d, distance: v }))} aria-label="Distance maximale" />
            <div className="mb-4 flex justify-between text-[11px] text-muted-foreground">
              <span>{km(range.min)}</span>
              <span>pas de {km(range.step)}</span>
              <span>{km(range.max)}</span>
            </div>
            <Button
              className={bigButton}
              onClick={() => {
                setActivityFilters(draft.filters, draft.distance)
                setFilterOpen(false)
              }}
            >
              Valider
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </Screen>
  )
}

/* F2 · Recherche d'activité avec historique */
export function RechercheActivite() {
  const navigate = useNavigate()
  const { activitySearches, rememberSearch, forgetSearch, addHistory } = useStore()
  const { activities, categories } = useData()
  const [q, setQ] = useState('')
  const results = q.trim()
    ? activities.filter((a) => `${a.name} ${a.category} ${a.address} ${a.tags.join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()))
    : []
  const open = (a: Activity) => {
    rememberSearch(q.trim() || a.name)
    addHistory({ kind: 'activité', title: a.name, sub: `Activité · ${a.address}` })
    navigate('/trajet')
  }

  return (
    <Screen>
      <div className="flex items-center gap-2.5">
        <RoundButton aria-label="Retour" onClick={() => navigate(-1)}>
          <ChevronRight className="size-5 rotate-180" />
        </RoundButton>
        <label className="flex h-12 flex-1 items-center gap-2.5 rounded-xl border-2 border-primary bg-card px-3.5">
          <Search className="size-5 text-primary" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && q.trim() && rememberSearch(q.trim())}
            placeholder="Rechercher une activité, un lieu…"
            className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
          />
          {q && (
            <button type="button" aria-label="Effacer" onClick={() => setQ('')}>
              <X className="size-4 text-muted-foreground" />
            </button>
          )}
        </label>
      </div>

      {q.trim() ? (
        <>
          <SectionTitle>
            {results.length} résultat{results.length > 1 ? 's' : ''}
          </SectionTitle>
          <ListCard>
            {results.map((a) => (
              <Row
                key={a.id}
                onClick={() => open(a)}
                leading={<CategoryTile category={a.category} icon={a.icon} />}
                title={<span className="font-semibold">{a.name}</span>}
                sub={`${a.category} · ${a.travel}`}
                trailing={<span className="text-[13px] font-semibold text-muted-foreground">{km(a.distanceKm)}</span>}
              />
            ))}
            {results.length === 0 && <p className="py-4 text-[13px] text-muted-foreground">Aucune activité trouvée pour « {q} ».</p>}
          </ListCard>
        </>
      ) : (
        <>
          <SectionTitle
            action={
              activitySearches.length > 0 && (
                <button type="button" onClick={() => forgetSearch()} className="text-[13px] font-semibold text-primary">
                  Effacer
                </button>
              )
            }
          >
            Recherches récentes
          </SectionTitle>
          {activitySearches.length ? (
            <ListCard>
              {activitySearches.map((s) => (
                <Row
                  key={s}
                  onClick={() => setQ(s)}
                  leading={<History className="size-5 text-muted-foreground" />}
                  title={s}
                  trailing={
                    <span
                      role="button"
                      tabIndex={0}
                      aria-label={`Supprimer « ${s} » de l’historique`}
                      onClick={(e) => {
                        e.stopPropagation()
                        forgetSearch(s)
                      }}
                    >
                      <X className="size-[18px] text-muted-foreground/70" />
                    </span>
                  }
                />
              ))}
            </ListCard>
          ) : (
            <p className="text-[13px] text-muted-foreground">Pas encore de recherche.</p>
          )}
          <SectionTitle>Catégories</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c.name} type="button" onClick={() => setQ(c.name)} className="rounded-full px-3 py-1.5 text-[13px] font-semibold" style={{ background: c.bg, color: c.fg }}>
                {c.name}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-muted-foreground">Les recherches sont gardées uniquement sur votre téléphone.</p>
        </>
      )}
    </Screen>
  )
}

/* F4 + F5 + F8 · Roue : plusieurs tirages pour composer une sortie, limite quotidienne */
export function Roue() {
  const navigate = useNavigate()
  const { wheel, spinsLeft, draws, sortie, spin, resolveDraw, addToSortie } = useStore()
  const { dailySpins } = useData().config
  const byId = useActivity()
  const shortName = useShortName()
  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [showProposal, setShowProposal] = useState(false)
  const [showLimit, setShowLimit] = useState(false)

  const doSpin = () => {
    if (spinning) return
    if (spinsLeft <= 0) return setShowLimit(true)
    const id = spin()
    if (!id) return
    setPicked(id)
    setSpinning(true)
    setRotation((r) => targetRotation(r, wheel.indexOf(id), wheel.length))
  }

  const lastDraws = draws.filter((d) => d.status !== 'proposée')
  const recentForLimit = [...new Set(draws.map((d) => d.activityId))].filter((id) => !sortie.includes(id)).slice(0, 2)

  return (
    <Screen>
      <TopBar
        title="Mystère"
        sub="Tournez plusieurs fois pour composer votre sortie"
        right={
          <Button variant="outline" className="h-9 rounded-full" onClick={() => navigate('/activites/roue/modifier')}>
            <Pencil className="size-4" /> Modifier
          </Button>
        }
      />
      <SpinsLeft left={spinsLeft} onClick={() => spinsLeft === 0 && setShowLimit(true)} />
      <Wheel
        ids={wheel}
        rotation={rotation}
        onDone={() => {
          if (spinning) {
            setSpinning(false)
            setShowProposal(true)
          }
        }}
      />
      <ShimmerButton background={spinsLeft > 0 ? '#2448C9' : '#98A2B3'} borderRadius="12px" className={cn(bigButton, 'text-white')} onClick={doSpin} disabled={spinning}>
        {spinning ? 'La roue tourne…' : spinsLeft > 0 ? 'Tourner la roue' : 'Plus de tirages aujourd’hui'}
      </ShimmerButton>

      <button type="button" onClick={() => navigate('/activites/sortie')} className="flex items-center gap-3 rounded-2xl bg-secondary px-3.5 py-3 text-left">
        <span className="flex flex-1 flex-col gap-1.5">
          <span className="text-[13px] font-semibold text-primary">
            Ma sortie · {sortie.length} étape{sortie.length > 1 ? 's' : ''}
          </span>
          <span className="flex flex-wrap gap-1.5">
            {sortie.map((id, i) => (
              <span key={id} className="flex items-center gap-1 rounded-lg bg-card px-2 py-1 text-[13px] font-semibold">
                {i + 1}. {shortName(id)}
              </span>
            ))}
            <span className="flex items-center gap-1 rounded-lg border border-dashed border-primary px-2 py-1 text-[13px] font-semibold text-primary">
              <Plus className="size-3.5" /> Étape {sortie.length + 1}
            </span>
          </span>
        </span>
        <ChevronRight className="size-5 text-primary" />
      </button>

      <section className="rounded-2xl border bg-card px-4 pt-3 pb-1">
        <h2 className="text-[13px] font-semibold text-muted-foreground">Derniers tirages</h2>
        {lastDraws.length === 0 && <p className="py-3 text-[13px] text-muted-foreground">Aucun tirage pour l’instant.</p>}
        <div className="flex flex-col">
          {lastDraws.slice(0, 4).map((d, i) => {
            const a = byId(d.activityId)
            return (
              <BlurFade key={d.activityId + d.at + i} delay={i * 0.05} className="flex items-center gap-2.5 py-2">
                <CategoryTile category={a.category} icon={a.icon} size={28} />
                <span className="flex-1">
                  <span className="block text-[15px]">{shortName(a.id)}</span>
                  <span className="block text-[13px] text-muted-foreground">
                    {d.status === 'ajoutée' ? 'Ajouté à la sortie' : 'Relancé'} · {d.at}
                  </span>
                </span>
                {d.status === 'ajoutée' ? <Check className="size-[18px] text-success" /> : <RefreshCw className="size-[18px] text-muted-foreground/60" />}
              </BlurFade>
            )
          })}
        </div>
      </section>

      {/* F5 · Proposition du tirage */}
      <Dialog
        open={showProposal && !!picked}
        onOpenChange={(o) => {
          if (!o && picked) {
            resolveDraw(picked, 'relancée')
            setShowProposal(false)
          }
        }}
      >
        <DialogContent showCloseButton={false} className="max-w-[340px] rounded-2xl text-center">
          {picked && (
            <div className="flex flex-col items-center gap-3">
              <CategoryTile category={byId(picked).category} icon={byId(picked).icon} size={64} round />
              <DialogDescription className="text-[13px] font-semibold">La roue propose</DialogDescription>
              <DialogTitle className="text-2xl font-bold">{shortName(picked)}</DialogTitle>
              <p className="text-[13px] text-muted-foreground">
                {byId(picked).address} · {byId(picked).travel}
              </p>
              <span className="rounded-lg bg-secondary px-2.5 py-1 text-[13px] font-semibold text-primary">Serait l’étape {sortie.length + 1} de votre sortie</span>
              <Button
                className={bigButton}
                onClick={() => {
                  resolveDraw(picked, 'ajoutée')
                  addToSortie(picked)
                  setShowProposal(false)
                  confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 }, colors: ['#2448C9', '#F5C518', '#E8EDFC'] })
                  toast.success(`${shortName(picked)} ajouté à votre sortie`)
                }}
              >
                Ajouter à ma sortie
              </Button>
              <Button
                variant="outline"
                className={`${bigButton} border-primary text-primary`}
                onClick={() => {
                  resolveDraw(picked, 'relancée')
                  setShowProposal(false)
                  if (spinsLeft > 0) setTimeout(doSpin, 250)
                  else setShowLimit(true)
                }}
              >
                {spinsLeft > 0 ? `Je relance · ${spinsLeft} tirage${spinsLeft > 1 ? 's' : ''} restant${spinsLeft > 1 ? 's' : ''}` : 'Je relance · plus de tirage'}
              </Button>
              <button
                type="button"
                className="text-[13px] font-semibold text-muted-foreground"
                onClick={() => {
                  resolveDraw(picked, 'relancée')
                  setShowProposal(false)
                }}
              >
                Terminer sans ajouter
              </button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* F8 · Limite de tirages atteinte */}
      <Dialog open={showLimit} onOpenChange={setShowLimit}>
        <DialogContent className="max-w-[340px] rounded-2xl text-center">
          <div className="flex flex-col items-center gap-3">
            <span className="grid size-16 place-items-center rounded-full bg-warning-soft text-warning">
              <Hourglass className="size-8" />
            </span>
            <DialogTitle className="text-[17px]">Plus de tirages pour aujourd’hui</DialogTitle>
            <DialogDescription className="text-[13px]">
              Vous avez utilisé vos {dailySpins} tirages. Ils reviennent demain à 6 h. En attendant, reprenez un de vos derniers tirages :
            </DialogDescription>
            <div className="flex w-full flex-col gap-2">
              {recentForLimit.map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    addToSortie(id)
                    toast.success(`${shortName(id)} ajouté à votre sortie`)
                  }}
                  className="flex items-center gap-2.5 rounded-xl bg-muted px-3 py-2 text-left"
                >
                  <CategoryTile category={byId(id).category} icon={byId(id).icon} size={28} />
                  <span className="flex-1 text-[15px] font-semibold">{shortName(id)}</span>
                  <span className="text-[13px] font-semibold text-primary">Ajouter</span>
                </button>
              ))}
            </div>
            <Button variant="outline" className={`${bigButton} border-primary text-primary`} onClick={() => navigate('/activites/sortie')}>
              Voir ma sortie
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Screen>
  )
}

/* F6 · Ma sortie */
export function MaSortie() {
  const navigate = useNavigate()
  const { sortie, removeFromSortie, launchSortie } = useStore()
  const { outing } = useData().config
  const byId = useActivity()
  const steps = sortie.map(byId)
  const start = toMinutes(outing.start)
  const slots = useMemo(() => {
    let t = start
    return steps.map((a, i) => {
      if (i > 0) t += outing.gapMinutes
      const from = t
      t += outing.durationByCategory[a.category] ?? outing.defaultDurationMinutes
      return { from, to: t }
    })
  }, [steps, start, outing])
  const fmt = (m: number) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`
  const total = slots.length ? slots[slots.length - 1].to - start + outing.returnMinutes : 0

  return (
    <Screen>
      <TopBar title="Ma sortie" sub={steps.length ? `Aujourd’hui · ${steps.length} étape${steps.length > 1 ? 's' : ''} · environ ${Math.floor(total / 60)} h ${String(total % 60).padStart(2, '0')}` : 'Aucune étape pour l’instant'} />
      {steps.length > 0 && (
        <div className="rounded-2xl border bg-card px-4 py-2">
          <div className="flex items-center gap-3 py-2">
            <span className="w-10 text-[13px] font-semibold">{outing.departure}</span>
            <span className="grid size-9 place-items-center rounded-full bg-secondary">
              <span className="size-2.5 rounded-full bg-primary" />
            </span>
            <span className="text-[15px] font-semibold">Départ · Ma position</span>
          </div>
          {steps.map((a, i) => (
            <div key={a.id}>
              <div className="flex items-center gap-2 py-1.5 pl-[66px] text-[13px] text-muted-foreground">
                <span className="h-5 w-[3px] rounded-full bg-border" />
                {i === 0 ? (
                  <>
                    <Bus className="size-4" /> <LineBadge code={outing.firstLeg.line} /> {outing.firstLeg.minutes} min
                  </>
                ) : (
                  <>
                    <Footprints className="size-4" /> {outing.walkBetweenMinutes} min à pied
                  </>
                )}
              </div>
              <div className="flex items-center gap-3 py-2">
                <span className="w-10 text-[13px] font-semibold">{fmt(slots[i].from)}</span>
                <CategoryTile category={a.category} icon={a.icon} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold">{a.name}</span>
                  <span className="block text-[13px] text-muted-foreground">
                    {fmt(slots[i].from)} – {fmt(slots[i].to)}
                  </span>
                </span>
                <GripVertical className="size-[18px] text-muted-foreground/60" aria-hidden />
                <button type="button" aria-label={`Retirer ${a.name}`} onClick={() => removeFromSortie(a.id)}>
                  <X className="size-[18px] text-muted-foreground" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <button type="button" onClick={() => navigate('/activites/roue')} className="flex h-12 items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-primary text-[15px] font-semibold text-primary">
        <Dices className="size-5" /> Ajouter une étape · tourner la roue
      </button>
      {steps.length > 0 && (
        <>
          <div className="flex items-center gap-2 rounded-xl bg-success-soft px-3.5 py-2.5 text-[13px] font-semibold text-success">
            <Leaf className="size-[18px]" /> {steps.length} trajet{steps.length > 1 ? 's' : ''} en transport : environ {(steps.length * outing.co2PerTripKg).toLocaleString('fr-FR')} kg de CO₂ économisé
          </div>
          <PulsatingButton
            pulseColor="#2448C9"
            className={cn(bigButton, 'bg-primary text-white')}
            onClick={() => {
              launchSortie()
              navigate('/trajet')
            }}
          >
            Lancer l’itinéraire de la sortie
          </PulsatingButton>
        </>
      )}
    </Screen>
  )
}

/* F7 · Modifier la roue */
export function ModifierRoue() {
  const navigate = useNavigate()
  const { wheel, setWheel } = useStore()
  const { activities, config } = useData()
  const limits = config.wheel
  const byId = useActivity()
  const shortName = useShortName()
  const [ids, setIds] = useState(wheel)
  const [q, setQ] = useState('')
  const available = activities.filter((a) => !ids.includes(a.id))
  const matches = q.trim() ? available.filter((a) => a.name.toLowerCase().includes(q.toLowerCase())) : []
  const add = (id: string) => {
    if (ids.length >= limits.max) return toast.error(`${limits.max} activités maximum dans la roue`)
    setIds((x) => [...x, id])
    setQ('')
  }

  return (
    <Screen>
      <TopBar title="Modifier la roue" sub={`${ids.length} activités · de ${limits.min} à ${limits.max} possibles`} />
      <div className="relative">
        <label className="flex h-12 items-center gap-2.5 rounded-xl border bg-card px-3.5">
          <Search className="size-5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ajouter une activité…" className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
        </label>
        {matches.length > 0 && (
          <div className="absolute inset-x-0 top-14 z-10 rounded-xl border bg-card px-3 shadow-lg">
            {matches.map((a) => (
              <Row key={a.id} onClick={() => add(a.id)} leading={<CategoryTile category={a.category} icon={a.icon} size={28} />} title={a.name} trailing={<Plus className="size-5 text-primary" />} />
            ))}
          </div>
        )}
      </div>
      {available.length > 0 && (
        <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5">
          {available.map((a) => (
            <ChipButton key={a.id} onClick={() => add(a.id)}>
              <Plus className="size-3.5" /> {shortName(a.id)}
            </ChipButton>
          ))}
        </div>
      )}
      <ListCard>
        {ids.map((id) => {
          const a = byId(id)
          return (
            <Row
              key={id}
              className="py-2"
              leading={
                <span className="flex items-center gap-2">
                  <GripVertical className="size-4 text-muted-foreground/60" aria-hidden />
                  <CategoryTile category={a.category} icon={a.icon} size={30} />
                </span>
              }
              title={shortName(id)}
              trailing={
                <button type="button" disabled={ids.length <= limits.min} aria-label={`Retirer ${shortName(id)} de la roue`} onClick={() => setIds((x) => x.filter((y) => y !== id))} className="disabled:opacity-30">
                  <CircleMinus className="size-[22px] text-destructive" />
                </button>
              }
            />
          )
        })}
      </ListCard>
      <Button
        className={bigButton}
        onClick={() => {
          setWheel(ids)
          toast.success('Roue enregistrée')
          navigate(-1)
        }}
      >
        Enregistrer la roue
      </Button>
    </Screen>
  )
}

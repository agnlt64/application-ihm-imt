import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import confetti from 'canvas-confetti'
import { toast } from 'sonner'
import {
  ArrowDown,
  ArrowUp,
  Bus,
  Check,
  ChevronRight,
  CircleMinus,
  Clock,
  CloudSun,
  Dices,
  Footprints,
  Funnel,
  History,
  Home,
  Hourglass,
  Leaf,
  List,
  Map as MapIcon,
  MapPin,
  Minus,
  Pencil,
  Plus,
  RefreshCw,
  Route,
  Search,
  Share2,
  Sparkles,
  Tag,
  TramFront,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Slider } from '@/components/ui/slider'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { BlurFade } from '@/components/ui/blur-fade'
import { BorderBeam } from '@/components/ui/border-beam'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import { PulsatingButton } from '@/components/ui/pulsating-button'
import { Callout, CategoryTag, CategoryTile, categoryColors, ChipButton, LineBadge, ListCard, RoundButton, Row, Screen, SectionTitle, TopBar, bigButton } from '@/components/app/kit'
import { MapView } from '@/components/app/map-view'
import { Wheel, targetRotation, useShortName } from '@/components/app/wheel'
import { QueryState } from '@/components/app/query-state'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { useData } from '@/api/data-provider'
import { useQuery } from '@/api/use-query'
import type { Activity, Category } from '@/api/types'
import {
  INCLUDE_DONE_FILTER,
  activeFilterCount,
  activityCo2SavedKg,
  estimateLeg,
  filterActivities,
  optimizeOutingOrder,
} from '@/lib/activities'
import { hm } from '@/lib/format'
import { toastUndo } from '@/lib/undo'
import { cn } from '@/lib/utils'

const km = (n: number) => `${n.toLocaleString('fr-FR')} km`
const co2Kg = (n: number) => `${n.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`
const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number)
  return (Number.isFinite(h) ? h : 14) * 60 + (Number.isFinite(m) ? m : 0)
}
const fmtTime = (minutes: number) => {
  const norm = ((minutes % 1440) + 1440) % 1440
  return `${String(Math.floor(norm / 60)).padStart(2, '0')}:${String(norm % 60).padStart(2, '0')}`
}

/** Accès sécurisé à une activité par son id (évite un crash si un id local n'existe plus dans l'API). */
function useSafeActivity() {
  const { activityById } = useData()
  return (id: string): Activity | undefined => activityById(id)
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

/** Fiche détaillée d'une activité avant de lancer le trajet ou de l'ajouter à la sortie. */
function ActivityDetailDrawer({
  activity,
  onClose,
  onGo,
}: {
  activity: Activity | null
  onClose: () => void
  onGo: (a: Activity) => void
}) {
  const { sortie, addToSortie, removeFromSortie } = useStore()
  const inSortie = activity ? sortie.includes(activity.id) : false
  const savedKg = activity ? activityCo2SavedKg(activity) : 0

  return (
    <Drawer open={!!activity} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="mx-auto max-w-[430px]">
        {activity && (
          <>
            <DrawerHeader className="text-left">
              <div className="flex items-start gap-3">
                <CategoryTile category={activity.category} icon={activity.icon} size={48} />
                <div className="min-w-0 flex-1">
                  <DrawerTitle className="text-[19px] leading-snug">{activity.name}</DrawerTitle>
                  <DrawerDescription className="mt-0.5 flex flex-wrap items-center gap-1.5">
                    <CategoryTag category={activity.category} />
                    <span>· {km(activity.distanceKm)}</span>
                    <span>· {activity.travel}</span>
                  </DrawerDescription>
                </div>
              </div>
            </DrawerHeader>
            <div className="flex flex-col gap-3.5 px-5 pb-[max(env(safe-area-inset-bottom),20px)]">
              {activity.description && <p className="text-[14px] leading-relaxed text-foreground">{activity.description}</p>}

              <div className="grid grid-cols-2 gap-2 text-[13px]">
                <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2">
                  <MapPin className="size-4 shrink-0 text-primary" />
                  <span className="truncate">{activity.address}</span>
                </div>
                {activity.openingHours && (
                  <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2">
                    <Clock className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{activity.openingHours}</span>
                  </div>
                )}
                {activity.priceLabel && (
                  <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2">
                    <Tag className="size-4 shrink-0 text-primary" />
                    <span className="truncate">{activity.priceLabel}</span>
                  </div>
                )}
                {typeof activity.indoor === 'boolean' && (
                  <div className="flex items-center gap-2 rounded-xl bg-muted px-3 py-2">
                    {activity.indoor ? <Home className="size-4 shrink-0 text-primary" /> : <CloudSun className="size-4 shrink-0 text-primary" />}
                    <span>{activity.indoor ? 'En intérieur' : 'En extérieur'}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 rounded-xl bg-success-soft px-4 py-2.5 text-[13px] font-semibold text-success">
                <Leaf className="size-[18px] shrink-0" />
                <span>
                  Environ {co2Kg(savedKg)} de CO₂ économisés en transport (vs voiture)
                </span>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <Button
                  className={bigButton}
                  onClick={() => {
                    onClose()
                    onGo(activity)
                  }}
                >
                  <Route className="size-5" /> Y aller maintenant
                </Button>
                <Button
                  variant="outline"
                  className={cn(bigButton, 'border-primary text-primary')}
                  onClick={() => {
                    if (inSortie) {
                      removeFromSortie(activity.id)
                      toast(`${activity.shortName} retiré de votre sortie`)
                    } else {
                      addToSortie(activity.id)
                      toast.success(`${activity.shortName} ajouté à votre sortie`)
                    }
                  }}
                >
                  {inSortie ? (
                    <>
                      <Check className="size-5" /> Dans ma sortie (retirer)
                    </>
                  ) : (
                    <>
                      <Plus className="size-5" /> Ajouter à ma sortie
                    </>
                  )}
                </Button>
              </div>
            </div>
          </>
        )}
      </DrawerContent>
    </Drawer>
  )
}

/* F1 + F3 · Activités : liste/carte, recherche, catégories, filtres actifs, fiche détail */
export function Activites() {
  const navigate = useNavigate()
  const { spinsLeft, activityFilters, maxDistance, setActivityFilters, addHistory, addCo2Saved, sortie, addToSortie, removeFromSortie, history } = useStore()
  const { activities, categories, categoryStyle, config, userDefaults } = useData()
  const filterOptions = useQuery('activities/filters', api.activityFilters)
  const position = useQuery('me/position', api.position)
  const range = config.activityDistance

  const [cat, setCat] = useState<Category | 'Toutes'>('Toutes')
  const [viewMode, setViewMode] = useState<'liste' | 'carte'>('liste')
  const [filterOpen, setFilterOpen] = useState(false)
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)
  const [draft, setDraft] = useState({ filters: activityFilters, distance: maxDistance })

  const list = useMemo(
    () =>
      filterActivities(activities, {
        category: cat,
        activityFilters,
        maxDistance,
        minDistance: range.min,
        history,
      }),
    [activities, cat, activityFilters, maxDistance, range.min, history],
  )
  const near = useMemo(() => [...list].sort((a, b) => a.distanceKm - b.distanceKm).slice(0, 4), [list])
  const filtersCount = activeFilterCount(activityFilters, maxDistance, userDefaults.maxDistance)

  const go = (a: Activity) => {
    const saved = activityCo2SavedKg(a)
    addHistory({ kind: 'activité', title: a.name, sub: `Activité · ${a.address} · ${co2Kg(saved)} CO₂ économisés` })
    addCo2Saved(saved)
    navigate(`/itineraire/resultats?to=${encodeURIComponent(a.name)}`)
  }

  const toggleSortie = (a: Activity) => {
    if (sortie.includes(a.id)) {
      removeFromSortie(a.id)
      toast(`${a.shortName} retiré de votre sortie`)
    } else {
      addToSortie(a.id)
      toast.success(`${a.shortName} ajouté à votre sortie`)
    }
  }

  const resetFilters = () => {
    setCat('Toutes')
    setActivityFilters([INCLUDE_DONE_FILTER], range.max)
    setDraft({ filters: [INCLUDE_DONE_FILTER], distance: range.max })
  }

  return (
    <Screen>
      <div className="flex items-center gap-2">
        <h1 className="flex-1 text-[28px] font-bold tracking-tight">Activités</h1>
        <RoundButton
          aria-label={viewMode === 'liste' ? 'Afficher sur la carte' : 'Afficher en liste'}
          aria-pressed={viewMode === 'carte'}
          tone={viewMode === 'carte' ? 'primary' : 'surface'}
          onClick={() => setViewMode((m) => (m === 'liste' ? 'carte' : 'liste'))}
        >
          {viewMode === 'liste' ? <MapIcon className="size-5" /> : <List className="size-5" />}
        </RoundButton>
        <RoundButton aria-label="Historique" onClick={() => navigate('/compte/historique')}>
          <History className="size-5" />
        </RoundButton>
      </div>

      <button type="button" onClick={() => navigate('/activites/recherche')} className="flex h-12 items-center gap-2.5 rounded-xl border bg-card px-4 text-[15px] text-muted-foreground">
        <Search className="size-5" />
        Rechercher une activité, un lieu…
      </button>

      <button type="button" onClick={() => navigate('/activites/roue')} className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-primary px-4 py-3 text-left text-primary-foreground">
        <span className="grid size-10 place-items-center rounded-xl bg-primary-foreground/20">
          <Dices className="size-[22px]" />
        </span>
        <span className="flex-1">
          <span className="block text-[15px] font-semibold">Composer une sortie avec la roue</span>
          <span className="block text-[13px] text-primary-foreground/85">
            {spinsLeft} tirage{spinsLeft > 1 ? 's' : ''} restant{spinsLeft > 1 ? 's' : ''} aujourd’hui
            {sortie.length > 0 && ` · ${sortie.length} étape${sortie.length > 1 ? 's' : ''}`}
          </span>
        </span>
        <ChevronRight className="size-5" />
        <BorderBeam size={80} duration={6} colorFrom="#ffffff" colorTo="#F5C518" borderWidth={2} />
      </button>

      <div className="no-scrollbar -mx-5 -my-1.5 flex gap-2 overflow-x-auto px-5 py-1.5">
        <RoundButton
          aria-label="Filtres"
          tone={filtersCount > 0 ? 'soft' : 'surface'}
          className="relative size-9"
          onClick={() => {
            setDraft({ filters: activityFilters, distance: maxDistance })
            setFilterOpen(true)
          }}
        >
          <Funnel className="size-4" />
          {filtersCount > 0 && (
            <span className="absolute -top-1 -right-1 grid size-4 place-items-center rounded-full bg-primary text-[10px] font-bold text-primary-foreground">
              {filtersCount}
            </span>
          )}
        </RoundButton>
        {(['Toutes', ...categories.map((c) => c.name)] as (Category | 'Toutes')[]).map((c) => (
          <ChipButton key={c} selected={cat === c} onClick={() => setCat(c)}>
            {c}
          </ChipButton>
        ))}
      </div>

      {viewMode === 'carte' ? (
        <section className="flex flex-col gap-4">
          <SectionTitle action={<span className="text-[13px] font-semibold text-primary">{list.length} sur la carte</span>}>
            Carte des activités
          </SectionTitle>
          <div className="relative h-[380px] overflow-hidden rounded-2xl border bg-muted">
            {position.data ? (
              <MapView
                label="Carte des activités autour de vous"
                position={position.data.position}
                activities={list}
                onActivityClick={setSelectedActivity}
                bottomInset={12}
              />
            ) : (
              <div className="p-4">
                <QueryState queries={[position]} />
              </div>
            )}
          </div>
          <p className="text-[13px] text-muted-foreground">Touchez une activité sur la carte pour voir les détails, le CO₂ économisé ou l’ajouter à votre sortie.</p>
        </section>
      ) : (
        <>
          <SectionTitle action={<span className="text-[13px] font-semibold text-primary">{list.length} activité{list.length > 1 ? 's' : ''}</span>}>
            Près de vous
          </SectionTitle>
          {near.length > 0 && (
            <div className="no-scrollbar -mx-5 flex snap-x scroll-px-5 gap-3 overflow-x-auto px-5">
              {near.map((a, i) => {
                const inSortie = sortie.includes(a.id)
                return (
                  <BlurFade key={a.id} delay={i * 0.06} direction="left" className="snap-start">
                    <div className="relative flex w-[215px] flex-col overflow-hidden rounded-2xl border bg-card">
                      <button type="button" onClick={() => setSelectedActivity(a)} className="flex flex-col text-left active:scale-[0.99]">
                        <span className="categorie grid h-[72px] place-items-center" style={categoryColors(categoryStyle(a.category))}>
                          <CategoryTile category={a.category} icon={a.icon} size={56} />
                        </span>
                        <span className="flex flex-col gap-1 px-3 py-2.5">
                          <span className="truncate text-[15px] font-semibold">{a.name}</span>
                          <span className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
                            <CategoryTag category={a.category} /> {km(a.distanceKm)}
                          </span>
                          <span className="flex items-center justify-between text-[12px] text-muted-foreground">
                            <span>{a.travel}</span>
                            <span className="flex items-center gap-0.5 font-semibold text-success">
                              <Leaf className="size-3.5" /> −{co2Kg(activityCo2SavedKg(a))}
                            </span>
                          </span>
                        </span>
                      </button>
                      <button
                        type="button"
                        aria-label={inSortie ? `Retirer ${a.shortName} de ma sortie` : `Ajouter ${a.shortName} à ma sortie`}
                        onClick={() => toggleSortie(a)}
                        className={cn(
                          'absolute top-2 right-2 grid size-7 place-items-center rounded-full shadow-sm transition-colors',
                          inSortie ? 'bg-primary text-primary-foreground' : 'bg-card/90 text-primary',
                        )}
                      >
                        {inSortie ? <Check className="size-4" /> : <Plus className="size-4" />}
                      </button>
                    </div>
                  </BlurFade>
                )
              })}
            </div>
          )}

          <SectionTitle>Toutes les activités</SectionTitle>
          <ListCard>
            {list.map((a) => {
              const inSortie = sortie.includes(a.id)
              return (
                <div key={a.id} className="flex items-center gap-2 py-1">
                  <Row
                    onClick={() => setSelectedActivity(a)}
                    leading={<CategoryTile category={a.category} icon={a.icon} />}
                    title={
                      <span className="flex items-center gap-1.5 font-semibold">
                        <span className="truncate">{a.name}</span>
                        {a.free && <span className="rounded bg-success-soft px-1.5 py-0.5 text-[10px] font-semibold text-success">Gratuit</span>}
                      </span>
                    }
                    sub={
                      <span className="flex flex-col">
                        <span>{a.category} · {a.address}</span>
                        <span className="font-semibold text-success">−{co2Kg(activityCo2SavedKg(a))} CO₂</span>
                      </span>
                    }
                    trailing={<span className="text-[13px] font-semibold text-muted-foreground">{km(a.distanceKm)}</span>}
                    className="min-w-0 flex-1 py-2"
                  />
                  <button
                    type="button"
                    aria-label={inSortie ? `Retirer ${a.shortName} de ma sortie` : `Ajouter ${a.shortName} à ma sortie`}
                    onClick={() => toggleSortie(a)}
                    className={cn(
                      'grid size-8 shrink-0 place-items-center rounded-full border transition-colors',
                      inSortie ? 'border-primary bg-primary text-primary-foreground' : 'bg-background text-primary',
                    )}
                  >
                    {inSortie ? <Check className="size-4" /> : <Plus className="size-4" />}
                  </button>
                </div>
              )
            })}
            {list.length === 0 && (
              <div className="flex flex-col items-start gap-2 py-4">
                <p className="text-[13px] text-muted-foreground">Aucune activité ne correspond à vos filtres actuels.</p>
                <Button variant="outline" size="sm" onClick={resetFilters}>
                  Réinitialiser les filtres
                </Button>
              </div>
            )}
          </ListCard>
        </>
      )}

      <ActivityDetailDrawer activity={selectedActivity} onClose={() => setSelectedActivity(null)} onGo={go} />

      <Drawer open={filterOpen} onOpenChange={setFilterOpen}>
        <DrawerContent className="mx-auto max-w-[430px]">
          <DrawerHeader className="text-left">
            <div className="flex items-center justify-between">
              <DrawerTitle className="text-[17px]">Vos envies du moment ?</DrawerTitle>
              <button
                type="button"
                onClick={() => setDraft({ filters: [INCLUDE_DONE_FILTER], distance: range.max })}
                className="text-[13px] font-semibold text-primary"
              >
                Réinitialiser
              </button>
            </div>
            <DrawerDescription>Les propositions et la roue en tiennent compte.</DrawerDescription>
          </DrawerHeader>
          <div className="no-scrollbar flex max-h-[70vh] flex-col overflow-y-auto px-5 pb-[max(env(safe-area-inset-bottom),20px)]">
            <QueryState queries={[filterOptions]} />
            {filterOptions.data?.map((f) => (
              <label key={f} className="flex items-center gap-3 py-2 text-[15px]">
                <Checkbox
                  className="size-5"
                  checked={draft.filters.includes(f)}
                  onCheckedChange={(c) => setDraft((d) => ({ ...d, filters: c ? [...d.filters, f] : d.filters.filter((x) => x !== f) }))}
                />
                {f}
              </label>
            ))}
            <div className="mt-3 flex justify-between text-[13px] font-semibold">
              <span className="text-muted-foreground">Distance maximale</span>
              <span className="text-primary">{km(draft.distance)}</span>
            </div>
            <Slider
              className="my-4"
              min={range.min}
              max={range.max}
              step={range.step}
              value={[draft.distance]}
              onValueChange={([v]) => setDraft((d) => ({ ...d, distance: v }))}
              aria-label="Distance maximale"
            />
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

/* F2 · Recherche d'activité avec historique (HTML accessible sans boutons imbriqués) */
export function RechercheActivite() {
  const navigate = useNavigate()
  const { activitySearches, rememberSearch, forgetSearch, addHistory, addCo2Saved, sortie, addToSortie, removeFromSortie } = useStore()
  const { activities, categories } = useData()
  const [q, setQ] = useState('')
  const [selectedActivity, setSelectedActivity] = useState<Activity | null>(null)

  const results = q.trim()
    ? activities.filter((a) => `${a.name} ${a.category} ${a.address} ${a.tags.join(' ')} ${a.description ?? ''}`.toLowerCase().includes(q.trim().toLowerCase()))
    : []

  const go = (a: Activity) => {
    const saved = activityCo2SavedKg(a)
    rememberSearch(q.trim() || a.name)
    addHistory({ kind: 'activité', title: a.name, sub: `Activité · ${a.address} · ${co2Kg(saved)} CO₂ économisés` })
    addCo2Saved(saved)
    navigate(`/itineraire/resultats?to=${encodeURIComponent(a.name)}`)
  }

  return (
    <Screen>
      <div className="flex items-center gap-2.5">
        <RoundButton aria-label="Retour" onClick={() => navigate(-1)}>
          <ChevronRight className="size-5 rotate-180" />
        </RoundButton>
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-xl border-2 border-primary bg-card px-4">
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
            {results.map((a) => {
              const inSortie = sortie.includes(a.id)
              return (
                <div key={a.id} className="flex items-center gap-2 py-1">
                  <Row
                    onClick={() => {
                      rememberSearch(q.trim() || a.name)
                      setSelectedActivity(a)
                    }}
                    leading={<CategoryTile category={a.category} icon={a.icon} />}
                    title={<span className="font-semibold">{a.name}</span>}
                    sub={`${a.category} · ${a.travel} · −${co2Kg(activityCo2SavedKg(a))} CO₂`}
                    trailing={<span className="text-[13px] font-semibold text-muted-foreground">{km(a.distanceKm)}</span>}
                    className="min-w-0 flex-1 py-2"
                  />
                  <button
                    type="button"
                    aria-label={inSortie ? `Retirer ${a.shortName} de ma sortie` : `Ajouter ${a.shortName} à ma sortie`}
                    onClick={() => {
                      if (inSortie) {
                        removeFromSortie(a.id)
                        toast(`${a.shortName} retiré de votre sortie`)
                      } else {
                        addToSortie(a.id)
                        toast.success(`${a.shortName} ajouté à votre sortie`)
                      }
                    }}
                    className={cn(
                      'grid size-8 shrink-0 place-items-center rounded-full border',
                      inSortie ? 'border-primary bg-primary text-primary-foreground' : 'bg-background text-primary',
                    )}
                  >
                    {inSortie ? <Check className="size-4" /> : <Plus className="size-4" />}
                  </button>
                </div>
              )
            })}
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
                <div key={s} className="flex items-center gap-2 py-1">
                  <button type="button" onClick={() => setQ(s)} className="flex min-w-0 flex-1 items-center gap-3 py-2 text-left active:opacity-70">
                    <History className="size-5 shrink-0 text-muted-foreground" />
                    <span className="truncate text-[15px]">{s}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Supprimer « ${s} » de l’historique`}
                    onClick={() => forgetSearch(s)}
                    className="grid size-8 shrink-0 place-items-center rounded-full hover:bg-muted"
                  >
                    <X className="size-[18px] text-muted-foreground/70" />
                  </button>
                </div>
              ))}
            </ListCard>
          ) : (
            <p className="text-[13px] text-muted-foreground">Pas encore de recherche.</p>
          )}
          <SectionTitle>Catégories</SectionTitle>
          <div className="flex flex-wrap gap-2">
            {categories.map((c) => (
              <button key={c.name} type="button" onClick={() => setQ(c.name)} className="categorie rounded-full px-3.5 py-1.5 text-[13px] font-semibold" style={categoryColors(c)}>
                {c.name}
              </button>
            ))}
          </div>
          <p className="text-[13px] text-muted-foreground">Les recherches sont gardées uniquement sur votre téléphone.</p>
        </>
      )}

      <ActivityDetailDrawer activity={selectedActivity} onClose={() => setSelectedActivity(null)} onGo={go} />
    </Screen>
  )
}

/* F4 + F5 + F8 · Roue : plusieurs tirages pour composer une sortie, filtres pris en compte, limite quotidienne */
export function Roue() {
  const navigate = useNavigate()
  const { wheel, spinsLeft, draws, sortie, spin, resolveDraw, clearPendingDraws, addToSortie, activityFilters, maxDistance, history } = useStore()
  const { activities, config } = useData()
  const { dailySpins } = config
  const byId = useSafeActivity()
  const shortName = useShortName()

  const [rotation, setRotation] = useState(0)
  const [spinning, setSpinning] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [showProposal, setShowProposal] = useState(false)
  const [showLimit, setShowLimit] = useState(false)

  // Si on quitte l'écran en plein tirage, on évite de laisser une proposition orpheline
  useEffect(() => () => clearPendingDraws(), [clearPendingDraws])

  const validWheel = useMemo(() => wheel.filter((id) => !!byId(id)), [wheel, byId])
  const remainingInWheel = useMemo(() => validWheel.filter((id) => !sortie.includes(id)), [validWheel, sortie])
  const allInSortie = validWheel.length > 0 && remainingInWheel.length === 0

  const eligibleIds = useMemo(
    () =>
      filterActivities(activities, {
        activityFilters,
        maxDistance,
        minDistance: config.activityDistance.min,
        history,
      }).map((a) => a.id),
    [activities, activityFilters, maxDistance, config.activityDistance.min, history],
  )

  const doSpin = () => {
    if (spinning) return
    if (allInSortie) {
      toast('Toutes les activités de la roue sont déjà dans votre sortie !')
      return
    }
    if (spinsLeft <= 0) return setShowLimit(true)
    const id = spin(eligibleIds)
    if (!id) return
    setPicked(id)
    setSpinning(true)
    setRotation((r) => targetRotation(r, validWheel.indexOf(id), validWheel.length))
  }

  const pickedActivity = picked ? byId(picked) : undefined
  const lastDraws = draws.filter((d) => d.status !== 'proposée' && !!byId(d.activityId))
  const recentForLimit = [...new Set(draws.map((d) => d.activityId))].filter((id) => !sortie.includes(id) && !!byId(id)).slice(0, 2)

  return (
    <Screen>
      <TopBar
        title="Mystère"
        sub="Tournez plusieurs fois pour composer votre sortie"
        right={
          <Button variant="outline" className="h-9 rounded-full px-3.5" onClick={() => navigate('/activites/roue/modifier')}>
            <Pencil className="size-4" /> Modifier
          </Button>
        }
      />
      <SpinsLeft left={spinsLeft} onClick={() => spinsLeft === 0 && setShowLimit(true)} />
      <Wheel
        ids={validWheel}
        rotation={rotation}
        onSpin={doSpin}
        disabled={spinning || allInSortie}
        onDone={() => {
          if (spinning) {
            setSpinning(false)
            setShowProposal(true)
          }
        }}
      />
      {allInSortie ? (
        <Callout icon={Sparkles} tone="info" onClick={() => navigate('/activites/roue/modifier')}>
          Toutes les activités de la roue sont déjà dans votre sortie. Ajoutez-en d’autres ou lancez votre sortie !
        </Callout>
      ) : (
        <ShimmerButton background={spinsLeft > 0 ? '#2448C9' : '#98A2B3'} borderRadius="12px" className={cn(bigButton, 'text-white')} onClick={doSpin} disabled={spinning}>
          {spinning ? 'La roue tourne…' : spinsLeft > 0 ? 'Tourner la roue' : 'Plus de tirages aujourd’hui'}
        </ShimmerButton>
      )}

      <button type="button" onClick={() => navigate('/activites/sortie')} className="flex items-center gap-3 rounded-2xl bg-secondary px-4 py-3 text-left">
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
            const a = byId(d.activityId)!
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
        open={showProposal && !!pickedActivity}
        onOpenChange={(o) => {
          if (!o && picked) {
            resolveDraw(picked, 'relancée')
            setShowProposal(false)
          }
        }}
      >
        <DialogContent showCloseButton={false} className="max-w-[340px] rounded-2xl text-center">
          {pickedActivity && (
            <div className="flex flex-col items-center gap-3">
              <CategoryTile category={pickedActivity.category} icon={pickedActivity.icon} size={64} round />
              <DialogDescription className="text-[13px] font-semibold">La roue propose</DialogDescription>
              <DialogTitle className="text-2xl font-bold">{shortName(pickedActivity.id)}</DialogTitle>
              <p className="text-[13px] text-muted-foreground">
                {pickedActivity.address} · {pickedActivity.travel}
              </p>
              <span className="flex items-center gap-1 rounded-lg bg-success-soft px-2.5 py-1 text-[12px] font-semibold text-success">
                <Leaf className="size-3.5" /> −{co2Kg(activityCo2SavedKg(pickedActivity))} de CO₂ économisés
              </span>
              <span className="rounded-lg bg-secondary px-2.5 py-1 text-[13px] font-semibold text-primary">
                Serait l’étape {sortie.length + 1} de votre sortie
              </span>
              <Button
                className={bigButton}
                onClick={() => {
                  // resolveDraw ajoute déjà l'activité à sortie (évite le double appel)
                  resolveDraw(pickedActivity.id, 'ajoutée')
                  setShowProposal(false)
                  confetti({ particleCount: 70, spread: 65, origin: { y: 0.6 }, colors: ['#2448C9', '#F5C518', '#E8EDFC'] })
                  toast.success(`${shortName(pickedActivity.id)} ajouté à votre sortie`)
                }}
              >
                Ajouter à ma sortie
              </Button>
              <Button
                variant="outline"
                className={`${bigButton} border-primary text-primary`}
                onClick={() => {
                  resolveDraw(pickedActivity.id, 'relancée')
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
                  resolveDraw(pickedActivity.id, 'relancée')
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
              {recentForLimit.map((id) => {
                const a = byId(id)!
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      addToSortie(id)
                      toast.success(`${shortName(id)} ajouté à votre sortie`)
                    }}
                    className="flex items-center gap-2.5 rounded-xl bg-muted px-3 py-2 text-left"
                  >
                    <CategoryTile category={a.category} icon={a.icon} size={28} />
                    <span className="flex-1 text-[15px] font-semibold">{shortName(id)}</span>
                    <span className="text-[13px] font-semibold text-primary">Ajouter</span>
                  </button>
                )
              })}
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

/* F6 · Ma sortie : horaire modifiable, réordonnancement, optimisation, trajets multimodaux & CO₂ réel */
export function MaSortie() {
  const navigate = useNavigate()
  const { sortie, removeFromSortie, restore, setSortie, clearSortie, launchSortie, outingDeparture, setOutingDeparture, outingDurations, setOutingDuration } = useStore()
  const { outing } = useData().config
  const position = useQuery('me/position', api.position)
  const byId = useSafeActivity()

  const steps = useMemo(() => sortie.map(byId).filter((a): a is Activity => !!a), [sortie, byId])
  const departureTime = outingDeparture || outing.departure

  // Calcul des tronçons multimodaux réels entre chaque étape
  const legs = useMemo(() => {
    const startPos = position.data?.position
    return steps.map((a, i) => {
      const fromPos = i === 0 ? startPos : steps[i - 1].position
      return estimateLeg(fromPos, a, i, {
        firstLine: outing.firstLeg.line,
        firstMinutes: outing.firstLeg.minutes,
        walkBetweenMinutes: outing.walkBetweenMinutes,
        co2PerTripKg: outing.co2PerTripKg,
      })
    })
  }, [steps, position.data?.position, outing])

  // Créneaux horaires dynamiques basés sur l'heure de départ et les durées personnalisées
  const slots = useMemo(() => {
    let cursor = toMinutes(departureTime)
    return steps.map((a, i) => {
      cursor += legs[i]?.minutes ?? outing.walkBetweenMinutes
      const from = cursor
      const dur = outingDurations[a.id] ?? a.durationMinutes ?? outing.durationByCategory[a.category] ?? outing.defaultDurationMinutes
      cursor += dur
      return { from, to: cursor, duration: dur }
    })
  }, [steps, legs, departureTime, outingDurations, outing])

  const totalMinutes = slots.length ? slots[slots.length - 1].to - toMinutes(departureTime) + outing.returnMinutes : 0
  const totalCo2Saved = useMemo(() => Math.round(legs.reduce((sum, l) => sum + l.co2SavedKg, 0) * 10) / 10, [legs])

  const moveStep = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= steps.length) return
    const next = steps.map((s) => s.id)
    ;[next[index], next[target]] = [next[target], next[index]]
    setSortie(next)
  }

  const removeStep = (a: Activity) => {
    removeFromSortie(a.id)
    toastUndo(`${a.shortName} retiré de votre sortie`, () => restore('sortie', a.id, sortie.indexOf(a.id)))
  }

  const optimize = () => {
    const optimized = optimizeOutingOrder(steps, position.data?.position)
    setSortie(optimized)
    toast.success('Ordre optimisé pour limiter les déplacements et le CO₂')
  }

  const shareOuting = async () => {
    const lines = [
      `Ma sortie à Nantes (départ ${departureTime}) :`,
      ...steps.map((a, i) => `${i + 1}. ${fmtTime(slots[i].from)} – ${fmtTime(slots[i].to)} · ${a.name} (${a.address})`),
      `Environ ${co2Kg(totalCo2Saved)} de CO₂ économisés en transport !`,
    ]
    const text = lines.join('\n')
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Ma sortie à Nantes', text })
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(text)
        toast.success('Programme copié dans le presse-papiers')
      }
    } catch {
      // annulation utilisateur
    }
  }

  return (
    <Screen>
      <TopBar
        title="Ma sortie"
        sub={steps.length ? `Aujourd’hui · ${steps.length} étape${steps.length > 1 ? 's' : ''} · environ ${hm(totalMinutes)}` : 'Aucune étape pour l’instant'}
        right={
          steps.length > 0 && (
            <div className="flex items-center gap-2">
              <RoundButton aria-label="Partager ma sortie" onClick={shareOuting}>
                <Share2 className="size-4" />
              </RoundButton>
              <RoundButton
                aria-label="Vider la sortie"
                onClick={() => {
                  clearSortie()
                  toastUndo('Sortie vidée', () => setSortie(sortie))
                }}
              >
                <Trash2 className="size-4 text-destructive" />
              </RoundButton>
            </div>
          )
        }
      />

      {steps.length > 0 && (
        <>
          <div className="flex items-center justify-between gap-2 rounded-2xl border bg-card px-4 py-2.5">
            <label htmlFor="outing-departure" className="flex items-center gap-2 text-[14px] font-semibold">
              <Clock className="size-4 text-primary" /> Heure de départ
            </label>
            <input
              id="outing-departure"
              type="time"
              value={departureTime}
              onChange={(e) => e.target.value && setOutingDeparture(e.target.value)}
              className="rounded-lg border bg-background px-2.5 py-1 text-[14px] font-semibold tabular-nums"
            />
          </div>

          {steps.length >= 3 && (
            <Button variant="outline" className="h-10 rounded-xl border-primary text-[13px] font-semibold text-primary" onClick={optimize}>
              <Sparkles className="size-4" /> Optimiser l’ordre (moins de trajet & CO₂)
            </Button>
          )}

          <div className="rounded-2xl border bg-card px-4 py-2">
            <div className="flex items-center gap-3 py-2">
              <span className="w-10 text-[13px] font-semibold">{departureTime}</span>
              <span className="grid size-9 place-items-center rounded-full bg-secondary">
                <span className="size-2.5 rounded-full bg-primary" />
              </span>
              <span className="text-[15px] font-semibold">Départ · Ma position</span>
            </div>

            {steps.map((a, i) => {
              const leg = legs[i]
              return (
                <div key={a.id}>
                  <div className="flex items-center gap-2 py-1.5 pl-[68.5px] text-[13px] text-muted-foreground">
                    <span className="mr-5 h-5 w-[3px] shrink-0 rounded-full bg-border" />
                    {leg.mode === 'walk' ? (
                      <>
                        <Footprints className="size-4" /> {leg.minutes} min à pied ({km(leg.distanceKm)})
                      </>
                    ) : leg.mode === 'tram' ? (
                      <>
                        <TramFront className="size-4" /> {leg.line && <LineBadge code={leg.line} />} {leg.minutes} min
                      </>
                    ) : (
                      <>
                        <Bus className="size-4" /> {leg.line && <LineBadge code={leg.line} />} {leg.minutes} min
                      </>
                    )}
                  </div>
                  <div className="flex items-start gap-3 py-2">
                    <span className="w-10 pt-2 text-[13px] font-semibold">{fmtTime(slots[i].from)}</span>
                    <CategoryTile category={a.category} icon={a.icon} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-semibold">{a.name}</span>
                      <span className="block text-[13px] text-muted-foreground">
                        {fmtTime(slots[i].from)} – {fmtTime(slots[i].to)} ({hm(slots[i].duration)})
                      </span>
                      <span className="mt-1.5 flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Réduire la durée de ${a.name}`}
                          onClick={() => setOutingDuration(a.id, slots[i].duration - 15)}
                          className="grid size-6 place-items-center rounded-md border bg-background text-muted-foreground hover:text-foreground"
                        >
                          <Minus className="size-3.5" />
                        </button>
                        <span className="text-[11px] font-medium text-muted-foreground">Durée</span>
                        <button
                          type="button"
                          aria-label={`Augmenter la durée de ${a.name}`}
                          onClick={() => setOutingDuration(a.id, slots[i].duration + 15)}
                          className="grid size-6 place-items-center rounded-md border bg-background text-muted-foreground hover:text-foreground"
                        >
                          <Plus className="size-3.5" />
                        </button>
                      </span>
                    </span>
                    <div className="flex items-center gap-1 pt-1">
                      {steps.length > 1 && (
                        <>
                          <button
                            type="button"
                            disabled={i === 0}
                            aria-label={`Monter ${a.name}`}
                            onClick={() => moveStep(i, -1)}
                            className="grid size-7 place-items-center rounded-md hover:bg-muted disabled:opacity-25"
                          >
                            <ArrowUp className="size-4" />
                          </button>
                          <button
                            type="button"
                            disabled={i === steps.length - 1}
                            aria-label={`Descendre ${a.name}`}
                            onClick={() => moveStep(i, 1)}
                            className="grid size-7 place-items-center rounded-md hover:bg-muted disabled:opacity-25"
                          >
                            <ArrowDown className="size-4" />
                          </button>
                        </>
                      )}
                      <button type="button" aria-label={`Retirer ${a.name}`} onClick={() => removeStep(a)} className="grid size-7 place-items-center rounded-md hover:bg-muted">
                        <X className="size-[18px] text-muted-foreground" />
                      </button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </>
      )}

      <button type="button" onClick={() => navigate('/activites/roue')} className="flex h-12 items-center justify-center gap-2 rounded-2xl border-[1.5px] border-dashed border-primary text-[15px] font-semibold text-primary">
        <Dices className="size-5" /> Ajouter une étape · tourner la roue
      </button>

      {steps.length > 0 && (
        <>
          <div className="flex items-center gap-2 rounded-xl bg-success-soft px-4 py-2.5 text-[13px] font-semibold text-success">
            <Leaf className="size-[18px] shrink-0" />
            <span>
              {steps.length} trajet{steps.length > 1 ? 's' : ''} : environ {co2Kg(totalCo2Saved)} de CO₂ économisé
            </span>
          </div>
          <PulsatingButton
            pulseColor="var(--primary)"
            className={cn(bigButton, 'bg-primary text-primary-foreground')}
            onClick={() => {
              launchSortie(totalCo2Saved)
              toast.success(`+${co2Kg(totalCo2Saved)} de CO₂ ajoutés à votre compteur !`)
              navigate(`/itineraire/resultats?to=${encodeURIComponent(steps[0].name)}`)
            }}
          >
            Lancer l’itinéraire de la sortie
          </PulsatingButton>
        </>
      )}
    </Screen>
  )
}

/* F7 · Modifier la roue : ajout/retrait, réordonnancement fonctionnel, remplissage selon les filtres */
export function ModifierRoue() {
  const navigate = useNavigate()
  const { wheel, setWheel, activityFilters, maxDistance, history } = useStore()
  const { activities, config } = useData()
  const limits = config.wheel
  const byId = useSafeActivity()
  const shortName = useShortName()

  const [ids, setIds] = useState(() => wheel.filter((id) => !!byId(id)))
  const [q, setQ] = useState('')
  const available = activities.filter((a) => !ids.includes(a.id))
  const matches = q.trim() ? available.filter((a) => a.name.toLowerCase().includes(q.toLowerCase())) : []

  const add = (id: string) => {
    if (ids.length >= limits.max) return toast.error(`${limits.max} activités maximum dans la roue`)
    setIds((x) => [...x, id])
    setQ('')
  }

  const move = (index: number, delta: -1 | 1) => {
    const target = index + delta
    if (target < 0 || target >= ids.length) return
    setIds((x) => {
      const next = [...x]
      ;[next[index], next[target]] = [next[target], next[index]]
      return next
    })
  }

  const fillFromFilters = () => {
    const matching = filterActivities(activities, {
      activityFilters,
      maxDistance,
      minDistance: config.activityDistance.min,
      history,
    }).map((a) => a.id)
    if (matching.length < limits.min) {
      toast.error(`Il faut au moins ${limits.min} activités correspondant à vos filtres`)
      return
    }
    setIds(matching.slice(0, limits.max))
    toast.success(`Roue remplie avec ${Math.min(matching.length, limits.max)} activités selon vos filtres`)
  }

  return (
    <Screen>
      <TopBar title="Modifier la roue" sub={`${ids.length} activités · de ${limits.min} à ${limits.max} possibles`} />
      <Button variant="outline" className="h-10 rounded-xl border-primary text-[13px] font-semibold text-primary" onClick={fillFromFilters}>
        <Sparkles className="size-4" /> Remplir selon mes filtres
      </Button>
      <div className="relative">
        <label className="flex h-12 items-center gap-2.5 rounded-xl border bg-card px-4">
          <Search className="size-5 text-muted-foreground" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ajouter une activité…" className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
        </label>
        {matches.length > 0 && (
          <div className="absolute inset-x-0 top-14 z-10 rounded-xl border bg-card px-4 shadow-lg">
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
        {ids.map((id, i) => {
          const a = byId(id)
          if (!a) return null
          return (
            <div key={id} className="flex items-center gap-2 py-2">
              <CategoryTile category={a.category} icon={a.icon} size={30} />
              <span className="min-w-0 flex-1 truncate text-[15px]">{shortName(id)}</span>
              <button
                type="button"
                disabled={i === 0}
                aria-label={`Monter ${shortName(id)}`}
                onClick={() => move(i, -1)}
                className="grid size-7 place-items-center rounded-md hover:bg-muted disabled:opacity-25"
              >
                <ArrowUp className="size-4" />
              </button>
              <button
                type="button"
                disabled={i === ids.length - 1}
                aria-label={`Descendre ${shortName(id)}`}
                onClick={() => move(i, 1)}
                className="grid size-7 place-items-center rounded-md hover:bg-muted disabled:opacity-25"
              >
                <ArrowDown className="size-4" />
              </button>
              <button
                type="button"
                disabled={ids.length <= limits.min}
                aria-label={`Retirer ${shortName(id)} de la roue`}
                onClick={() => setIds((x) => x.filter((y) => y !== id))}
                className="disabled:opacity-30"
              >
                <CircleMinus className="size-[22px] text-destructive" />
              </button>
            </div>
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

import { useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { ArrowUpDown, ChevronLeft, ChevronRight, Clock, Footprints, Leaf, LocateFixed, Route } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { BorderBeam } from '@/components/ui/border-beam'
import { BlurFade } from '@/components/ui/blur-fade'
import { Callout, ListCard, RoundButton, Row, Screen, SectionTitle, Segments, TopBar, bigButton } from '@/components/app/kit'
import { QueryState } from '@/components/app/query-state'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { hm } from '@/lib/format'
import { useQuery } from '@/api/use-query'
import { cn } from '@/lib/utils'

/** Libellé affiché pour la position actuelle ; dans l'URL, elle correspond à un paramètre absent. */
const MY_POSITION = 'Ma position'
type Field = 'from' | 'to'

const isPosition = (v: string) => v.trim() === MY_POSITION
/** URL des résultats : un point égal à la position actuelle n'est pas transmis. */
function routeQuery(from: string, to: string, extra?: Record<string, string>) {
  const q = new URLSearchParams()
  if (from.trim() && !isPosition(from)) q.set('from', from.trim())
  if (to.trim() && !isPosition(to)) q.set('to', to.trim())
  Object.entries(extra ?? {}).forEach(([k, v]) => q.set(k, v))
  return q.toString()
}

const FIELDS: { field: Field; label: string; placeholder: string; dot: string }[] = [
  { field: 'from', label: 'Départ', placeholder: 'Point de départ', dot: 'bg-primary' },
  { field: 'to', label: 'Arrivée', placeholder: 'Gare, station, adresse', dot: 'bg-destructive' },
]

type OriginDestinationProps = {
  from: string
  to: string
  onSwap: () => void
} & (
  | { editable: true; active: Field; onChange: (field: Field, value: string) => void; onFocus: (field: Field) => void; inputRef: (field: Field, el: HTMLInputElement | null) => void }
  | { editable?: false; onEdit: (field: Field) => void }
)

function OriginDestination(props: OriginDestinationProps) {
  const values = { from: props.from, to: props.to }
  return (
    <div className="flex items-center gap-2 rounded-2xl border bg-card px-4 py-1">
      <div className="min-w-0 flex-1 divide-y">
        {FIELDS.map(({ field, label, placeholder, dot }) => {
          const value = values[field]
          const position = isPosition(value)
          const valueClass = cn('block w-full truncate bg-transparent text-left text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground', position && 'text-primary')
          return (
            <label key={field} className="flex items-center gap-3 py-2.5">
              {position ? <LocateFixed className="-mx-[3px] size-4 shrink-0 text-primary" /> : <span className={cn('size-2.5 shrink-0 rounded-full', dot)} />}
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium text-muted-foreground">{label}</span>
                {props.editable ? (
                  <input
                    ref={(el) => props.inputRef(field, el)}
                    autoFocus={props.active === field}
                    value={value}
                    onChange={(e) => props.onChange(field, e.target.value)}
                    // « Ma position » est sélectionné d'un coup pour être remplacé à la frappe
                    onFocus={(e) => {
                      props.onFocus(field)
                      if (isPosition(e.target.value)) e.target.select()
                    }}
                    placeholder={placeholder}
                    aria-label={label}
                    enterKeyHint={field === 'from' ? 'next' : 'search'}
                    className={valueClass}
                  />
                ) : (
                  <button type="button" onClick={() => props.onEdit(field)} aria-label={`Modifier ${label.toLowerCase()} : ${value}`} className={valueClass}>
                    {value}
                  </button>
                )}
              </span>
            </label>
          )
        })}
      </div>
      <RoundButton tone="soft" aria-label="Inverser départ et arrivée" onClick={props.onSwap}>
        <ArrowUpDown className="size-5" />
      </RoundButton>
    </div>
  )
}

/* B1 · Saisie de l'itinéraire : départ et arrivée modifiables */
export function ItineraireSaisie() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const [values, setValues] = useState<Record<Field, string>>({
    from: params.get('from') ?? MY_POSITION,
    to: params.get('to') ?? (params.has('from') ? MY_POSITION : ''),
  })
  const [active, setActive] = useState<Field>(params.get('edit') === 'from' ? 'from' : 'to')
  const inputs = useRef<Partial<Record<Field, HTMLInputElement | null>>>({})
  const history = useQuery('places/history', api.searchHistory)

  const other: Field = active === 'from' ? 'to' : 'from'
  const typed = isPosition(values[active]) ? '' : values[active].trim().toLowerCase()
  const all = history.data ?? []
  const matches = all.filter((h) => h.title.toLowerCase().includes(typed))
  // « Ma position » est proposé tant que l'autre point n'est pas déjà la position
  const offerPosition = !isPosition(values[other]) && (!typed || MY_POSITION.toLowerCase().includes(typed))

  /** Valide le point saisi : lance la recherche si les deux sont remplis, sinon passe à l'autre champ. */
  const commit = (next: Record<Field, string>) => {
    setValues(next)
    const from = next.from.trim()
    const to = next.to.trim()
    if (from && to && from.toLowerCase() !== to.toLowerCase()) {
      navigate(`/itineraire/resultats?${routeQuery(from, to)}`)
      return
    }
    const empty: Field = !from ? 'from' : 'to'
    setActive(empty)
    inputs.current[empty]?.focus()
  }

  return (
    <Screen>
      <TopBar title="Itinéraires" />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          commit(values)
        }}
      >
        <OriginDestination
          editable
          from={values.from}
          to={values.to}
          active={active}
          onChange={(field, value) => setValues((v) => ({ ...v, [field]: value }))}
          onFocus={setActive}
          inputRef={(field, el) => {
            inputs.current[field] = el
          }}
          onSwap={() => setValues((v) => ({ from: v.to, to: v.from }))}
        />
        {/* bouton invisible : « Entrée » valide le formulaire depuis n'importe quel champ */}
        <button type="submit" hidden />
      </form>
      <SectionTitle>
        {typed ? 'Suggestions' : 'Historique'} · {active === 'from' ? 'départ' : 'arrivée'}
      </SectionTitle>
      <QueryState queries={[history]} />
      <ListCard>
        {offerPosition && (
          <Row
            onClick={() => commit({ ...values, [active]: MY_POSITION })}
            leading={<LocateFixed className="size-5 text-primary" />}
            title={<span className="font-semibold text-primary">{MY_POSITION}</span>}
            sub="Position actuelle"
            chevron
          />
        )}
        {(matches.length ? matches : all).map((h) => (
          <Row key={h.title} onClick={() => commit({ ...values, [active]: h.title })} leading={<Clock className="size-5 text-muted-foreground" />} title={h.title} sub={h.sub} chevron />
        ))}
      </ListCard>
      <Callout icon={Route}>Dès que départ et arrivée sont remplis, les trajets s’affichent automatiquement.</Callout>
    </Screen>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')
const DAYS = ['Aujourd’hui', 'Demain', 'Après-demain']
const co2 = (grams: number) => (grams < 1000 ? `${grams.toLocaleString('fr-FR')} g` : `${(grams / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`)
/** Élément de `list` qui minimise `key` (le premier en cas d'égalité). */
const minBy = <T,>(list: T[], key: (x: T) => number) => list.reduce<T | undefined>((best, x) => (best === undefined || key(x) < key(best) ? x : best), undefined)

type When = { kind: 'depart' | 'arrivee'; day: number; h: number; m: number }
/** Départ à l'heure actuelle, arrondie aux 5 minutes suivantes. */
const departNow = (): When => {
  const now = new Date()
  const total = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 5) * 5
  return { kind: 'depart', day: Math.floor(total / 1440), h: Math.floor(total / 60) % 24, m: total % 60 }
}

/* B2 + B3 · Résultats et choix de l'heure */
export function ItineraireResultats() {
  const navigate = useNavigate()
  const { addHistory } = useStore()
  const [params, setParams] = useSearchParams()
  const fromParam = params.get('from')
  const toParam = params.get('to')
  const from = fromParam ?? MY_POSITION
  const to = toParam ?? MY_POSITION
  const results = useQuery(`itineraries?${routeQuery(from, to)}`, () => api.itineraries(fromParam, toParam))
  const walk = results.data?.walk
  const transit = results.data?.transit ?? []
  const fastest = minBy(transit, (it) => it.duration)
  const greenest = minBy(transit, (it) => it.co2Grams)
  // CO₂ évité en marchant plutôt qu'en prenant le trajet le plus rapide
  const walkSaving = walk && fastest ? fastest.co2Grams - walk.co2Grams : 0
  // l'heure choisie suit l'entrée d'historique : on la retrouve en revenant d'un trajet
  const location = useLocation()
  const when = (location.state as { when?: When | null } | null)?.when ?? null
  const setWhen = (next: When | null) => navigate(`${location.pathname}${location.search}`, { replace: true, state: { when: next } })
  const [pickerOpen, setPickerOpen] = useState(false)
  const [draft, setDraft] = useState<When>(departNow)
  const openPicker = () => {
    setDraft(when ?? departNow())
    setPickerOpen(true)
  }

  const shift = (delta: number) => {
    const base = when ?? departNow()
    const total = (base.h * 60 + base.m + delta + 1440) % 1440
    setWhen({ ...base, h: Math.floor(total / 60), m: total % 60 })
  }
  const label = when ? `${when.kind === 'depart' ? 'Départ' : 'Arrivée'} ${DAYS[when.day].toLowerCase()} à ${pad(when.h)}:${pad(when.m)}` : 'Maintenant'

  const choose = (id: string, duration: number, segments: string[]) => {
    addHistory({ kind: 'trajet', title: `${from} → ${to}`, sub: `Trajet · ${segments.join(' › ')} · ${duration} min` })
    navigate(`/trajet/${id}`)
  }

  // il faut au moins un point qui ne soit pas la position actuelle : sinon, retour à la saisie
  if (!fromParam && !toParam) return <Navigate to="/itineraire" replace />

  return (
    <Screen>
      <TopBar title="Itinéraires" />
      <OriginDestination
        from={from}
        to={to}
        onSwap={() => setParams(routeQuery(to, from), { replace: true, state: location.state })}
        onEdit={(field) => navigate(`/itineraire?${routeQuery(from, to, { edit: field })}`)}
      />
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border bg-card py-2 pr-3 pl-4">
        <button type="button" onClick={openPicker} className="flex max-w-full flex-[1_0_auto] items-center gap-3 text-left">
          <Clock className="size-5 shrink-0 text-muted-foreground" />
          <span className="min-w-0">
            <span className="block text-[11px] font-medium text-muted-foreground">Quand</span>
            <span className="block text-[15px] font-semibold">{label}</span>
          </span>
        </button>
        {/* passent à la ligne ensemble quand l'heure choisie est longue ou l'écran étroit */}
        <span className="flex gap-2">
          <Button variant="outline" className="h-9 rounded-full px-3.5" onClick={() => shift(-10)}>
            −10 min
          </Button>
          <Button variant="outline" className="h-9 rounded-full px-3.5" onClick={() => shift(10)}>
            +10 min
          </Button>
        </span>
      </div>
      <QueryState queries={[results]} />
      <Tabs defaultValue="transports">
        <TabsList className="w-full rounded-xl group-data-horizontal/tabs:h-11">
          <TabsTrigger value="transports" className="rounded-lg text-[13px]">
            Transports
          </TabsTrigger>
          <TabsTrigger value="pied" className="rounded-lg text-[13px]" disabled={!walk}>
            À pied{walk && ` · ${hm(walk.duration)}`}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="transports" className="mt-2 flex flex-col gap-3">
          {transit.map((it, i) => {
            const isFastest = it === fastest
            const isGreenest = it === greenest
            return (
              <BlurFade key={it.id} delay={i * 0.06}>
                <button
                  type="button"
                  onClick={() => choose(it.id, it.duration, it.segments)}
                  className="relative flex w-full flex-col gap-2.5 overflow-hidden rounded-2xl border bg-card p-4 text-left active:scale-[0.99]"
                >
                  {(isFastest || isGreenest) && (
                    <span className="flex gap-1.5">
                      {isFastest && <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-medium text-primary">Recommandé</span>}
                      {isGreenest && <span className="rounded-md bg-success-soft px-2 py-0.5 text-[11px] font-medium text-success">Moins de CO₂</span>}
                    </span>
                  )}
                  {isFastest && <BorderBeam size={90} duration={7} colorFrom="#2448C9" colorTo="#7EA0FF" borderWidth={2} />}
                  {/* décalé quand le même trajet est aussi le plus rapide, pour que les deux liserets ne se superposent pas */}
                  {isGreenest && <BorderBeam size={90} duration={7} delay={isFastest ? 3.5 : 0} colorFrom="#12803F" colorTo="#6CE9A6" borderWidth={2} />}
                  <span className="flex items-center justify-between">
                    <Segments codes={it.segments} />
                    <span className="text-[17px] font-semibold">{it.duration} min</span>
                  </span>
                  <span className="flex justify-between gap-2 text-[13px] text-muted-foreground">
                    <span>{it.note}</span>
                    <span className="shrink-0 font-semibold">
                      {it.depart} → {it.arrive}
                    </span>
                  </span>
                  <span className={`flex items-center gap-1.5 text-[13px] font-semibold ${isGreenest ? 'text-success' : 'text-muted-foreground'}`}>
                    <Leaf className="size-4" /> {co2(it.co2Grams)} de CO₂
                  </span>
                </button>
              </BlurFade>
            )
          })}
        </TabsContent>
        <TabsContent value="pied" className="mt-2">
          {walk && (
            <button type="button" onClick={() => choose(walk.id, walk.duration, ['à pied'])} className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left">
              <Footprints className="size-6 text-primary" />
              <span className="flex-1">
                <span className="block text-[17px] font-semibold">{hm(walk.duration)} à pied</span>
                <span className="block text-[13px] text-muted-foreground">{walk.distanceKm.toLocaleString('fr-FR')} km</span>
                {walkSaving > 0 ? (
                  <span className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-success">
                    <Leaf className="size-4" /> {co2(walkSaving)} de CO₂ économisés par rapport au trajet le plus rapide
                  </span>
                ) : (
                  <span className="mt-1 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    <Leaf className="size-4" /> {co2(walk.co2Grams)} de CO₂
                  </span>
                )}
              </span>
            </button>
          )}
        </TabsContent>
      </Tabs>

      <Drawer open={pickerOpen} onOpenChange={setPickerOpen}>
        <DrawerContent className="mx-auto max-w-[430px]">
          <DrawerHeader className="sr-only">
            <DrawerTitle>Choisir l’heure</DrawerTitle>
            <DrawerDescription>Heure de départ ou d’arrivée</DrawerDescription>
          </DrawerHeader>
          <div className="flex flex-col gap-4 px-5 pt-2 pb-[max(env(safe-area-inset-bottom),20px)]">
            <ToggleGroup
              type="single"
              value={draft.kind}
              onValueChange={(v) => v && setDraft((d) => ({ ...d, kind: v as 'depart' | 'arrivee' }))}
              className="w-full rounded-xl bg-muted p-1"
            >
              <ToggleGroupItem value="depart" className="h-9 flex-1 rounded-lg data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                Départ
              </ToggleGroupItem>
              <ToggleGroupItem value="arrivee" className="h-9 flex-1 rounded-lg data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                Arrivée
              </ToggleGroupItem>
            </ToggleGroup>
            <div className="flex items-center justify-between">
              <RoundButton aria-label="Jour précédent" disabled={draft.day === 0} onClick={() => setDraft((d) => ({ ...d, day: d.day - 1 }))} className="disabled:opacity-30">
                <ChevronLeft className="size-5" />
              </RoundButton>
              <span className="text-[15px] font-semibold">{DAYS[draft.day]}</span>
              <RoundButton aria-label="Jour suivant" disabled={draft.day === 2} onClick={() => setDraft((d) => ({ ...d, day: d.day + 1 }))} className="disabled:opacity-30">
                <ChevronRight className="size-5" />
              </RoundButton>
            </div>
            <label className="flex items-center justify-between gap-4 rounded-2xl bg-muted px-4 py-3 text-[15px] font-semibold">
              {draft.kind === 'depart' ? 'Partir à' : 'Arriver à'}
              {/* champ natif : le téléphone ouvre son propre sélecteur d'heure */}
              <input
                type="time"
                value={`${pad(draft.h)}:${pad(draft.m)}`}
                onChange={(e) => {
                  const [h, m] = e.target.value.split(':').map(Number)
                  if (e.target.value) setDraft((d) => ({ ...d, h, m }))
                }}
                className="h-12 rounded-xl bg-card px-4 text-2xl font-bold tabular-nums"
              />
            </label>
            <Button className={bigButton} onClick={() => {
                setWhen(draft)
                setPickerOpen(false)
              }}>
              Valider
            </Button>
            <Button variant="outline" className={`${bigButton} border-primary text-primary`} onClick={() => {
                setWhen(null)
                setPickerOpen(false)
              }}>
              Partir maintenant
            </Button>
          </div>
        </DrawerContent>
      </Drawer>
    </Screen>
  )
}

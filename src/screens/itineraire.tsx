import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ArrowUpDown, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Clock, Footprints, Leaf, Route } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { BorderBeam } from '@/components/ui/border-beam'
import { BlurFade } from '@/components/ui/blur-fade'
import { Callout, ListCard, RoundButton, Row, Screen, Segments, TopBar, bigButton } from '@/components/app/kit'
import { QueryState } from '@/components/app/query-state'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { useQuery } from '@/api/use-query'

function OriginDestination({ to, onTo, onSwap, editable }: { to: string; onTo?: (v: string) => void; onSwap: () => void; editable?: boolean }) {
  return (
    <div className="flex items-center gap-2 rounded-2xl border bg-card px-4 py-1">
      <div className="flex-1 divide-y">
        <div className="flex items-center gap-3 py-2.5">
          <span className="size-2.5 rounded-full bg-primary" />
          <span>
            <span className="block text-[11px] font-medium text-muted-foreground">Départ</span>
            <span className="block text-[15px] font-semibold">Ma position</span>
          </span>
        </div>
        <label className="flex items-center gap-3 py-2.5">
          <span className="size-2.5 rounded-full bg-destructive" />
          <span className="flex-1">
            <span className="block text-[11px] font-medium text-muted-foreground">Arrivée</span>
            {editable ? (
              <input
                autoFocus
                value={to}
                onChange={(e) => onTo?.(e.target.value)}
                placeholder="Gare, station, adresse"
                className="w-full bg-transparent text-[15px] font-semibold outline-none placeholder:font-normal placeholder:text-muted-foreground"
              />
            ) : (
              <span className="block text-[15px] font-semibold">{to}</span>
            )}
          </span>
        </label>
      </div>
      <RoundButton tone="soft" aria-label="Inverser départ et arrivée" onClick={onSwap}>
        <ArrowUpDown className="size-5" />
      </RoundButton>
    </div>
  )
}

/* B1 · Saisie de l'itinéraire */
export function ItineraireSaisie() {
  const navigate = useNavigate()
  const [to, setTo] = useState('')
  const history = useQuery('places/history', api.searchHistory)
  const go = (dest: string) => navigate(`/itineraire/resultats?to=${encodeURIComponent(dest)}`)
  const all = history.data ?? []
  const matches = all.filter((h) => h.title.toLowerCase().includes(to.toLowerCase()))
  return (
    <Screen>
      <TopBar title="Itinéraires" />
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (to.trim()) go(to.trim())
        }}
      >
        <OriginDestination to={to} onTo={setTo} editable onSwap={() => {}} />
      </form>
      <h2 className="text-[17px] font-semibold">{to ? 'Suggestions' : 'Historique'}</h2>
      <QueryState queries={[history]} />
      <ListCard>
        {(matches.length ? matches : all).map((h) => (
          <Row key={h.title} onClick={() => go(h.title)} leading={<Clock className="size-5 text-muted-foreground" />} title={h.title} sub={h.sub} chevron />
        ))}
      </ListCard>
      <Callout icon={Route}>Dès que départ et arrivée sont remplis, les trajets s’affichent automatiquement.</Callout>
    </Screen>
  )
}

const pad = (n: number) => String(n).padStart(2, '0')
const hm = (minutes: number) => (minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${pad(minutes % 60)}`)
const DAYS = ['Aujourd’hui', 'Demain', 'Après-demain']
const co2 = (grams: number) => (grams < 1000 ? `${grams.toLocaleString('fr-FR')} g` : `${(grams / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`)
/** Élément de `list` qui minimise `key` (le premier en cas d'égalité). */
const minBy = <T,>(list: T[], key: (x: T) => number) => list.reduce<T | undefined>((best, x) => (best === undefined || key(x) < key(best) ? x : best), undefined)

/* B2 + B3 · Résultats et choix de l'heure */
export function ItineraireResultats() {
  const navigate = useNavigate()
  const { addHistory } = useStore()
  const [params] = useSearchParams()
  const history = useQuery('places/history', api.searchHistory)
  const to = params.get('to') || history.data?.[0]?.title || ''
  const results = useQuery(`itineraries?to=${to}`, () => api.itineraries(to))
  const walk = results.data?.walk
  const transit = results.data?.transit ?? []
  const fastest = minBy(transit, (it) => it.duration)
  const greenest = minBy(transit, (it) => it.co2Grams)
  // CO₂ évité en marchant plutôt qu'en prenant le trajet le plus rapide
  const walkSaving = walk && fastest ? fastest.co2Grams - walk.co2Grams : 0
  const [swapped, setSwapped] = useState(false)
  const [when, setWhen] = useState<{ kind: 'depart' | 'arrivee'; day: number; h: number; m: number } | null>(null)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [draft, setDraft] = useState({ kind: 'arrivee' as 'depart' | 'arrivee', day: 0, h: 10, m: 10 })

  const shift = (delta: number) => {
    const base = when ?? { kind: 'depart' as const, day: 0, h: new Date().getHours(), m: Math.round(new Date().getMinutes() / 5) * 5 }
    const total = (base.h * 60 + base.m + delta + 1440) % 1440
    setWhen({ ...base, h: Math.floor(total / 60), m: total % 60 })
  }
  const label = when ? `${when.kind === 'depart' ? 'Départ' : 'Arrivée'} ${DAYS[when.day].toLowerCase()} à ${pad(when.h)}:${pad(when.m)}` : 'Maintenant'

  const choose = (duration: number, segments: string[]) => {
    addHistory({ kind: 'trajet', title: `Ma position → ${to}`, sub: `Trajet · ${segments.join(' › ')} · ${duration} min` })
    navigate('/trajet')
  }

  return (
    <Screen>
      <TopBar title="Itinéraires" />
      <OriginDestination to={swapped ? 'Ma position' : to} onSwap={() => setSwapped((s) => !s)} />
      <div className="flex items-center gap-2 rounded-2xl border bg-card py-2 pr-2 pl-3">
        <button type="button" onClick={() => setPickerOpen(true)} className="flex flex-1 items-center gap-2.5 text-left">
          <Clock className="size-5 text-muted-foreground" />
          <span>
            <span className="block text-[11px] font-medium text-muted-foreground">Quand</span>
            <span className="block text-[15px] font-semibold">{label}</span>
          </span>
        </button>
        <Button variant="outline" className="h-9 rounded-full" onClick={() => shift(-10)}>
          −10 min
        </Button>
        <Button variant="outline" className="h-9 rounded-full" onClick={() => shift(10)}>
          +10 min
        </Button>
      </div>
      <QueryState queries={[results]} />
      <Tabs defaultValue="transports">
        <TabsList className="h-11 w-full rounded-xl">
          <TabsTrigger value="transports" className="rounded-lg text-[13px]">
            Transports
          </TabsTrigger>
          <TabsTrigger value="pied" className="rounded-lg text-[13px]" disabled={!walk}>
            À pied{walk && ` · ${hm(walk.duration)}`}
          </TabsTrigger>
        </TabsList>
        <TabsContent value="transports" className="mt-3 flex flex-col gap-3">
          {transit.map((it, i) => {
            const isFastest = it === fastest
            const isGreenest = it === greenest
            return (
              <BlurFade key={it.id} delay={i * 0.06}>
                <button
                  type="button"
                  onClick={() => choose(it.duration, it.segments)}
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
        <TabsContent value="pied" className="mt-3">
          {walk && (
            <button type="button" onClick={() => choose(walk.duration, ['à pied'])} className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left">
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
              <ToggleGroupItem value="depart" className="h-9 flex-1 rounded-lg data-[state=on]:bg-primary data-[state=on]:text-white">
                Départ
              </ToggleGroupItem>
              <ToggleGroupItem value="arrivee" className="h-9 flex-1 rounded-lg data-[state=on]:bg-primary data-[state=on]:text-white">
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
            <div className="flex items-center justify-center gap-6 rounded-2xl bg-muted py-3">
              {(['h', 'm'] as const).map((k, idx) => (
                <div key={k} className="flex items-center gap-6">
                  {idx === 1 && <span className="text-2xl font-bold">:</span>}
                  <div className="flex flex-col items-center">
                    <button type="button" aria-label={k === 'h' ? 'Heure suivante' : '5 minutes de plus'} onClick={() => setDraft((d) => (k === 'h' ? { ...d, h: (d.h + 1) % 24 } : { ...d, m: (d.m + 5) % 60 }))} className="p-1 text-muted-foreground">
                      <ChevronUp className="size-5" />
                    </button>
                    <span className="rounded-xl bg-card px-4 py-1 text-2xl font-bold tabular-nums">{pad(draft[k])}</span>
                    <button type="button" aria-label={k === 'h' ? 'Heure précédente' : '5 minutes de moins'} onClick={() => setDraft((d) => (k === 'h' ? { ...d, h: (d.h + 23) % 24 } : { ...d, m: (d.m + 55) % 60 }))} className="p-1 text-muted-foreground">
                      <ChevronDown className="size-5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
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

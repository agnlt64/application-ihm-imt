import { useEffect, useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { BellRing, Briefcase, Clock, Compass, Dices, Ellipsis, Footprints, GraduationCap, House, Leaf, MapPin, Route, Search, TriangleAlert, User, X, type LucideIcon } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { BlurFade } from '@/components/ui/blur-fade'
import { Ripple } from '@/components/ui/ripple'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import { MapWithPanel, type PanelSnap } from '@/components/app/map-panel'
import { MapView, ReportDiamond } from '@/components/app/map-view'
import { IconBubble, LineChip, RoundButton, Row, Segments, TabBar, WALK_COLOR, bigButton } from '@/components/app/kit'
import { QueryState } from '@/components/app/query-state'
import { TripAlertsButton, TripAlertsDrawer, TripAlertsSummary, alertStops, alertedPlaces } from '@/components/app/trip-alerts'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { useData } from '@/api/data-provider'
import { useQuery } from '@/api/use-query'
import type { LngLat, SavedPlace } from '@/api/types'
import { distance, hm } from '@/lib/format'
import { cn } from '@/lib/utils'

const PLACE_ICON: Record<SavedPlace['kind'], LucideIcon> = { home: House, school: GraduationCap, work: Briefcase, other: MapPin }
const resultsFor = (to: string) => `/itineraire/resultats?to=${encodeURIComponent(to)}`

/* A0 · Bienvenue (premier lancement) — retour « but premier de l'appli pas clair » */
export function Bienvenue() {
  const { pseudo, finishOnboarding } = useStore()
  const [name, setName] = useState(pseudo)
  const navigate = useNavigate()
  const points = [
    { icon: Route, title: 'Itinéraires et horaires', sub: 'En temps réel, depuis la carte' },
    { icon: TriangleAlert, title: 'Infos trafic partagées', sub: 'Signalez et consultez les problèmes du réseau' },
    { icon: Compass, title: 'Activités et sorties', sub: 'Tournez la roue pour composer votre après-midi' },
    { icon: Leaf, title: 'CO₂ économisé', sub: 'Suivez votre impact et votre rang' },
  ]
  return (
    <main className="no-scrollbar flex flex-1 flex-col gap-5 overflow-y-auto bg-card px-7 pt-[max(env(safe-area-inset-top),24px)] pb-[max(env(safe-area-inset-bottom),24px)]">
      <div className="relative -mx-7 -mt-2 grid h-44 place-items-center overflow-hidden">
        <Ripple mainCircleSize={96} numCircles={5} className="[&>div]:border-primary/40 [&>div]:bg-primary/10" />
        <span className="relative grid size-16 place-items-center rounded-[20px] bg-primary text-white shadow-lg">
          <Route className="size-8" />
        </span>
      </div>
      <BlurFade delay={0.05}>
        <h1 className="text-[30px] leading-[1.1] font-bold tracking-tight">
          Bougez à Nantes,
          <br />
          sortez plus.
        </h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Une seule app pour vos trajets en transport en commun et pour trouver quoi faire au bout du trajet.
        </p>
      </BlurFade>
      <ul className="flex flex-col gap-4">
        {points.map((p, i) => (
          <BlurFade key={p.title} delay={0.15 + i * 0.08}>
            <li className="flex items-center gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                <p.icon className="size-[22px]" />
              </span>
              <span>
                <span className="block text-[15px] font-semibold">{p.title}</span>
                <span className="block text-[13px] text-muted-foreground">{p.sub}</span>
              </span>
            </li>
          </BlurFade>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-2 pt-4">
        <label htmlFor="pseudo" className="text-[13px] font-semibold text-muted-foreground">
          Votre pseudo (pas de compte à créer)
        </label>
        <div className="relative">
          <User className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input id="pseudo" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl bg-background pl-11 text-[15px]" />
        </div>
      </div>
      <ShimmerButton
        background="#2448C9"
        borderRadius="12px"
        className={cn(bigButton, 'text-white')}
        onClick={() => {
          finishOnboarding(name)
          navigate('/', { replace: true })
        }}
      >
        Commencer
      </ShimmerButton>
    </main>
  )
}

/* A1 / A2 · Accueil : carte + panneau (glisser vers le haut pour déplier, vers le bas pour voir la carte) */
export function Accueil() {
  const navigate = useNavigate()
  const [snap, setSnap] = useState<PanelSnap>('moitie')
  const position = useQuery('me/position', api.position)
  const stops = useQuery('stops', api.stops)
  const saved = useQuery('places/saved', api.savedPlaces)
  const recent = useQuery('places/recent', api.recentPlaces)
  const trips = useQuery('trips/recent', api.recentTrips)

  return (
    <>
      <MapWithPanel
        label="Panneau de recherche"
        snap={snap}
        onSnapChange={setSnap}
        map={(bottomInset) =>
          // sans position connue, la carte ne saurait pas où s'ouvrir
          position.data && (
            <MapView
              label="Carte autour de votre position"
              position={position.data.position}
              stops={stops.data}
              onStopClick={(s) => navigate(`/horaires/arret/${s.id}`)}
              bottomInset={bottomInset}
              actions={<ReportDiamond onClick={() => navigate('/signaler')} />}
            />
          )
        }
        header={
          <button
            type="button"
            onClick={() => navigate('/itineraire')}
            className="flex h-12 w-full items-center gap-2.5 rounded-xl border bg-background px-3.5 text-[15px] text-muted-foreground"
          >
            <Search className="size-5" />
            Rechercher un itinéraire
          </button>
        }
      >
            <QueryState queries={[position, stops, saved, recent, trips]} />
            {!!saved.data?.length && (
              <div>
                {saved.data.map((p) => (
                  <Row
                    key={p.id}
                    onClick={() => navigate(resultsFor(p.address))}
                    leading={<IconBubble icon={PLACE_ICON[p.kind] ?? MapPin} />}
                    title={p.label}
                    sub={`${p.duration} min · ${p.address}`}
                    trailing={<Ellipsis className="size-5 text-muted-foreground" />}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => navigate('/activites')}
              className="flex items-center gap-3 rounded-2xl bg-secondary px-3.5 py-2.5 text-left"
            >
              <span className="grid size-9 place-items-center rounded-[10px] bg-primary text-white">
                <Dices className="size-[18px]" />
              </span>
              <span className="flex-1">
                <span className="block text-[15px] font-semibold text-primary">Envie de sortir ?</span>
                <span className="block text-[13px]">Trouvez une activité et on calcule le trajet</span>
              </span>
            </button>
            <div className="h-px bg-border" />
            {recent.data?.map((r) => (
              <Row key={r.title} onClick={() => navigate(resultsFor(r.title))} leading={<Clock className="size-5 text-muted-foreground" />} title={r.title} sub={r.sub} className="py-2" />
            ))}
            {!!trips.data?.length && (
              <>
                <h2 className="pt-1 text-[17px] font-semibold">Récemment consulté</h2>
                {trips.data.map((t) => (
                  <button key={t.id} type="button" onClick={() => navigate(`/trajet/${t.id}`)} className="flex flex-col gap-2.5 rounded-2xl border bg-background p-4 text-left">
                    <span className="text-[15px] font-semibold">
                      {t.from} → {t.to}
                    </span>
                    <span className="flex items-center justify-between">
                      <Segments codes={t.segments} />
                      <span className="text-[15px] font-semibold">{t.duration} min</span>
                    </span>
                  </button>
                ))}
              </>
            )}
      </MapWithPanel>
      <TabBar />
    </>
  )
}

/* Trajet en cours (depuis une activité ou une sortie) : l'API indique lequel afficher */
export function TrajetEnCours() {
  const current = useQuery('trips/current', api.currentTrip)
  if (current.data) return <Navigate to={`/trajet/${current.data.id}`} replace />
  return (
    <>
      <div className="flex-1 px-5 pt-6">
        <QueryState queries={[current]} />
      </div>
      <TabBar />
    </>
  )
}

/* A3 · Accueil avec le trajet choisi : tracé sur la carte et étapes */
export function TrajetChoisi() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { lineByCode } = useData()
  const { tripAlerts, setTripAlerts } = useStore()
  const trip = useQuery(`trips/${id}`, () => api.trip(id))
  const [snap, setSnap] = useState<PanelSnap>('moitie')
  const [focus, setFocus] = useState<{ position: LngLat }>()
  const [alertsOpen, setAlertsOpen] = useState(false)
  const steps = (trip.data?.steps ?? []).map((s) => ({ ...s, color: s.line ? lineByCode(s.line)?.color : s.walk && WALK_COLOR }))
  const stopsForAlerts = alertStops(trip.data?.steps ?? [])
  const alerted = alertedPlaces(tripAlerts, id, stopsForAlerts)

  // les arrêts choisis ne valent que pour leur trajet : en prendre un autre désactive les notifications
  const staleAlerts = !!trip.data && tripAlerts.enabled && tripAlerts.tripId !== id
  useEffect(() => {
    if (staleAlerts) setTripAlerts({ enabled: false, leadMinutes: tripAlerts.leadMinutes })
  }, [staleAlerts, setTripAlerts, tripAlerts.leadMinutes])

  return (
    <>
      <MapWithPanel
        label="Détail du trajet"
        snap={snap}
        onSnapChange={setSnap}
        map={(bottomInset) =>
          trip.data && (
            <MapView
              key={id}
              label="Carte du trajet choisi"
              trip={trip.data}
              focus={focus}
              bottomInset={bottomInset}
              actions={<ReportDiamond onClick={() => navigate('/signaler')} />}
            />
          )
        }
        header={
          <div className="flex items-center gap-3">
            <div className="flex-1">
              <QueryState queries={[trip]} />
              {trip.data && (
                <>
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-xl font-bold">{hm(trip.data.duration)}</span>
                    <span className="text-[13px] font-semibold text-muted-foreground">
                      {trip.data.depart} → {trip.data.arrive}
                    </span>
                  </div>
                  <div className="mt-1.5">
                    {trip.data.segments.length ? (
                      <Segments codes={trip.data.segments} />
                    ) : (
                      <span className="flex h-6 items-center gap-1 text-[13px] font-semibold text-muted-foreground">
                        <Footprints className="size-[18px]" /> À pied
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>
            {stopsForAlerts.length > 0 && <TripAlertsButton active={alerted.length > 0} onClick={() => setAlertsOpen(true)} />}
            <RoundButton aria-label="Fermer le trajet" onClick={() => navigate('/')}>
              <X className="size-5" />
            </RoundButton>
          </div>
        }
      >
            {alerted.length > 0 && <TripAlertsSummary count={alerted.length} leadMinutes={tripAlerts.leadMinutes} onClick={() => setAlertsOpen(true)} />}
            <ol className="pt-2">
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-10 shrink-0 text-[13px] font-semibold">{s.time}</span>
                  <span className="flex flex-col items-center">
                    <span className="size-3 rounded-full border-[3px] bg-card" style={{ borderColor: s.color ?? '#101828' }} />
                    {s.color && <span className="w-1 flex-1 rounded-full" style={{ background: s.color }} />}
                  </span>
                  <button
                    type="button"
                    title={`Voir ${s.place} sur la carte`}
                    onClick={() => {
                      setFocus({ position: s.position })
                      setSnap('moitie')
                    }}
                    className={cn(
                      'group -mt-2 -mr-2 -ml-2 flex flex-1 cursor-pointer items-start gap-2 rounded-xl p-2 text-left transition-colors hover:bg-muted/60 active:bg-muted',
                      s.color && 'mb-2',
                    )}
                  >
                    <span className="flex flex-1 flex-col items-start gap-1.5">
                      <span className="flex items-center gap-1.5 text-[15px] leading-none font-semibold">
                        {s.place}
                        {alerted.includes(s.place) && <BellRing className="size-4 text-primary" role="img" aria-label="Notification prévue" />}
                      </span>
                      {s.walk && (
                        <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                          <Footprints className="size-4" /> Marcher {distance(s.walk.meters)} · {hm(s.walk.minutes)}
                        </span>
                      )}
                      {s.line && (
                        <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                          <LineChip code={s.line} /> {s.direction}
                        </span>
                      )}
                      {s.departures && (
                        <span className="flex gap-1.5">
                          {s.departures.map((d, j) => (
                            <span key={d} className={cn('rounded-lg px-2 py-1 text-[13px] font-semibold', j === 0 ? 'bg-secondary text-primary' : 'bg-muted text-muted-foreground')}>
                              {j === 0 ? `Départ ${d}` : d}
                            </span>
                          ))}
                        </span>
                      )}
                    </span>
                    {/* même pastille que les autres actions : signale que l'étape se montre sur la carte */}
                    <span className="-mt-1 grid size-8 shrink-0 place-items-center rounded-full bg-secondary text-primary transition-colors group-hover:bg-primary group-hover:text-white group-active:bg-primary group-active:text-white">
                      <MapPin className="size-4" aria-hidden />
                    </span>
                  </button>
                </li>
              ))}
            </ol>
      </MapWithPanel>
      <TabBar />
      <TripAlertsDrawer open={alertsOpen} onOpenChange={setAlertsOpen} tripId={id} stops={stopsForAlerts} />
    </>
  )
}

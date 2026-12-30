import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl, type GeoJSONSource, type GeoJSONSourceSpecification, type LayerSpecification, type StyleSpecification } from 'maplibre-gl'
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'
import 'maplibre-gl/dist/maplibre-gl.css'
import { LocateFixed, Minus, Plus, Route } from 'lucide-react'
import { CategoryTile, LineBadge, WALK_COLOR } from '@/components/app/kit'
import { useTheme } from 'next-themes'
import { useData } from '@/api/data-provider'
import type { Activity, LngLat, Stop, Trip } from '@/api/types'
import { cn } from '@/lib/utils'

setWorkerUrl(workerUrl)

/** Fond de carte vectoriel (données OpenStreetMap), sans clé d'API. */
const STYLE_URL = import.meta.env.VITE_MAP_STYLE_URL ?? 'https://tiles.openfreemap.org/styles/positron'
const DARK_STYLE_URL = import.meta.env.VITE_MAP_STYLE_DARK_URL ?? import.meta.env.VITE_MAP_STYLE_URL ?? 'https://tiles.openfreemap.org/styles/dark'
const HOME_ZOOM = 15
const STEP_ZOOM = 16
/** Décale la position hors de la colonne de boutons, qui cacherait les arrêts proches. */
const CONTROLS_OFFSET = -32
/** En dessous de ce zoom, les noms d'arrêts se chevaucheraient. */
const LABEL_ZOOM = 13.5

const ROUND = { 'line-cap': 'round', 'line-join': 'round' } as const
const TRIP_LAYERS: LayerSpecification[] = [
  {
    id: 'trajet-contour',
    type: 'line',
    source: 'trajet',
    filter: ['!=', ['get', 'mode'], 'walk'],
    layout: ROUND,
    paint: { 'line-color': '#FFFFFF', 'line-width': ['match', ['get', 'mode'], 'tram', 12, 9] },
  },
  {
    id: 'trajet-ligne',
    type: 'line',
    source: 'trajet',
    filter: ['!=', ['get', 'mode'], 'walk'],
    layout: ROUND,
    // le tram est plus épais que le bus, pour ne pas dépendre de la seule couleur
    paint: { 'line-color': ['get', 'color'], 'line-width': ['match', ['get', 'mode'], 'tram', 8, 5] },
  },
  {
    id: 'trajet-marche',
    type: 'line',
    source: 'trajet',
    filter: ['==', ['get', 'mode'], 'walk'],
    layout: ROUND,
    paint: { 'line-color': WALK_COLOR, 'line-width': 5, 'line-dasharray': [0, 1.8] },
  },
]

const NO_TRIP: GeoJSONSourceSpecification['data'] = { type: 'FeatureCollection', features: [] }
/** Affiché tant que le fond n'est pas chargé, ou sans réseau : le trajet reste visible par-dessus. */
const blankColor = (dark: boolean) => (dark ? '#0C0C0C' : '#EEF1EC')
const blankStyle = (dark: boolean): StyleSpecification => ({
  version: 8,
  sources: { trajet: { type: 'geojson', data: NO_TRIP } },
  layers: [{ id: 'fond', type: 'background', paint: { 'background-color': blankColor(dark) } }, ...TRIP_LAYERS],
})

declare global {
  interface Window {
    Cypress?: unknown
    /** Carte affichée, exposée aux tests Cypress uniquement. */
    carte?: MapLibreMap
  }
}

export type MapCanvasProps = {
  label: string
  /** Position de l'utilisateur. */
  position?: LngLat
  /** Arrêts cliquables. */
  stops?: Stop[]
  onStopClick?: (stop: Stop) => void
  /** Activités cliquables (vue carte des activités). */
  activities?: Activity[]
  onActivityClick?: (activity: Activity) => void
  trip?: Trip
  /** Lieu à centrer ; un nouvel objet relance le centrage, même pour le même lieu. */
  focus?: { position: LngLat }
  /** Hauteur (px) masquée en bas par le panneau : le contenu est cadré au-dessus. */
  bottomInset: number
  /** Boutons propres à l'écran, au-dessus de ceux de la carte. */
  actions?: ReactNode
}

export default function MapCanvas({ label, position, stops = [], onStopClick, activities = [], onActivityClick, trip, focus, bottomInset, actions }: MapCanvasProps) {
  const { lineByCode } = useData()
  const dark = useTheme().resolvedTheme === 'dark'
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [showLabels, setShowLabels] = useState(true)
  // tant que l'utilisateur n'a pas bougé la carte, on garde le contenu cadré dans la partie visible
  const moved = useRef(false)

  useEffect(() => {
    const m = new MapLibreMap({
      container: container.current!,
      style: blankStyle(dark),
      center: position ?? trip?.legs[0]?.geometry[0],
      zoom: HOME_ZOOM,
      minZoom: 8,
      maxZoom: 18,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: false, // affichée au-dessus du panneau, cf. plus bas
      locale: { 'Map.Title': `${label} : flèches pour se déplacer, + et − pour zoomer` },
    })
    m.touchZoomRotate.disableRotation()
    m.keyboard.disableRotation()
    // seuls les gestes de l'utilisateur ont un événement d'origine
    m.on('movestart', (e) => {
      if ('originalEvent' in e && e.originalEvent) moved.current = true
    })
    m.on('zoom', () => setShowLabels(m.getZoom() >= LABEL_ZOOM))
    m.once('style.load', () => setMap(m))
    if (window.Cypress) window.carte = m

    return () => {
      setMap(null)
      m.remove()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // fond de carte du thème affiché, rechargé quand il change
  useEffect(() => {
    if (!map) return
    if (map.getLayer('fond')) map.setPaintProperty('fond', 'background-color', blankColor(dark))
    const abort = new AbortController()
    fetch(dark ? DARK_STYLE_URL : STYLE_URL, { signal: abort.signal })
      .then((res) => (res.ok ? (res.json() as Promise<StyleSpecification>) : Promise.reject(new Error(`Fond de carte : ${res.status}`))))
      .then((style) =>
        map.setStyle(style, {
          // le trajet reste dessiné au-dessus du nouveau fond
          transformStyle: (previous, next) => ({
            ...next,
            sources: { ...next.sources, trajet: previous?.sources.trajet ?? blankStyle(dark).sources.trajet },
            layers: [...next.layers, ...TRIP_LAYERS],
          }),
        }),
      )
      .catch(() => {
        // hors ligne : le fond uni reste en place
      })
    return () => abort.abort()
  }, [map, dark])

  const frame = useCallback(
    (animate = true) => {
      if (!map) return
      const duration = animate ? 500 : 0
      const padding = { top: 60, left: 40, right: 76, bottom: bottomInset + 48 }
      const points = trip?.legs.flatMap((l) => l.geometry) ?? []
      if (points.length) {
        const bounds = points.reduce((b, p) => b.extend(p), new LngLatBounds(points[0], points[0]))
        map.fitBounds(bounds, { padding, duration, maxZoom: STEP_ZOOM })
      } else if (position) {
        map.easeTo({ center: position, zoom: HOME_ZOOM, offset: [CONTROLS_OFFSET, -bottomInset / 2], duration })
      }
    },
    [map, trip, position, bottomInset],
  )

  const framed = useRef(false)
  useEffect(() => {
    if (!map) return
    if (!moved.current) frame(framed.current)
    framed.current = true
    // la carte prend sa nouvelle taille après le panneau (rotation, fenêtre redimensionnée)
    const reframe = () => {
      if (!moved.current) frame(false)
    }
    map.on('resize', reframe)
    return () => {
      map.off('resize', reframe)
    }
  }, [map, frame])

  useEffect(() => {
    if (!map || !focus) return
    moved.current = true
    map.easeTo({ center: focus.position, zoom: STEP_ZOOM, offset: [0, -bottomInset / 2], duration: 600 })
  }, [map, focus]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!map) return
    const data: GeoJSONSourceSpecification['data'] = {
      type: 'FeatureCollection',
      features: (trip?.legs ?? []).map((leg) => ({
        type: 'Feature',
        properties: { mode: leg.mode, line: leg.line ?? null, color: (leg.line && lineByCode(leg.line)?.color) ?? WALK_COLOR },
        geometry: { type: 'LineString', coordinates: leg.geometry },
      })),
    }
    const draw = () => map.getSource<GeoJSONSource>('trajet')?.setData(data)
    draw()
    // le changement de fond peut recréer la source
    map.on('style.load', draw)
    return () => {
      map.off('style.load', draw)
    }
  }, [map, trip, lineByCode])

  const zoomBy = (delta: number) => {
    if (!map) return
    moved.current = true
    // zoome autour du centre de la partie visible, pas de celui caché par le panneau
    const { clientWidth, clientHeight } = map.getContainer()
    map.easeTo({ zoom: map.getZoom() + delta, around: map.unproject([clientWidth / 2, (clientHeight - bottomInset) / 2]), duration: 250 })
  }
  const recenter = () => {
    moved.current = false
    frame()
  }

  const steps = trip?.steps ?? []
  return (
    <>
      <div ref={container} className="absolute! inset-0" />
      {map && (
        <>
          {activities.map((a) =>
            a.position ? (
              <MapMarker key={a.id} map={map} position={a.position}>
                <button
                  type="button"
                  aria-label={`Voir l’activité ${a.name}`}
                  onClick={() => onActivityClick?.(a)}
                  className="group relative flex cursor-pointer flex-col items-center"
                >
                  <span className="rounded-xl border-2 border-card shadow-md transition-transform group-hover:scale-110">
                    <CategoryTile category={a.category} icon={a.icon} size={30} />
                  </span>
                  {showLabels && (
                    <span className="mt-1 rounded-md bg-card/95 px-1.5 py-0.5 text-[11px] leading-tight font-semibold whitespace-nowrap text-foreground shadow-sm">
                      {a.shortName}
                    </span>
                  )}
                </button>
              </MapMarker>
            ) : null,
          )}
          {stops.map((s) => (
            <MapMarker key={s.id} map={map} position={s.position}>
              <button type="button" aria-label={`Voir les horaires de l’arrêt ${s.name}`} onClick={() => onStopClick?.(s)} className="group relative grid size-8 cursor-pointer place-items-center">
                <span className="size-4 rounded-full border-4 border-primary bg-card shadow-md transition-transform group-hover:scale-125" />
                {showLabels && (
                  <span className="absolute top-7 rounded-md bg-card/90 px-1.5 py-0.5 text-[11px] leading-tight font-semibold whitespace-nowrap text-foreground shadow-sm">{s.name}</span>
                )}
              </button>
            </MapMarker>
          ))}
          {trip?.legs.map((leg, i) =>
            leg.line ? (
              <MapMarker key={`${trip.id}-${i}`} map={map} position={leg.geometry[Math.floor(leg.geometry.length / 2)]}>
                <span data-mode={leg.mode} className="pointer-events-none block rounded-lg bg-card p-0.5 shadow-md">
                  <LineBadge code={leg.line} />
                </span>
              </MapMarker>
            ) : null,
          )}
          {steps.slice(1, -1).map((s) => (
            <MapMarker key={`${trip!.id}-${s.time}`} map={map} position={s.position}>
              <span role="img" aria-label={`Étape : ${s.place}`} className="block size-3.5 rounded-full border-[3px] border-foreground bg-card" />
            </MapMarker>
          ))}
          {steps.length > 0 && (
            <MapMarker map={map} position={steps[steps.length - 1].position} anchor="bottom">
              <svg viewBox="0 0 32 40" className="h-10 w-8 drop-shadow-md" role="img" aria-label={`Arrivée : ${steps[steps.length - 1].place}`}>
                <path d="M16 39C10 30 2 24 2 15a14 14 0 0 1 28 0c0 9-8 15-14 24z" fill="#C4261B" stroke="#fff" strokeWidth="2" />
                <circle cx="16" cy="15" r="5" fill="#fff" />
              </svg>
            </MapMarker>
          )}
          {steps.length > 0 && (
            <MapMarker map={map} position={steps[0].position}>
              <span role="img" aria-label={`Départ : ${steps[0].place}`} className="block size-5 rounded-full border-4 border-card bg-foreground shadow-md" />
            </MapMarker>
          )}
          {position && (
            <MapMarker map={map} position={position}>
              <span role="img" aria-label="Votre position" className="pointer-events-none relative grid size-5 place-items-center">
                <span className="absolute size-10 animate-ping rounded-full bg-primary/25 [animation-duration:2.4s] motion-reduce:animate-none" />
                <span className="relative size-5 rounded-full border-[3px] border-card bg-primary shadow-md" />
              </span>
            </MapMarker>
          )}
        </>
      )}

      <div className="pointer-events-none absolute inset-x-0 flex items-end justify-between px-3 transition-[bottom] duration-300" style={{ bottom: bottomInset + 10 }}>
        <p className="pointer-events-auto rounded bg-card/80 px-1.5 py-0.5 text-[10px] text-muted-foreground">
          <a href="https://openfreemap.org" target="_blank" rel="noreferrer">OpenFreeMap</a> ·{' '}
          <a href="https://www.openmaptiles.org/" target="_blank" rel="noreferrer">© OpenMapTiles</a> ·{' '}
          <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap</a>
        </p>
        <div className="pointer-events-auto flex flex-col items-center gap-2">
          {actions}
          <div className="flex flex-col divide-y overflow-hidden rounded-xl border bg-card shadow-md">
            <MapButton label="Zoomer" onClick={() => zoomBy(1)}>
              <Plus className="size-5" />
            </MapButton>
            <MapButton label="Dézoomer" onClick={() => zoomBy(-1)}>
              <Minus className="size-5" />
            </MapButton>
          </div>
          <MapButton label={trip ? 'Recentrer sur le trajet' : 'Recentrer sur ma position'} onClick={recenter} className="rounded-xl border bg-card shadow-md">
            {trip ? <Route className="size-5" /> : <LocateFixed className="size-5" />}
          </MapButton>
        </div>
      </div>
    </>
  )
}

function MapButton({ label, onClick, className, children }: { label: string; onClick: () => void; className?: string; children: ReactNode }) {
  return (
    <button type="button" aria-label={label} title={label} onClick={onClick} className={cn('grid size-10 cursor-pointer place-items-center hover:bg-muted active:bg-muted', className)}>
      {children}
    </button>
  )
}

/** Contenu React ancré à un point de la carte. */
function MapMarker({ map, position, anchor = 'center', children }: { map: MapLibreMap; position: LngLat; anchor?: 'center' | 'bottom'; children: ReactNode }) {
  const [element] = useState(() => document.createElement('div'))
  const [lng, lat] = position
  useEffect(() => {
    const marker = new Marker({ element, anchor }).setLngLat([lng, lat]).addTo(map)
    return () => {
      marker.remove()
    }
  }, [map, element, anchor, lng, lat])
  return createPortal(children, element)
}

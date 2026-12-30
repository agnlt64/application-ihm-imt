// Contrat des réponses de l'API. Les mocks (mocks/api/*.json) respectent ces types.

export type Mode = 'bus' | 'tram' | 'velo'

/** Coordonnées WGS 84, dans l'ordre du GeoJSON : [longitude, latitude]. */
export type LngLat = [number, number]

export type Line = {
  code: string
  mode: Mode
  color: string
  name: string
}

export type Stop = {
  id: string
  name: string
  position: LngLat
  lines: string[]
  distance: string
  walkMinutes: number
  directions: { label: string; line: string; times: number[] }[]
  lastDeparture: string
  problem?: string
}

export type NearbyLine = { line: string; stop: string; stopId: string; distance: string }

export type IssueType = string

export type Issue = {
  id: string
  line: string
  title: string
  summary: string
  type: IssueType
  cause?: string
  info?: string
  impactedStop?: string
  until?: string
  reports?: number
}

export type IssueGroup = { title: string; defaultOpen: boolean; issues: Issue[]; total?: number }

export type Category = string
export type CategoryStyle = { name: Category; fg: string; bg: string }

export type ActivityIcon = 'bowling' | 'key' | 'flag' | 'museum' | 'target' | 'snow' | 'wine' | 'trees' | 'film'

export type Activity = {
  id: string
  name: string
  shortName: string
  category: Category
  address: string
  distanceKm: number
  travel: string
  icon: ActivityIcon
  tags: string[]
  /** Champs enrichis prêts pour le futur backend activities-service. */
  description?: string
  position?: LngLat
  indoor?: boolean
  free?: boolean
  priceLabel?: string
  openingHours?: string
  durationMinutes?: number
  co2SavedKg?: number
}

export type Itinerary = {
  /** Identifiant du trajet correspondant (GET /trips/:id). */
  id: string
  duration: number
  depart: string
  arrive: string
  segments: string[]
  note: string
  /** Émissions estimées du trajet, en grammes de CO₂. */
  co2Grams: number
}

export type Itineraries = {
  transit: Itinerary[]
  walk: { id: string; duration: number; distanceKm: number; co2Grams: number }
}

export type TripStep = {
  time: string
  place: string
  position: LngLat
  /** Marche à faire depuis ce lieu ; avant de monter dans `line` si les deux sont présents. */
  walk?: { meters: number; minutes: number }
  line?: string
  direction?: string
  departures?: string[]
}

/** Tronçon tracé sur la carte ; `line` est présent sauf pour la marche. */
export type TripLeg = { mode: 'walk' | Mode; line?: string; geometry: LngLat[] }

export type Trip = {
  id: string
  from: string
  to: string
  duration: number
  depart: string
  arrive: string
  segments: string[]
  steps: TripStep[]
  legs: TripLeg[]
}

export type RecentTrip = { id: string; from: string; to: string; segments: string[]; duration: number }

export type SavedPlace = { id: string; kind: 'home' | 'school' | 'work' | 'other'; label: string; address: string; /** Absente pour une adresse saisie sur l'appareil. */ duration?: number }

export type Place = { title: string; sub: string }

export type ReportType = { id: string; label: string }
export type ReportLine = { group: string; line: string; direction: string }

export type LeaderboardEntry = { rank: number; name: string; kg: number; me?: boolean }
export type Leaderboard = { scope: string; entries: LeaderboardEntry[] }

export type UserStats = {
  co2Kg: number
  level: { name: string; next: string; progress: number; remainingKg: number }
  ranking: { city: string; position: number; topPercent: number }
  evolution: {
    points: { date: string; kg: number }[]
    milestone?: { label: string; date: string }
  }
}

export type DrawStatus = 'ajoutée' | 'relancée' | 'proposée'
export type Draw = { activityId: string; status: DrawStatus; at: string }
export type HistoryKind = 'trajet' | 'sortie' | 'activité' | 'signalement'
export type HistoryItem = { id: string; kind: HistoryKind; title: string; sub: string; day: string; time: string }

/**
 * Notifications à l'approche des arrêts du trajet en cours (correspondances et arrêt final).
 * `stops` : lieux choisis (absent = tous les arrêts proposés).
 */
/** Les arrêts choisis ne valent que pour le trajet `tripId`. */
export type TripAlerts = { enabled: boolean; leadMinutes: number; tripId?: string; stops?: string[] }

/** Profil par défaut d'un nouvel utilisateur (avant toute personnalisation sur l'appareil). */
export type UserDefaults = {
  pseudo: string
  favLines: string[]
  favStops: string[]
  wheel: string[]
  spinsLeft: number
  draws: Draw[]
  sortie: string[]
  activitySearches: string[]
  issueFilters: IssueType[]
  activityFilters: string[]
  maxDistance: number
  tripAlerts: TripAlerts
  history: HistoryItem[]
}

export type AppConfig = {
  dailySpins: number
  /** Délais proposés (en minutes) pour être prévenu avant un arrêt. */
  tripAlerts: { leadMinutes: number[] }
  wheel: { min: number; max: number }
  activityDistance: { min: number; max: number; step: number }
  outing: {
    departure: string
    start: string
    firstLeg: { line: string; minutes: number }
    walkBetweenMinutes: number
    gapMinutes: number
    returnMinutes: number
    defaultDurationMinutes: number
    durationByCategory: Record<Category, number>
    co2PerTripKg: number
  }
}

import type {
  Activity,
  AppConfig,
  CategoryStyle,
  IssueGroup,
  IssueType,
  Itineraries,
  Leaderboard,
  Line,
  LngLat,
  NearbyLine,
  Place,
  RecentTrip,
  ReportLine,
  ReportType,
  SavedPlace,
  Stop,
  Trip,
  UserDefaults,
  UserStats,
} from './types'

/**
 * Base des URLs de l'API. En dev, le serveur Vite répond sur /api avec les
 * fichiers de mocks/api (cf. mocks/vite-mock-api.ts) ; pour viser le vrai
 * back, définir VITE_API_URL (ex. https://api.exemple.fr).
 */
export const API_BASE = (import.meta.env.VITE_API_URL ?? '/api').replace(/\/$/, '')

export class ApiError extends Error {
  readonly status: number
  readonly path: string
  constructor(path: string, status: number) {
    super(`Erreur API ${status} sur ${path}`)
    this.status = status
    this.path = path
  }
}

export async function get<T>(path: string, signal?: AbortSignal): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, { headers: { Accept: 'application/json' }, signal })
  if (!res.ok) throw new ApiError(path, res.status)
  return (await res.json()) as T
}

/** Points d'entrée de l'API, un par ressource. */
export const api = {
  config: () => get<AppConfig>('/config'),
  lines: () => get<Line[]>('/lines'),
  stops: () => get<Stop[]>('/stops'),
  nearby: () => get<NearbyLine[]>('/stops/nearby'),
  issues: () => get<IssueGroup[]>('/issues'),
  issueTypes: () => get<IssueType[]>('/issues/types'),
  activities: () => get<Activity[]>('/activities'),
  categories: () => get<CategoryStyle[]>('/activities/categories'),
  activityFilters: () => get<string[]>('/activities/filters'),
  /** `from` / `to` absents = position actuelle de l'utilisateur. */
  itineraries: (from: string | null, to: string | null) => {
    const q = new URLSearchParams()
    if (from) q.set('from', from)
    if (to) q.set('to', to)
    return get<Itineraries>(`/itineraries?${q}`)
  },
  trip: (id: string) => get<Trip>(`/trips/${encodeURIComponent(id)}`),
  currentTrip: () => get<{ id: string }>('/trips/current'),
  recentTrips: () => get<RecentTrip[]>('/trips/recent'),
  savedPlaces: () => get<SavedPlace[]>('/places/saved'),
  recentPlaces: () => get<Place[]>('/places/recent'),
  searchHistory: () => get<Place[]>('/places/history'),
  reportTypes: () => get<ReportType[]>('/reports/types'),
  reportLines: () => get<ReportLine[]>('/reports/lines'),
  leaderboard: () => get<Leaderboard>('/leaderboard'),
  stats: () => get<UserStats>('/me/stats'),
  position: () => get<{ position: LngLat }>('/me/position'),
  userDefaults: () => get<UserDefaults>('/me/defaults'),
}

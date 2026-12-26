import type { Activity, Category, HistoryItem, LngLat } from '../api/types'

/** Correspondance entre les libellés de filtres de l'API et les tags d'activités. */
export const FILTER_TO_TAG: Record<string, string> = {
  'Activités en groupe': 'groupe',
  'Musées / culture': 'culture',
  'Sortir dans des bars': 'bars',
  'Activités sportives': 'sport',
  Balade: 'balade',
  'Faire les magasins': 'shopping',
}

export const INCLUDE_DONE_FILTER = 'Inclure les activités déjà faites'
export const FREE_FILTER = 'Gratuit'
export const INDOOR_FILTER = 'En intérieur'
export const OUTDOOR_FILTER = 'En extérieur'

/** Estimation ADEME : voiture thermique ≈ 193 g CO₂/km, tram ≈ 4 g/km, bus ≈ 100 g/km, marche/vélo = 0 g/km. */
const CAR_G_PER_KM = 193

/** Distance approximative (en km) entre deux coordonnées [lng, lat] (formule de Haversine). */
export function haversineKm(a: LngLat, b: LngLat): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(b[1] - a[1])
  const dLng = toRad(b[0] - a[0])
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(s))
}

/** CO₂ économisé (en kg) pour une activité par rapport à la voiture thermique. */
export function activityCo2SavedKg(a: Activity): number {
  if (typeof a.co2SavedKg === 'number') return a.co2SavedKg
  const isTram = a.travel.toLowerCase().includes('tram')
  const modeGPerKm = isTram ? 4 : 100
  // Aller-retour ou trajet simple : on reste cohérent avec les ordres de grandeur des mocks (aller-retour ≈ 2x)
  const savedKg = ((CAR_G_PER_KM - modeGPerKm) * a.distanceKm * 2) / 1000
  return Math.max(0.1, Math.round(savedKg * 10) / 10)
}

export type OutingLeg = {
  mode: 'walk' | 'bike' | 'tram' | 'bus'
  line?: string
  minutes: number
  distanceKm: number
  co2SavedKg: number
}

/** Calcule un tronçon multimodal réaliste entre deux points (fallback local avant le backend routing-service). */
export function estimateLeg(fromPos: LngLat | undefined, toActivity: Activity, index: number, fallback: { firstLine: string; firstMinutes: number; walkBetweenMinutes: number; co2PerTripKg: number }): OutingLeg {
  if (!fromPos || !toActivity.position) {
    if (index === 0) {
      return {
        mode: 'bus',
        line: fallback.firstLine,
        minutes: fallback.firstMinutes,
        distanceKm: toActivity.distanceKm,
        co2SavedKg: activityCo2SavedKg(toActivity),
      }
    }
    return {
      mode: 'walk',
      minutes: fallback.walkBetweenMinutes,
      distanceKm: 0.7,
      co2SavedKg: Math.round(((CAR_G_PER_KM * 0.7) / 1000) * 10) / 10 || 0.1,
    }
  }

  // Facteur de détour urbain (~1.25x la distance à vol d'oiseau)
  const distKm = Math.max(0.2, Math.round(haversineKm(fromPos, toActivity.position) * 1.25 * 10) / 10)
  if (distKm <= 1.1) {
    const minutes = Math.max(4, Math.round(distKm * 13))
    return {
      mode: 'walk',
      minutes,
      distanceKm: distKm,
      co2SavedKg: Math.max(0.1, Math.round(((CAR_G_PER_KM * distKm) / 1000) * 10) / 10),
    }
  }
  const prefersTram = toActivity.travel.toLowerCase().includes('tram')
  if (prefersTram) {
    const minutes = Math.max(8, Math.round(distKm * 4.5 + 4))
    return {
      mode: 'tram',
      line: 'T1',
      minutes,
      distanceKm: distKm,
      co2SavedKg: Math.max(0.2, Math.round((((CAR_G_PER_KM - 4) * distKm) / 1000) * 10) / 10),
    }
  }
  const minutes = Math.max(8, Math.round(distKm * 5.2 + 4))
  return {
    mode: 'bus',
    line: index === 0 ? fallback.firstLine : 'C6',
    minutes,
    distanceKm: distKm,
    co2SavedKg: Math.max(0.2, Math.round((((CAR_G_PER_KM - 100) * distKm) / 1000) * 10) / 10),
  }
}

/** Réordonne les activités par plus proche voisin depuis la position de départ pour réduire la distance et le CO₂. */
export function optimizeOutingOrder(activities: Activity[], startPos?: LngLat): string[] {
  if (activities.length <= 2) return activities.map((a) => a.id)
  const remaining = [...activities]
  const ordered: Activity[] = []
  let cursor = startPos ?? remaining[0].position

  while (remaining.length > 0) {
    let bestIdx = 0
    let bestDist = Infinity
    remaining.forEach((a, i) => {
      const d = cursor && a.position ? haversineKm(cursor, a.position) : a.distanceKm
      if (d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    })
    const [picked] = remaining.splice(bestIdx, 1)
    ordered.push(picked)
    cursor = picked.position ?? cursor
  }
  return ordered.map((a) => a.id)
}

/** Retourne les noms/ids d'activités déjà réalisées d'après l'historique local. */
function doneActivityNames(history: HistoryItem[]): Set<string> {
  const names = new Set<string>()
  for (const h of history) {
    if (h.kind === 'activité') names.add(h.title.toLowerCase())
    if (h.kind === 'sortie') {
      const cleaned = h.title.replace(/^Sortie\s*:\s*/i, '')
      cleaned.split('+').forEach((part) => names.add(part.trim().toLowerCase()))
    }
  }
  return names
}

/** Filtre un tableau d'activités selon la catégorie, la distance max, les envies et l'historique. */
export function filterActivities(
  activities: Activity[],
  opts: {
    category?: Category | 'Toutes'
    activityFilters: string[]
    maxDistance: number
    minDistance: number
    history: HistoryItem[]
  },
): Activity[] {
  const { category = 'Toutes', activityFilters, maxDistance, minDistance, history } = opts
  const limit = Math.max(maxDistance, minDistance)
  const selectedTags = activityFilters.map((f) => FILTER_TO_TAG[f]).filter(Boolean)
  const includeDone = activityFilters.includes(INCLUDE_DONE_FILTER)
  const onlyFree = activityFilters.includes(FREE_FILTER)
  const onlyIndoor = activityFilters.includes(INDOOR_FILTER)
  const onlyOutdoor = activityFilters.includes(OUTDOOR_FILTER)
  const doneNames = includeDone ? null : doneActivityNames(history)

  return activities.filter((a) => {
    if (category !== 'Toutes' && a.category !== category) return false
    if (a.distanceKm > limit) return false
    if (selectedTags.length > 0 && !a.tags.some((t) => selectedTags.includes(t))) return false
    if (onlyFree && !a.free) return false
    if (onlyIndoor && !onlyOutdoor && a.indoor === false) return false
    if (onlyOutdoor && !onlyIndoor && a.indoor === true) return false
    if (doneNames && (doneNames.has(a.name.toLowerCase()) || doneNames.has(a.shortName.toLowerCase()))) return false
    return true
  })
}

/** Nombre de filtres actifs (hors option par défaut « Inclure les activités déjà faites »). */
export function activeFilterCount(activityFilters: string[], maxDistance: number, defaultMaxDistance: number): number {
  const envies = activityFilters.filter((f) => f !== INCLUDE_DONE_FILTER).length
  const hideDone = activityFilters.includes(INCLUDE_DONE_FILTER) ? 0 : 1
  const distChanged = maxDistance !== defaultMaxDistance ? 1 : 0
  return envies + hideDone + distChanged
}

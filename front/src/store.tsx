import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useData } from '@/api/data-provider'
import type { HistoryItem, IssueType, SavedPlace, TripAlerts, UserDefaults } from '@/api/types'

export type { Draw, HistoryItem, HistoryKind } from '@/api/types'

// État de l'application gardé sur l'appareil (pas de compte : cf. maquette, écran Compte).
// Les valeurs initiales viennent de l'API (GET /me/defaults).

/** Trajet démarré par l'utilisateur ; `step` est l'indice de l'étape en cours. */
export type ActiveTrip = { id: string; to: string; segments: string[]; step: number }

type State = UserDefaults & {
  onboarded: boolean
  /** Jour logique des tirages (bascule à 6 h du matin, format AAAA-MM-JJ). */
  spinsDay: string
  /** Cumul local de CO₂ économisé (en kg) depuis les trajets/sorties validés, en attendant le backend. */
  co2BonusKg: number
  /** Heure de départ personnalisée pour « Ma sortie » (HH:MM). */
  outingDeparture?: string
  /** Durées personnalisées (en minutes) par activité dans « Ma sortie ». */
  outingDurations: Record<string, number>
  /** Adresses modifiées sur l'appareil (absent = celles de l'API). */
  savedPlaces?: SavedPlace[]
  activeTrip?: ActiveTrip
}

const KEY = 'bougez-nantes-v2.1'

/** Jour logique de réinitialisation des tirages (nouveau jour à 6 h 00 locale). */
export function currentSpinDay(date = new Date()): string {
  const shifted = new Date(date.getTime() - 6 * 60 * 60 * 1000)
  const y = shifted.getFullYear()
  const m = String(shifted.getMonth() + 1).padStart(2, '0')
  const d = String(shifted.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function load(initial: State, dailySpins: number): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<State>
      const merged: State = { ...initial, ...parsed, outingDurations: { ...initial.outingDurations, ...parsed.outingDurations } }
      const today = currentSpinDay()
      // Si une journée précédente avait été enregistrée, on réinitialise le quota quotidien (6 h).
      if (parsed.spinsDay && parsed.spinsDay !== today) {
        merged.spinsLeft = dailySpins
        merged.spinsDay = today
      }
      return merged
    }
  } catch {
    // stockage indisponible (navigation privée) : on repart de l'état initial
  }
  return initial
}

function now() {
  return new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function useAppState() {
  const { userDefaults, config, activityById } = useData()
  const [initial] = useState<State>(() => ({
    ...userDefaults,
    onboarded: false,
    spinsDay: currentSpinDay(),
    co2BonusKg: 0,
    outingDeparture: config.outing.departure,
    outingDurations: {},
  }))
  const [state, setState] = useState<State>(() => load(initial, config.dailySpins))
  const stateRef = useRef(state)
  stateRef.current = state

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(state))
    } catch {
      // ignoré : l'app fonctionne sans persistance
    }
  }, [state])

  const actions = useMemo(() => {
    const set = (patch: Partial<State> | ((s: State) => Partial<State>)) =>
      setState((s) => ({ ...s, ...(typeof patch === 'function' ? patch(s) : patch) }))
    const addHistory = (item: Omit<HistoryItem, 'id' | 'day' | 'time'>) =>
      set((s) => ({ history: [{ ...item, id: crypto.randomUUID(), day: 'Aujourd’hui', time: now() }, ...s.history] }))

    return {
      finishOnboarding: (pseudo: string) => set({ onboarded: true, pseudo: pseudo.trim() || 'Anonyme' }),
      toggleFavLine: (code: string) =>
        set((s) => ({ favLines: s.favLines.includes(code) ? s.favLines.filter((c) => c !== code) : [...s.favLines, code] })),
      toggleFavStop: (id: string) =>
        set((s) => ({ favStops: s.favStops.includes(id) ? s.favStops.filter((c) => c !== id) : [...s.favStops, id] })),
      /** Remet un élément retiré à sa place, sans toucher aux changements faits depuis. */
      restore: (key: 'favLines' | 'favStops' | 'sortie', id: string, index: number) =>
        set((s) => {
          const list = s[key].filter((x) => x !== id)
          list.splice(index, 0, id)
          return { [key]: list }
        }),
      setPseudo: (pseudo: string) => set({ pseudo }),
      setSavedPlaces: (savedPlaces: SavedPlace[]) => set({ savedPlaces }),
      setActiveTrip: (activeTrip?: ActiveTrip) => set({ activeTrip }),
      setWheel: (wheel: string[]) => set({ wheel }),
      /**
       * Consomme un tirage et renvoie l'activité tirée (ou null si limite atteinte ou aucun candidat).
       * Si `eligibleIds` est fourni (filtrage actif), le tirage privilégie ces activités.
       */
      spin: (eligibleIds?: string[]): string | null => {
        const s = stateRef.current
        const today = currentSpinDay()
        const spinsLeft = s.spinsDay !== today ? config.dailySpins : s.spinsLeft
        if (spinsLeft <= 0 || s.wheel.length === 0) return null

        const notInSortie = s.wheel.filter((id) => !s.sortie.includes(id))
        if (notInSortie.length === 0) return null

        const filteredPool = eligibleIds?.length ? notInSortie.filter((id) => eligibleIds.includes(id)) : notInSortie
        const from = filteredPool.length > 0 ? filteredPool : notInSortie
        const picked = from[Math.floor(Math.random() * from.length)]
        const next = {
          spinsLeft: spinsLeft - 1,
          spinsDay: today,
          draws: [{ activityId: picked, status: 'proposée' as const, at: now() }, ...s.draws].slice(0, 8),
        }
        stateRef.current = { ...s, ...next }
        set(next)
        return picked
      },
      resolveDraw: (activityId: string, status: 'ajoutée' | 'relancée') =>
        set((s) => {
          const draws = [...s.draws]
          const i = draws.findIndex((d) => d.activityId === activityId && d.status === 'proposée')
          if (i >= 0) draws[i] = { ...draws[i], status }
          return { draws, sortie: status === 'ajoutée' && !s.sortie.includes(activityId) ? [...s.sortie, activityId] : s.sortie }
        }),
      clearPendingDraws: () =>
        set((s) => ({
          draws: s.draws.map((d) => (d.status === 'proposée' ? { ...d, status: 'relancée' as const } : d)),
        })),
      addToSortie: (activityId: string) =>
        set((s) => ({ sortie: s.sortie.includes(activityId) ? s.sortie : [...s.sortie, activityId] })),
      removeFromSortie: (activityId: string) => set((s) => ({ sortie: s.sortie.filter((id) => id !== activityId) })),
      setSortie: (sortie: string[]) => set({ sortie }),
      clearSortie: () => set({ sortie: [] }),
      setOutingDeparture: (outingDeparture: string) => set({ outingDeparture }),
      setOutingDuration: (activityId: string, minutes: number) =>
        set((s) => ({ outingDurations: { ...s.outingDurations, [activityId]: Math.max(15, Math.min(240, minutes)) } })),
      addCo2Saved: (kg: number) =>
        set((s) => ({ co2BonusKg: Math.round((s.co2BonusKg + Math.max(0, kg)) * 100) / 100 })),
      launchSortie: (co2SavedKg?: number) =>
        set((s) => {
          const names = s.sortie.map((id) => activityById(id)?.shortName ?? id).join(' + ')
          const saved = co2SavedKg ?? Math.round(s.sortie.length * config.outing.co2PerTripKg * 10) / 10
          return {
            co2BonusKg: Math.round((s.co2BonusKg + saved) * 100) / 100,
            history: [
              {
                id: crypto.randomUUID(),
                kind: 'sortie',
                title: `Sortie : ${names}`,
                sub: `Composée avec la roue · ${s.sortie.length} étape${s.sortie.length > 1 ? 's' : ''} · ${saved.toLocaleString('fr-FR')} kg CO₂ économisés`,
                day: 'Aujourd’hui',
                time: now(),
              },
              ...s.history,
            ],
          }
        }),
      rememberSearch: (q: string) =>
        set((s) => ({ activitySearches: [q, ...s.activitySearches.filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(0, 6) })),
      forgetSearch: (q?: string) => set((s) => ({ activitySearches: q ? s.activitySearches.filter((x) => x !== q) : [] })),
      setIssueFilters: (issueFilters: IssueType[]) => set({ issueFilters }),
      setActivityFilters: (activityFilters: string[], maxDistance: number) => set({ activityFilters, maxDistance }),
      // Préférences seulement : l'envoi réel des notifications sera branché plus tard.
      setTripAlerts: (tripAlerts: TripAlerts) => set({ tripAlerts }),
      addHistory,
      reset: () => setState({ ...initial, onboarded: true, spinsLeft: config.dailySpins, spinsDay: currentSpinDay() }),
      resetAll: () => setState({ ...initial, spinsDay: currentSpinDay() }),
    }
  }, [initial, config.dailySpins, config.outing.co2PerTripKg, activityById])

  return { ...state, ...actions }
}

type Store = ReturnType<typeof useAppState>
const Ctx = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const store = useAppState()
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>
}

export function useStore() {
  const s = useContext(Ctx)
  if (!s) throw new Error('useStore doit être utilisé dans <StoreProvider>')
  return s
}

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useData } from '@/api/data-provider'
import type { HistoryItem, IssueType, TripAlerts, UserDefaults } from '@/api/types'

export type { Draw, HistoryItem, HistoryKind } from '@/api/types'

// État de l'application gardé sur l'appareil (pas de compte : cf. maquette, écran Compte).
// Les valeurs initiales viennent de l'API (GET /me/defaults).

type State = UserDefaults & { onboarded: boolean }

const KEY = 'bougez-nantes-v2.1'

function load(initial: State): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...initial, ...JSON.parse(raw) }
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
  const [initial] = useState<State>(() => ({ ...userDefaults, onboarded: false }))
  const [state, setState] = useState<State>(() => load(initial))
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
      setWheel: (wheel: string[]) => set({ wheel }),
      /** Consomme un tirage et renvoie l'activité tirée (ou null si la limite est atteinte). */
      spin: (): string | null => {
        const s = stateRef.current
        if (s.spinsLeft <= 0 || s.wheel.length === 0) return null
        const pool = s.wheel.filter((id) => !s.sortie.includes(id))
        const from = pool.length ? pool : s.wheel
        const picked = from[Math.floor(Math.random() * from.length)]
        const next = { spinsLeft: s.spinsLeft - 1, draws: [{ activityId: picked, status: 'proposée' as const, at: now() }, ...s.draws].slice(0, 8) }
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
      addToSortie: (activityId: string) =>
        set((s) => ({ sortie: s.sortie.includes(activityId) ? s.sortie : [...s.sortie, activityId] })),
      removeFromSortie: (activityId: string) => set((s) => ({ sortie: s.sortie.filter((id) => id !== activityId) })),
      launchSortie: () =>
        set((s) => {
          const names = s.sortie.map((id) => activityById(id)?.shortName ?? id).join(' + ')
          return {
            history: [
              { id: crypto.randomUUID(), kind: 'sortie', title: `Sortie : ${names}`, sub: `Composée avec la roue · ${s.sortie.length} étape${s.sortie.length > 1 ? 's' : ''}`, day: 'Aujourd’hui', time: now() },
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
      reset: () => setState({ ...initial, onboarded: true, spinsLeft: config.dailySpins }),
      resetAll: () => setState(initial),
    }
  }, [initial, config.dailySpins, activityById])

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

import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { ACTIVITIES, DAILY_SPINS, ISSUE_TYPES, WHEEL_DEFAULT, type IssueType } from '@/data'

// État de l'application gardé sur l'appareil (pas de compte : cf. maquette, écran Compte).

export type Draw = { activityId: string; status: 'ajoutée' | 'relancée' | 'proposée'; at: string }
export type HistoryKind = 'trajet' | 'sortie' | 'activité' | 'signalement'
export type HistoryItem = { id: string; kind: HistoryKind; title: string; sub: string; day: string; time: string }

type State = {
  onboarded: boolean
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
  history: HistoryItem[]
}

const INITIAL: State = {
  onboarded: false,
  pseudo: 'Léa_44',
  favLines: ['C6', 'C4'],
  favStops: ['chantrerie', 'cirque'],
  wheel: WHEEL_DEFAULT,
  spinsLeft: 3,
  draws: [
    { activityId: 'bowling', status: 'ajoutée', at: '13:12' },
    { activityId: 'karting', status: 'relancée', at: '13:11' },
  ],
  sortie: ['bowling'],
  activitySearches: ['Bowling', 'Escape game', 'Bar à jeux', 'Musée d’arts'],
  issueFilters: ['Ligne bloquée', 'Comportement dangereux', 'Accident', 'Obstacle'],
  activityFilters: ['Activités en groupe', 'Activités sportives', 'Inclure les activités déjà faites'],
  maxDistance: 4.5,
  history: [
    { id: 'h1', kind: 'trajet', title: 'Ma position → IMT Atlantique', sub: 'Trajet · C6 › T2 · 47 min', day: 'Aujourd’hui', time: '10:55' },
    { id: 'h2', kind: 'sortie', title: 'Sortie : Bowling', sub: 'Composée avec la roue · 1 étape', day: 'Aujourd’hui', time: '13:12' },
    { id: 'h3', kind: 'signalement', title: 'Retard signalé · T1 Commerce', sub: 'Signalement · confirmé par 4 usagers', day: 'Hier', time: '18:20' },
    { id: 'h4', kind: 'trajet', title: 'Gare de Nantes → Maison', sub: 'Trajet · T1 · 22 min', day: 'Hier', time: '17:48' },
    { id: 'h5', kind: 'activité', title: 'Escape game', sub: 'Activité · 12 rue Malicieuse', day: 'Samedi 7 déc.', time: '15:00' },
  ],
}

const KEY = 'bougez-nantes-v2.1'

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return { ...INITIAL, ...JSON.parse(raw) }
  } catch {
    // stockage indisponible (navigation privée) : on repart de l'état initial
  }
  return INITIAL
}

function now() {
  return new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
}

function useAppState() {
  const [state, setState] = useState<State>(load)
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
          const names = s.sortie.map((id) => ACTIVITIES.find((a) => a.id === id)?.name.split(' de ')[0]).join(' + ')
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
      addHistory,
      reset: () => setState({ ...INITIAL, onboarded: true, spinsLeft: DAILY_SPINS }),
      resetAll: () => setState(INITIAL),
    }
  }, [])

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

export const ALL_ISSUE_TYPES = ISSUE_TYPES

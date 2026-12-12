import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { api } from './client'
import { useQuery } from './use-query'
import type { Activity, AppConfig, CategoryStyle, IssueType, Line, UserDefaults } from './types'

/**
 * Données de référence utilisées partout (lignes, activités, configuration…).
 * Elles sont chargées une fois au démarrage ; les données propres à un écran
 * sont chargées par l'écran lui-même avec `useQuery`.
 */
export type ReferenceData = {
  config: AppConfig
  lines: Line[]
  activities: Activity[]
  categories: CategoryStyle[]
  issueTypes: IssueType[]
  userDefaults: UserDefaults
  lineByCode: (code: string) => Line | undefined
  activityById: (id: string) => Activity | undefined
  categoryStyle: (name: string) => CategoryStyle
}

const FALLBACK_STYLE = { fg: '#475467', bg: '#F2F4F7' }

const Ctx = createContext<ReferenceData | null>(null)

export function DataProvider({ children, fallback }: { children: ReactNode; fallback: (state: { error?: Error; retry: () => void }) => ReactNode }) {
  const queries = {
    config: useQuery('config', api.config),
    lines: useQuery('lines', api.lines),
    activities: useQuery('activities', api.activities),
    categories: useQuery('categories', api.categories),
    issueTypes: useQuery('issueTypes', api.issueTypes),
    userDefaults: useQuery('userDefaults', api.userDefaults),
  }
  const { config, lines, activities, categories, issueTypes, userDefaults } = queries

  const value = useMemo<ReferenceData | null>(() => {
    if (!config.data || !lines.data || !activities.data || !categories.data || !issueTypes.data || !userDefaults.data) return null
    const lineMap = new Map(lines.data.map((l) => [l.code, l]))
    const activityMap = new Map(activities.data.map((a) => [a.id, a]))
    const categoryMap = new Map(categories.data.map((c) => [c.name, c]))
    return {
      config: config.data,
      lines: lines.data,
      activities: activities.data,
      categories: categories.data,
      issueTypes: issueTypes.data,
      userDefaults: userDefaults.data,
      lineByCode: (code) => lineMap.get(code),
      activityById: (id) => activityMap.get(id),
      categoryStyle: (name) => categoryMap.get(name) ?? { name, ...FALLBACK_STYLE },
    }
  }, [config.data, lines.data, activities.data, categories.data, issueTypes.data, userDefaults.data])

  if (!value) {
    const all = Object.values(queries)
    const error = all.find((q) => q.error)?.error
    return fallback({ error, retry: () => all.filter((q) => q.error).forEach((q) => q.retry()) })
  }
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useData() {
  const d = useContext(Ctx)
  if (!d) throw new Error('useData doit être utilisé dans <DataProvider>')
  return d
}

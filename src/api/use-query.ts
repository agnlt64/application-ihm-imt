import { useEffect, useState } from 'react'

// Petit cache de requêtes : une même ressource n'est chargée qu'une fois par session.
const cache = new Map<string, Promise<unknown>>()

export type Query<T> = { data?: T; error?: Error; loading: boolean; retry: () => void }

export function useQuery<T>(key: string, fetcher: () => Promise<T>): Query<T> {
  const [state, setState] = useState<{ key: string; attempt: number; data?: T; error?: Error }>({ key, attempt: 0 })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let alive = true
    let promise = cache.get(key) as Promise<T> | undefined
    if (!promise) {
      promise = fetcher()
      cache.set(key, promise)
      // en cas d'échec, on retente au prochain montage / « Réessayer »
      promise.catch(() => cache.delete(key))
    }
    promise.then(
      (data) => alive && setState({ key, attempt, data }),
      (error: Error) => alive && setState({ key, attempt, error }),
    )
    return () => {
      alive = false
    }
    // `fetcher` est recréé à chaque rendu : la clé identifie la ressource.
  }, [key, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const current = state.key === key && state.attempt === attempt ? state : undefined
  return {
    data: current?.data,
    error: current?.error,
    loading: !current || (!current.data && !current.error),
    retry: () => setAttempt((a) => a + 1),
  }
}

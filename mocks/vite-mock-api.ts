import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import type { Plugin } from 'vite'

/** Dossier des réponses simulées, partagé avec les tests Cypress (fixtures). */
export const MOCKS_DIR = path.resolve(import.meta.dirname, 'api')

/**
 * Convention : `GET /api/<chemin>` répond avec le contenu de `mocks/api/<chemin>.json`
 * (les paramètres de requête sont ignorés). Ex. : `/api/stops/nearby` → `mocks/api/stops/nearby.json`.
 */
export function mockFileFor(pathname: string, prefix = '/api') {
  if (!pathname.startsWith(`${prefix}/`)) return null
  const rel = pathname.slice(prefix.length + 1).replace(/\/$/, '')
  const file = path.resolve(MOCKS_DIR, `${rel}.json`)
  // pas de sortie du dossier des mocks (../)
  return file.startsWith(MOCKS_DIR + path.sep) ? file : null
}

/** Sert les mocks sur /api pendant `vite` (mode dev uniquement). */
export function mockApi({ prefix = '/api', delay = 0 }: { prefix?: string; delay?: number } = {}): Plugin {
  return {
    name: 'mock-api',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = new URL(req.url ?? '/', 'http://localhost')
        const file = mockFileFor(url.pathname, prefix)
        if (!file) return next()
        const send = () => {
          if (req.method !== 'GET' || !existsSync(file)) {
            res.statusCode = existsSync(file) ? 405 : 404
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
            res.end(JSON.stringify({ error: res.statusCode === 404 ? `Pas de mock pour ${url.pathname}` : 'Méthode non simulée' }))
            return
          }
          res.setHeader('Content-Type', 'application/json; charset=utf-8')
          res.end(readFileSync(file))
        }
        if (delay) setTimeout(send, delay)
        else send()
      })
    },
  }
}

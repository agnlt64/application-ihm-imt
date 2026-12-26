import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { mockApi } from './mocks/vite-mock-api.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  // En dev, l'API est simulée par les fichiers de mocks/api tant qu'aucun back n'est
  // configuré (VITE_API_URL) ou que les mocks ne sont pas coupés (VITE_API_MOCKS=false).
  const useMocks = !env.VITE_API_URL && env.VITE_API_MOCKS !== 'false'
  return {
    plugins: [react(), tailwindcss(), useMocks && mockApi()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, './src'),
      },
    },
  }
})

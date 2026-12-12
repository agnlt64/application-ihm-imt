import { defineConfig } from 'cypress'

export default defineConfig({
  e2e: {
    // Serveur de test lancé par `npm run test:e2e` (mocks Vite coupés : seules les
    // interceptions Cypress répondent à /api, cf. cypress/support/commands.ts).
    baseUrl: 'http://localhost:5174',
    // Les réponses de l'API simulée sont les mêmes fichiers que ceux du mode dev.
    fixturesFolder: 'mocks/api',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    supportFile: 'cypress/support/e2e.ts',
    viewportWidth: 430,
    viewportHeight: 932,
    video: false,
  },
})

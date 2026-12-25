/// <reference types="cypress" />

// Clé du stockage local de l'app (cf. src/store.tsx).
const STORAGE_KEY = 'bougez-nantes-v2.1'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cypress {
    interface Chainable {
      /**
       * Simule l'API : `GET /api/<chemin>` répond avec la fixture `mocks/api/<chemin>.json`
       * (mêmes fichiers que le mode dev). Chaque requête reçoit l'alias `<chemin>` où
       * les « / » sont remplacés par des « - » (ex. `@stops-nearby`, `@me-defaults`).
       * Une interception déclarée ensuite (cy.intercept) est prioritaire.
       */
      mockApi(): Chainable<null>
      /** Ouvre l'app sur `path` avec un état local initial (par défaut : bienvenue déjà passée). */
      visitApp(path?: string, state?: Record<string, unknown>): Chainable<AUTWindow>
    }
  }
}

/** Remplace le fond de carte en ligne : un simple aplat de couleur, aucun appel à l'extérieur. */
export const FAKE_BASEMAP = {
  version: 8,
  sources: {},
  layers: [{ id: 'fond-de-test', type: 'background', paint: { 'background-color': '#dde6ee' } }],
}

Cypress.Commands.add('mockApi', () => {
  cy.intercept('https://tiles.openfreemap.org/**', { statusCode: 404 })
  cy.intercept('https://tiles.openfreemap.org/styles/*', { body: FAKE_BASEMAP }).as('fond-de-carte')
  cy.intercept({ method: 'GET', pathname: /^\/api\// }, (req) => {
    const resource = new URL(req.url).pathname.replace(/^\/api\//, '').replace(/\/$/, '')
    req.alias = resource.replaceAll('/', '-')
    req.reply({ fixture: `${resource}.json` })
  })
})

Cypress.Commands.add('visitApp', (path = '/', state = { onboarded: true }) =>
  cy.visit(path, {
    onBeforeLoad(win) {
      win.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
    },
  }),
)

export {}

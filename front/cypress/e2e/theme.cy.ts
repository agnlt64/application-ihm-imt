import type { Map as MapLibreMap } from 'maplibre-gl'

const DARK_BASEMAP = {
  version: 8,
  sources: {},
  layers: [{ id: 'fond-sombre-de-test', type: 'background', paint: { 'background-color': '#111111' } }],
}

/** Thème réglé sur l'appareil. */
const deviceTheme = (value: 'light' | 'dark' | '') =>
  Cypress.automation('remote:debugger:protocol', {
    command: 'Emulation.setEmulatedMedia',
    params: { features: [{ name: 'prefers-color-scheme', value }] },
  })

const choose = (label: string) => cy.contains('[aria-label="Thème"] [role=radio]', label).click().should('have.attr', 'aria-checked', 'true')
const expectDark = (dark: boolean) => {
  cy.get('html').should(dark ? 'have.class' : 'not.have.class', 'dark')
  // la couleur affichée change vraiment, pas seulement la classe
  cy.get('nav[aria-label="Navigation principale"]').should(($nav) => {
    const [r] = getComputedStyle($nav[0]).backgroundColor.match(/\d+/g)!.map(Number)
    expect(r < 128, 'fond sombre').to.eq(dark)
  })
}
const expectLayer = (id: string) =>
  cy.window().should((win) => {
    const map = (win as unknown as { carte?: MapLibreMap }).carte
    expect(map?.getLayer(id), `couche ${id}`).to.exist
    expect(map?.getLayer('trajet-ligne'), 'tracé du trajet').to.exist
  })

describe('Thème', () => {
  beforeEach(() => {
    cy.wrap(null).then(() => deviceTheme('light'))
    cy.intercept('https://tiles.openfreemap.org/styles/dark', { body: DARK_BASEMAP }).as('fond-sombre')
  })
  after(() => {
    cy.wrap(null).then(() => deviceTheme(''))
  })

  it('suit l’appareil par défaut, y compris quand il change', () => {
    cy.visitApp('/compte/reglages')
    cy.contains('[aria-label="Thème"] [role=radio]', 'Système').should('have.attr', 'aria-checked', 'true')
    expectDark(false)
    cy.wrap(null).then(() => deviceTheme('dark'))
    expectDark(true)
  })

  it('le choix clair ou sombre l’emporte sur l’appareil et est conservé', () => {
    cy.visitApp('/compte/reglages')
    choose('Sombre')
    expectDark(true)
    cy.reload()
    expectDark(true)
    cy.contains('[aria-label="Thème"] [role=radio]', 'Sombre').should('have.attr', 'aria-checked', 'true')

    cy.wrap(null).then(() => deviceTheme('dark'))
    choose('Clair')
    expectDark(false)
    choose('Système')
    expectDark(true)
  })

  it('est appliqué avant le chargement de l’application', () => {
    cy.intercept('GET', '/api/config', { fixture: 'config.json', delay: 1000 })
    cy.visit('/', {
      onBeforeLoad: (win) => win.localStorage.setItem('bougez-nantes-theme', 'dark'),
      onLoad: (win) => expect(win.document.documentElement.classList.contains('dark')).to.eq(true),
    })
  })

  it('change aussi le fond de carte, sans perdre le trajet', () => {
    cy.visitApp('/trajet/t1-c6')
    expectLayer('fond-de-test')
    cy.wrap(null).then(() => deviceTheme('dark'))
    cy.wait('@fond-sombre')
    expectLayer('fond-sombre-de-test')
    cy.window().should((win) => {
      const map = (win as unknown as { carte: MapLibreMap }).carte
      expect(map.queryRenderedFeatures({ layers: ['trajet-ligne'] })).to.have.length.greaterThan(0)
    })
  })
})

import type { Trip } from '../../src/api/types'

const TRIP_ID = 't1-c6'

describe('Suivi d’un trajet', () => {
  beforeEach(() => {
    cy.fixture<Trip>(`trips/${TRIP_ID}`).as('trip')
  })

  it('affiche la destination', function () {
    cy.visitApp(`/trajet/${TRIP_ID}`)
    cy.contains('h1', `Vers ${(this.trip as Trip).to}`)
  })

  it('se démarre, avance étape par étape jusqu’à l’arrivée', function () {
    const { steps, to }: Trip = this.trip
    const count = steps.length - 1
    cy.visitApp(`/trajet/${TRIP_ID}`)
    cy.contains('button', 'Démarrer').click()
    steps.slice(0, -1).forEach((s, i) => {
      cy.get('section[aria-label="Étape en cours"]').should('contain', `Étape ${i + 1} sur ${count}`).and('contain', `jusqu’à ${steps[i + 1].place}`)
      if (s.line) cy.get('section[aria-label="Étape en cours"]').should('contain', `rendre ${s.line} ${s.direction}`)
      cy.get('li[aria-current=step]').should('have.length', 1).and('contain', s.time)
      cy.contains('button', i < count - 1 ? 'Étape suivante' : 'Je suis arrivé').click()
    })
    cy.contains(`Vous êtes arrivé à destination : ${to}`)
    cy.location('pathname').should('eq', '/')
    cy.contains('Trajet en cours').should('not.exist')
  })

  it('se reprend depuis l’accueil à la même étape, puis s’arrête', function () {
    const { to }: Trip = this.trip
    cy.visitApp(`/trajet/${TRIP_ID}`)
    cy.contains('button', 'Démarrer').click()
    cy.contains('button', 'Étape suivante').click()
    cy.contains('Étape 2 sur')
    cy.visit('/')
    cy.contains('button', 'Trajet en cours').should('contain', `Vers ${to}`).click()
    cy.contains('Étape 2 sur')
    cy.contains('button', 'Étape précédente').click()
    cy.contains('Étape 1 sur')
    cy.contains('button', 'Étape précédente').should('be.disabled')
    cy.contains('button', 'Arrêter le trajet').click()
    cy.contains('button', 'Démarrer')
    cy.visit('/')
    cy.contains('Rechercher un itinéraire')
    cy.contains('Trajet en cours').should('not.exist')
  })

  it('un trajet à pied se démarre aussi', () => {
    cy.visitApp('/trajet/a-pied')
    cy.contains('button', 'Démarrer').click()
    cy.contains('Étape 1 sur 1')
    cy.contains('button', 'Je suis arrivé')
  })

  it('fermer revient à la liste des trajets', () => {
    cy.visitApp('/itineraire/resultats?to=IMT Atlantique')
    cy.contains('button', 'Recommandé').click()
    cy.contains('h1', 'Vers')
    cy.get('[aria-label="Fermer le trajet"]').click()
    cy.location('pathname').should('eq', '/itineraire/resultats')
    cy.contains('button', 'Recommandé')
  })
})

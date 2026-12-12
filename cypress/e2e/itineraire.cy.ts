import type { Itineraries, Place, Trip } from '../../src/api/types'

describe('Itinéraires', () => {
  it('propose l’historique, filtre à la saisie et lance la recherche', () => {
    cy.fixture<Place[]>('places/history').then((history) => {
      cy.visitApp('/itineraire')
      cy.contains('h2', 'Historique')
      history.forEach((h) => cy.contains('button', h.title).should('contain', h.sub))

      const target = history[history.length - 1]
      cy.get('input[placeholder="Gare, station, adresse"]').type(target.title)
      cy.contains('h2', 'Suggestions')
      cy.contains('button', target.title).click()

      cy.wait('@itineraries').its('request.query.to').should('eq', target.title)
      cy.location('search').should('include', `to=${encodeURIComponent(target.title)}`)
    })
  })

  it('affiche les trajets en transport et à pied renvoyés par l’API', () => {
    cy.fixture<Itineraries>('itineraries').then(({ transit, walk }) => {
      cy.visitApp('/itineraire/resultats?to=Commerce')
      transit.forEach((it) => {
        cy.contains('button', it.note).should('contain', `${it.duration} min`).and('contain', `${it.depart} → ${it.arrive}`)
      })
      cy.contains('button', transit[0].note).should('contain', 'Recommandé')

      cy.contains('[role=tab]', 'À pied').click()
      cy.contains(`${walk.distanceKm.toLocaleString('fr-FR')} km · ${walk.co2Grams} g de CO₂`)
    })
  })

  it('choisir un trajet l’ajoute à l’historique et affiche ses étapes', () => {
    cy.fixture<Itineraries>('itineraries').then(({ transit }) => {
      cy.visitApp('/itineraire/resultats?to=Commerce')
      cy.contains('button', transit[0].note).click()
      cy.location('pathname').should('eq', '/trajet')

      cy.fixture<Trip>('trips/current').then((trip) => {
        cy.contains(`${trip.duration} min`)
        cy.contains(`${trip.depart} → ${trip.arrive}`)
        trip.steps.forEach((s) => {
          cy.contains('li', s.place).should('contain', s.time)
          if (s.walk) cy.contains('li', s.place).should('contain', `Marcher ${s.walk.meters} m · ${s.walk.minutes} min`)
          if (s.direction) cy.contains('li', s.place).should('contain', s.direction)
          if (s.departures) cy.contains('li', s.place).should('contain', `Départ ${s.departures[0]}`)
        })
      })

      cy.visit('/compte/historique')
      cy.contains(`Ma position → Commerce`).parent().should('contain', `${transit[0].duration} min`)
    })
  })
})

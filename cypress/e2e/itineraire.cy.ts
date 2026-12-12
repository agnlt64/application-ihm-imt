import type { Itineraries, Itinerary, Place, Trip } from '../../src/api/types'

const byMin = (list: Itinerary[], key: (it: Itinerary) => number) => list.reduce((best, it) => (key(it) < key(best) ? it : best))
const gramsFr = (g: number) => g.toLocaleString('fr-FR')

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
      cy.location('search').should((search) => expect(new URLSearchParams(search).get('to')).to.eq(target.title))
    })
  })

  it('affiche les trajets en transport et à pied renvoyés par l’API', () => {
    cy.fixture<Itineraries>('itineraries').then(({ transit }) => {
      cy.visitApp('/itineraire/resultats?to=Commerce')
      transit.forEach((it) => {
        cy.contains('button', it.note).should('contain', `${it.duration} min`).and('contain', `${it.depart} → ${it.arrive}`)
      })
    })
  })

  it('affiche le CO₂ de chaque trajet et distingue le plus rapide et le moins émetteur', () => {
    cy.fixture<Itineraries>('itineraries').then(({ transit }) => {
      const fastest = byMin(transit, (it) => it.duration)
      const greenest = byMin(transit, (it) => it.co2Grams)
      // le jeu de données doit illustrer le cas où ce ne sont pas les mêmes trajets
      expect(greenest.id, 'trajet le moins émetteur').not.to.eq(fastest.id)
      cy.visitApp('/itineraire/resultats?to=Commerce')

      transit.forEach((it) => cy.contains('button', it.note).should('contain', `${gramsFr(it.co2Grams)} g de CO₂`))
      cy.contains('button', fastest.note).should('contain', 'Recommandé').and('not.contain', 'Moins de CO₂')
      cy.contains('button', greenest.note).should('contain', 'Moins de CO₂').and('not.contain', 'Recommandé')
      cy.contains('Recommandé').should('have.length', 1)
      cy.contains('Moins de CO₂').should('have.length', 1)
    })
  })

  it('cumule les deux mentions quand le plus rapide est aussi le moins émetteur', () => {
    cy.fixture<Itineraries>('itineraries').then((data) => {
      const fastest = byMin(data.transit, (it) => it.duration)
      const transit = data.transit.map((it) => ({ ...it, co2Grams: it.id === fastest.id ? 1 : it.co2Grams }))
      cy.intercept('GET', '/api/itineraries*', { body: { ...data, transit } })
      cy.visitApp('/itineraire/resultats?to=Commerce')
      cy.contains('button', fastest.note).should('contain', 'Recommandé').and('contain', 'Moins de CO₂')
    })
  })

  it('à pied, affiche le CO₂ économisé par rapport au trajet le plus rapide', () => {
    cy.fixture<Itineraries>('itineraries').then(({ transit, walk }) => {
      const fastest = byMin(transit, (it) => it.duration)
      cy.visitApp('/itineraire/resultats?to=Commerce')
      cy.contains('[role=tab]', 'À pied').click()
      cy.contains(`${walk.distanceKm.toLocaleString('fr-FR')} km`)
      cy.contains(`${gramsFr(fastest.co2Grams - walk.co2Grams)} g de CO₂ économisés par rapport au trajet le plus rapide`)
      // l'ancien affichage « 0 g de CO₂ » a disparu (nombre exact, pas « 420 g » qui le contient)
      cy.contains(new RegExp(`(^|\\s)${walk.co2Grams} g de CO₂`)).should('not.exist')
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

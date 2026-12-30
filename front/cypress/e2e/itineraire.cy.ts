import type { Itineraries, Itinerary, Place, Trip } from '../../src/api/types'

const byMin = (list: Itinerary[], key: (it: Itinerary) => number) => list.reduce((best, it) => (key(it) < key(best) ? it : best))
// au-delà d'un kilo, l'app passe en kg
const co2Fr = (g: number) => (g < 1000 ? `${g.toLocaleString('fr-FR')} g` : `${(g / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`)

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

      transit.forEach((it) => cy.contains('button', it.note).should('contain', `${co2Fr(it.co2Grams)} de CO₂`))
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
      cy.contains(`${co2Fr(fastest.co2Grams - walk.co2Grams)} de CO₂ économisés par rapport au trajet le plus rapide`)
      // l'ancien affichage « 0 g de CO₂ » a disparu (nombre exact, pas « 420 g » qui le contient)
      cy.contains(new RegExp(`(^|\\s)${walk.co2Grams} g de CO₂`)).should('not.exist')
    })
  })

  it('chaque trajet proposé ouvre son propre détail, avec ses étapes', () => {
    cy.fixture<Itineraries>('itineraries').then(({ transit }) => {
      transit.forEach((it) => {
        cy.visitApp('/itineraire/resultats?to=IMT Atlantique')
        cy.contains('button', it.note).click()
        cy.location('pathname').should('eq', `/trajet/${it.id}`)
        cy.fixture<Trip>(`trips/${it.id}`).then((trip) => {
          // le résumé et le détail doivent raconter le même trajet
          expect({ duration: trip.duration, depart: trip.depart, arrive: trip.arrive, segments: trip.segments }).to.deep.eq({
            duration: it.duration,
            depart: it.depart,
            arrive: it.arrive,
            segments: it.segments,
          })
          cy.contains(`${trip.duration} min`)
          cy.contains(`${trip.depart} → ${trip.arrive}`)
          trip.steps.forEach((s) => {
            // par son titre : « Beaujoire » figure aussi dans « vers Beaujoire »
            const step = () => cy.get(`li [title="Voir ${s.place} sur la carte"]`).parent()
            step().should('contain', s.time)
            if (s.walk) step().should('contain', `Marcher ${s.walk.meters} m · ${s.walk.minutes} min`)
            if (s.direction) step().should('contain', s.direction)
            if (s.departures) step().should('contain', `Départ ${s.departures[0]}`)
          })
        })
      })
    })
  })

  it('le trajet à pied ouvre aussi son détail', () => {
    cy.fixture<Itineraries>('itineraries').then(({ walk }) => {
      cy.visitApp('/itineraire/resultats?to=IMT Atlantique')
      cy.contains('[role=tab]', 'À pied').click()
      cy.contains('[role=tabpanel] button', 'à pied').click()
      cy.location('pathname').should('eq', `/trajet/${walk.id}`)
      cy.contains('li', `Marcher ${walk.distanceKm.toLocaleString('fr-FR')} km`)
    })
  })

  it('choisir un trajet l’ajoute à l’historique', () => {
    cy.fixture<Itineraries>('itineraries').then(({ transit }) => {
      cy.visitApp('/itineraire/resultats?to=Commerce')
      cy.contains('button', transit[0].note).click()
      cy.location('pathname').should('eq', `/trajet/${transit[0].id}`)
      cy.visit('/compte/historique')
      cy.contains(`Ma position → Commerce`).parent().should('contain', `${transit[0].duration} min`)
    })
  })

  describe('choix de l’heure', () => {
    const at = (h: number, m: number) => cy.clock(new Date(2026, 5, 10, h, m).getTime(), ['Date'])

    it('s’ouvre sur l’heure actuelle, puis sur celle déjà choisie', () => {
      at(17, 42)
      cy.visitApp('/itineraire/resultats?to=Commerce')
      cy.contains('button', 'Quand').click()
      cy.get('[role=dialog] input[type=time]').should('have.value', '17:45').type('18:20')
      cy.contains('[role=dialog] button', 'Valider').click()
      cy.contains('button', 'Quand').should('contain', 'Départ aujourd’hui à 18:20').click()
      cy.get('[role=dialog] input[type=time]').should('have.value', '18:20')
      cy.contains('[role=dialog] button', 'Partir maintenant').click()
      cy.contains('button', 'Quand').should('contain', 'Maintenant')
    })

    it('passe au lendemain quand l’arrondi dépasse minuit', () => {
      at(23, 58)
      cy.visitApp('/itineraire/resultats?to=Commerce')
      cy.contains('button', 'Quand').click()
      cy.get('[role=dialog]').should('contain', 'Demain').find('input[type=time]').should('have.value', '00:00')
    })

    it('est conservée en revenant d’un trajet', () => {
      at(9, 0)
      cy.visitApp('/itineraire/resultats?to=Commerce')
      cy.contains('button', '+10 min').click()
      cy.contains('button', 'Quand').should('contain', '09:10')
      cy.contains('button', 'Recommandé').click()
      cy.get('[aria-label="Fermer le trajet"]').click()
      cy.location('pathname').should('eq', '/itineraire/resultats')
      cy.contains('button', 'Quand').should('contain', '09:10')
    })
  })
})

import type { Place, RecentTrip, SavedPlace, UserDefaults } from '../../src/api/types'

describe('Démarrage et accueil', () => {
  it('premier lancement : bienvenue avec le pseudo par défaut de l’API, puis accueil', () => {
    cy.fixture<UserDefaults>('me/defaults').then((defaults) => {
      cy.visit('/')
      cy.location('pathname').should('eq', '/bienvenue')
      cy.get('#pseudo').should('have.value', defaults.pseudo).clear().type('Testeur')
      cy.contains('button', 'Commencer').click()
      cy.location('pathname').should('eq', '/')
      cy.get('nav[aria-label="Navigation principale"]').contains('Compte').click()
      cy.contains('h1', 'Testeur')
    })
  })

  it('affiche les lieux enregistrés, les recherches et trajets récents', () => {
    cy.visitApp('/')
    cy.fixture<SavedPlace[]>('places/saved').each((p: SavedPlace) => {
      cy.contains('button', p.label).should('contain', `${p.duration} min · ${p.address}`)
    })
    cy.fixture<Place[]>('places/recent').each((p: Place) => {
      cy.contains('button', p.title).should('contain', p.sub)
    })
    cy.fixture<RecentTrip[]>('trips/recent').each((t: RecentTrip) => {
      cy.contains('button', `${t.from} → ${t.to}`).should('contain', `${t.duration} min`)
    })
  })

  it('un lieu enregistré lance la recherche d’itinéraire vers son adresse', () => {
    cy.fixture<SavedPlace[]>('places/saved').then(([place]) => {
      cy.visitApp('/')
      cy.contains('button', place.label).click()
      cy.wait('@itineraries').its('request.query.to').should('eq', place.address)
    })
  })

  it('montre un chargement tant que l’API ne répond pas', () => {
    cy.intercept('GET', '/api/config', { fixture: 'config.json', delay: 800 })
    cy.visitApp('/')
    cy.contains('[role=status]', 'Chargement')
    cy.contains('Rechercher un itinéraire')
  })

  it('signale une erreur serveur et permet de réessayer', () => {
    let fail = true
    cy.intercept('GET', '/api/config', (req) => {
      if (fail) req.reply({ statusCode: 500, body: {} })
      else req.reply({ fixture: 'config.json' })
    })
    cy.visitApp('/')
    cy.contains('[role=alert]', 'Impossible de joindre le serveur').then(() => {
      fail = false
    })
    cy.contains('button', 'Réessayer').click()
    cy.contains('Rechercher un itinéraire')
  })

  it('modifie puis supprime un lieu enregistré, avec annulation', () => {
    cy.fixture<SavedPlace[]>('places/saved').then(([place]) => {
      const menu = `[aria-label="Modifier ou supprimer ${place.label}"]`
      cy.visitApp('/')
      cy.get(menu).click()
      cy.location('pathname').should('eq', '/')
      cy.contains('[role=dialog] label', 'Adresse').find('input').should('have.value', place.address).clear().type('3 rue Crébillon')
      cy.contains('[role=dialog] button', 'Enregistrer').click()
      // la durée de l'ancienne adresse n'est plus affichée
      cy.contains('button', place.label).should('contain', '3 rue Crébillon').and('not.contain', `${place.duration} min`)

      cy.reload()
      cy.contains('button', place.label).should('contain', '3 rue Crébillon')
      cy.get(menu).click()
      cy.contains('[role=dialog] button', 'Supprimer').click()
      cy.get(menu).should('not.exist')
      cy.contains('[data-sonner-toast]', place.label).contains('button', 'Annuler').click()
      cy.get(menu).should('exist')
    })
  })
})

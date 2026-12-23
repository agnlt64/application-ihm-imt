import type { Place } from '../../src/api/types'

// « Ma position » : libellé de la position actuelle (absente de l'URL et de la requête API).
const MY_POSITION = 'Ma position'
const departure = () => cy.get('input[aria-label="Départ"]')
const arrival = () => cy.get('input[aria-label="Arrivée"]')

describe('Départ et arrivée', () => {
  beforeEach(function () {
    cy.fixture<Place[]>('places/history').as('history')
  })

  describe('saisie', () => {
    it('part de la position actuelle et propose de saisir l’arrivée', () => {
      cy.visitApp('/itineraire')
      departure().should('have.value', MY_POSITION)
      arrival().should('have.value', '').and('be.focused')
      cy.contains('h2', 'arrivée')
    })

    it('inverse les deux champs', function () {
      const [place]: Place[] = this.history
      cy.visitApp('/itineraire')
      arrival().type(place.title)
      cy.get('[aria-label="Inverser départ et arrivée"]').click()
      departure().should('have.value', place.title)
      arrival().should('have.value', MY_POSITION)
    })

    it('modifie le départ puis l’arrivée et lance la recherche', function () {
      const history: Place[] = this.history
      const [from, to] = [history[1], history[2]]
      cy.visitApp('/itineraire')

      departure().focus().should('have.value', MY_POSITION)
      cy.contains('h2', 'départ')
      // « Ma position » est sélectionné : la frappe le remplace
      departure().type(from.title).should('have.value', from.title)
      cy.contains('button', from.title).click()

      // le départ est rempli : on passe à l'arrivée, sans « Ma position » déjà proposé deux fois
      arrival().should('be.focused')
      cy.contains('button', to.title).click()

      cy.wait('@itineraries').its('request.query').should('deep.equal', { from: from.title, to: to.title })
      cy.location('pathname').should('eq', '/itineraire/resultats')
      cy.get(`[aria-label="Modifier départ : ${from.title}"]`)
      cy.get(`[aria-label="Modifier arrivée : ${to.title}"]`)
    })

    it('propose « Ma position » pour un champ tant que l’autre ne l’est pas', function () {
      const [place]: Place[] = this.history
      cy.visitApp('/itineraire')
      cy.contains('button', 'Position actuelle').should('not.exist')

      cy.get('[aria-label="Inverser départ et arrivée"]').click()
      departure().focus()
      cy.contains('button', 'Position actuelle').should('not.exist')
      departure().type(place.title)
      arrival().focus()
      cy.contains('button', 'Position actuelle').click()

      cy.wait('@itineraries').its('request.query').should('deep.equal', { from: place.title })
      cy.get(`[aria-label="Modifier arrivée : ${MY_POSITION}"]`)
    })

    it('valide au clavier depuis le champ arrivée', function () {
      const [place]: Place[] = this.history
      cy.visitApp('/itineraire')
      arrival().type(`${place.title}{enter}`)
      cy.wait('@itineraries').its('request.query').should('deep.equal', { to: place.title })
    })
  })

  describe('résultats', () => {
    it('inverse départ et arrivée et relance la recherche', function () {
      const [place]: Place[] = this.history
      cy.visitApp(`/itineraire/resultats?to=${encodeURIComponent(place.title)}`)
      cy.wait('@itineraries').its('request.query').should('deep.equal', { to: place.title })
      cy.get(`[aria-label="Modifier départ : ${MY_POSITION}"]`)

      cy.get('[aria-label="Inverser départ et arrivée"]').click()
      cy.wait('@itineraries').its('request.query').should('deep.equal', { from: place.title })
      cy.get(`[aria-label="Modifier départ : ${place.title}"]`)
      cy.get(`[aria-label="Modifier arrivée : ${MY_POSITION}"]`)
      cy.location('search').should('eq', `?${new URLSearchParams({ from: place.title })}`)

      cy.get('[aria-label="Inverser départ et arrivée"]').click()
      cy.get(`[aria-label="Modifier arrivée : ${place.title}"]`)
    })

    it('le trajet choisi garde le sens inversé dans l’historique', function () {
      const [place]: Place[] = this.history
      cy.visitApp(`/itineraire/resultats?from=${encodeURIComponent(place.title)}`)
      cy.get('[role=tabpanel] button').first().click()
      cy.location('pathname').should('match', /^\/trajet\/.+/)
      cy.visit('/compte/historique')
      cy.contains(`${place.title} → ${MY_POSITION}`)
    })

    it('ouvre la saisie sur le champ touché, avec les valeurs actuelles', function () {
      const history: Place[] = this.history
      const [from, to, other] = history
      cy.visitApp(`/itineraire/resultats?from=${encodeURIComponent(from.title)}&to=${encodeURIComponent(to.title)}`)
      cy.wait('@itineraries')

      cy.get(`[aria-label="Modifier départ : ${from.title}"]`).click()
      cy.location('pathname').should('eq', '/itineraire')
      departure().should('have.value', from.title).and('be.focused')
      arrival().should('have.value', to.title)

      departure().clear().type(other.title)
      cy.contains('button', other.title).click()
      cy.wait('@itineraries').its('request.query').should('deep.equal', { from: other.title, to: to.title })
    })

    it('renvoie vers la saisie sans départ ni arrivée', () => {
      cy.visitApp('/itineraire/resultats')
      cy.location('pathname').should('eq', '/itineraire')
      arrival().should('be.focused')
    })
  })
})

import type { HistoryItem, Leaderboard, UserDefaults, UserStats } from '../../src/api/types'

describe('Compte', () => {
  it('affiche le rang et le CO₂ économisé de l’API', () => {
    cy.fixture<UserStats>('me/stats').then((stats) => {
      cy.visitApp('/compte')
      cy.contains(stats.level.name)
      cy.contains(`Encore ${stats.level.remainingKg} kg de CO₂ économisés pour passer ${stats.level.next}`)
      cy.contains(`${stats.ranking.city} #${stats.ranking.position}`)
      cy.contains(`Top ${stats.ranking.topPercent} %`)
      if (stats.evolution.milestone) cy.contains(`${stats.evolution.milestone.label} atteint`)
      cy.get('svg[role=img][aria-label^="Évolution du CO₂"]').should('exist')
    })
  })

  it('signale une erreur de chargement et permet de réessayer', () => {
    cy.fixture<UserStats>('me/stats').then((stats) => {
      let fail = true
      cy.intercept('GET', '/api/me/stats', (req) => {
        if (fail) req.reply({ statusCode: 503, body: {} })
        else req.reply({ fixture: 'me/stats.json' })
      })
      cy.visitApp('/compte')
      cy.contains('[role=alert]', 'Impossible de charger les données').then(() => {
        fail = false
      })
      cy.contains('[role=alert]', 'Impossible de charger les données').click()
      cy.contains(stats.level.name)
    })
  })

  it('affiche le classement global', () => {
    cy.fixture<Leaderboard>('leaderboard').then((board) => {
      cy.fixture<UserDefaults>('me/defaults').then(({ pseudo }) => {
        cy.visitApp('/compte/classement')
        cy.contains(board.scope)
        board.entries.forEach((e) => {
          if (e.me) cy.contains(`Moi (${pseudo})`)
          else cy.contains(`${e.rank <= 3 ? `${e.rank}. ` : ''}${e.name}`)
        })
      })
    })
  })

  it('affiche et filtre l’historique', () => {
    cy.fixture<UserDefaults>('me/defaults').then(({ history }) => {
      cy.visitApp('/compte/historique')
      history.forEach((h) => cy.contains(h.title))
      cy.contains('button', 'Signalements').click()
      history.forEach((h: HistoryItem) => cy.contains(h.title).should(h.kind === 'signalement' ? 'exist' : 'not.exist'))
    })
  })

  describe('réglages', () => {
    it('modifie le pseudo', () => {
      cy.visitApp('/compte')
      cy.get('[aria-label="Réglages"]').click()
      cy.location('pathname').should('eq', '/compte/reglages')
      cy.get('#reglage-pseudo').clear()
      cy.contains('button', 'Enregistrer').should('be.disabled')
      cy.get('#reglage-pseudo').type('Nouveau{enter}')
      cy.contains('Pseudo enregistré')
      cy.get('[aria-label="Retour"]').click()
      cy.contains('h1', 'Nouveau')
    })

    it('ajoute une adresse, visible sur l’accueil', () => {
      cy.visitApp('/compte/reglages')
      cy.contains('button', 'Ajouter une adresse').click()
      cy.contains('[role=dialog] button', 'Enregistrer').should('be.disabled')
      cy.contains('[role=dialog] label', 'Nom').find('input').type('Piscine')
      cy.contains('[role=dialog] label', 'Adresse').find('input').type('Petit Port')
      cy.contains('[role=dialog] button', 'Enregistrer').click()
      cy.contains('button', 'Piscine').should('contain', 'Petit Port')
      cy.visit('/')
      cy.contains('button', 'Piscine').click()
      cy.wait('@itineraries').its('request.query.to').should('eq', 'Petit Port')
    })

    it('le délai de notification choisi est proposé sur un trajet', () => {
      cy.visitApp('/compte/reglages')
      cy.contains('[role=radio]', '5 min avant').click()
      cy.visit('/trajet/t1-c6')
      cy.get('[aria-label="Notifications d’arrivée"]').click()
      cy.contains('[role=dialog] [role=radio]', '5 min avant').should('have.attr', 'aria-checked', 'true')
    })

    it('demande confirmation avant de réinitialiser', () => {
      cy.fixture<UserDefaults>('me/defaults').then(({ pseudo }) => {
        cy.visitApp('/compte/reglages', { onboarded: true, pseudo: 'Testeur' })
        cy.contains('button', 'Réinitialiser la démo').click()
        cy.contains('[role=dialog] button', 'Garder mes données').click()
        cy.get('[role=dialog]').should('not.exist')
        cy.get('#reglage-pseudo').should('have.value', 'Testeur')

        cy.contains('button', 'Réinitialiser la démo').click()
        cy.contains('[role=dialog] button', 'Tout réinitialiser').click()
        cy.location('pathname').should('eq', '/')
        cy.visit('/compte')
        cy.contains('h1', pseudo)
      })
    })
  })
})

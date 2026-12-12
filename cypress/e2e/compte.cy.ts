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
})

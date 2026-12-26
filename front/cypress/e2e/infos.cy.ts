import type { IssueGroup, IssueType, UserDefaults } from '../../src/api/types'

describe('Infos trafic', () => {
  beforeEach(function () {
    cy.fixture<IssueGroup[]>('issues').as('groups')
    cy.fixture<IssueType[]>('issues/types').as('types')
    cy.fixture<UserDefaults>('me/defaults').as('defaults')
  })

  it('affiche les groupes et les problèmes correspondant aux filtres par défaut', function () {
    const groups: IssueGroup[] = this.groups
    const { issueFilters }: UserDefaults = this.defaults
    cy.visitApp('/infos')
    cy.contains('button', 'Filtrer les signalements').should('contain', issueFilters.length)

    groups.forEach((g) => {
      const shown = g.issues.filter((x) => issueFilters.includes(x.type))
      cy.contains('button', g.title).should('contain', g.total ?? shown.length)
      if (!g.defaultOpen) return
      shown.forEach((x) => cy.contains('button', x.title).should('contain', x.summary))
      g.issues.filter((x) => !issueFilters.includes(x.type)).forEach((x) => cy.contains(x.summary).should('not.exist'))
    })
  })

  it('le filtre propose les types de l’API et met à jour la liste', function () {
    const groups: IssueGroup[] = this.groups
    const types: IssueType[] = this.types
    const { issueFilters }: UserDefaults = this.defaults
    const hidden = groups.filter((g) => g.defaultOpen).flatMap((g) => g.issues).find((x) => !issueFilters.includes(x.type))!
    cy.visitApp('/infos')

    cy.contains('button', 'Filtrer les signalements').click()
    cy.get('[role=dialog]').within(() => {
      types.forEach((t) => cy.contains('label', t))
      cy.contains('label', hidden.type).click()
      cy.contains('button', 'Valider').click()
    })
    cy.contains('button', hidden.title).should('contain', hidden.summary)
  })

  it('ouvre le détail d’un problème', function () {
    const issue = (this.groups as IssueGroup[]).flatMap((g) => g.issues).find((x) => x.impactedStop)!
    cy.visitApp(`/infos/${issue.id}`)
    cy.contains('h1', `Ligne ${issue.line}`)
    if (issue.cause) cy.contains(issue.cause)
    if (issue.info) cy.contains(issue.info)
    cy.contains(issue.impactedStop!).should('exist')
    cy.contains(`Confirmé par ${issue.reports} signalements`)
    cy.contains('button', `Voir les horaires de la ${issue.line}`).click()
    cy.location('pathname').should('eq', '/horaires')
  })
})

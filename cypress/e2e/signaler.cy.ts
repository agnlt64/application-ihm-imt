import type { ReportLine, ReportType } from '../../src/api/types'

describe('Signaler un problème', () => {
  it('choisit un type puis une ligne et envoie le signalement', () => {
    cy.fixture<ReportType[]>('reports/types').then((types) => {
      cy.fixture<ReportLine[]>('reports/lines').then((lines) => {
        const type = types[1]
        const other = lines[lines.length - 1]

        cy.visitApp('/signaler')
        types.forEach((t) => cy.contains('button', t.label))
        cy.contains('button', type.label).click()
        cy.location('search').should('eq', `?type=${type.id}`)

        cy.contains('button', type.label).should('contain', 'Modifier')
        ;[...new Set(lines.map((l) => l.group))].forEach((g) => cy.contains('p', g))
        // par défaut, la ligne la plus pertinente (première renvoyée) est cochée
        cy.get('[role=radio][aria-checked=true]').should('have.attr', 'value', lines[0].line)

        cy.contains('label', other.direction).click()
        cy.get('[role=radio][aria-checked=true]').should('have.attr', 'value', other.line)
        cy.contains('button', 'Confirmer le signalement').click()

        cy.contains('Merci, c’est envoyé !')
        cy.contains(`${type.label} sur la ligne ${other.line}`)
        cy.location('pathname').should('eq', '/')

        cy.visit('/compte/historique')
        cy.contains(`${type.label} signalé · ${other.line}`)
      })
    })
  })

  it('filtre les lignes par recherche', () => {
    cy.fixture<ReportLine[]>('reports/lines').then((lines) => {
      const [kept, ...others] = lines
      cy.visitApp('/signaler/ligne')
      cy.get('input[placeholder="Rechercher une ligne"]').type(kept.line)
      cy.contains('label', kept.direction)
      others.filter((l) => !l.line.includes(kept.line)).forEach((l) => cy.contains('label', l.direction).should('not.exist'))
    })
  })
})

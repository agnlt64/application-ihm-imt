const MARGIN = 20
const PAGES = [
  '/itineraire',
  '/itineraire/resultats?to=Commerce',
  '/horaires',
  '/horaires/arret/commerce',
  '/infos',
  '/infos/c6-deviation',
  '/signaler',
  '/signaler/ligne?type=autre',
  '/activites',
  '/activites/recherche',
  '/activites/roue',
  '/activites/roue/modifier',
  '/activites/sortie',
  '/compte',
  '/compte/reglages',
  '/compte/classement',
  '/compte/historique',
]

/** Textes et champs qui dépassent de la largeur de l'écran, hors listes à défilement horizontal. */
const overflowing = (main: HTMLElement) => {
  const { left, right } = main.getBoundingClientRect()
  return [...main.querySelectorAll<HTMLElement>('p, h1, h2, span, button, input, label')]
    .filter((el) => !el.closest('.overflow-x-auto, svg, [aria-hidden=true]'))
    .filter((el) => {
      const r = el.getBoundingClientRect()
      return r.width > 0 && (r.left < left - 1 || r.right > right + 1)
    })
    .map((el) => el.textContent)
}

/** Boutons dont le contenu dépasse et recouvrirait ce qui suit. */
const spilling = (main: HTMLElement) =>
  [...main.querySelectorAll<HTMLElement>('button')]
    .filter((b) => getComputedStyle(b).overflowX === 'visible' && b.scrollWidth > b.clientWidth + 1 && !b.querySelector('.absolute'))
    .map((b) => b.textContent)

describe('Mise en page', () => {
  ;[320, 375, 430].forEach((width) => {
    it(`garde les mêmes marges sur tous les écrans (${width} px)`, () => {
      cy.viewport(width, 812)
      PAGES.forEach((page) => {
        cy.visitApp(page)
        cy.contains('[role=status]', 'Chargement').should('not.exist')
        cy.get('main').should(([main]) => {
          const blocks = [...main.firstElementChild!.children].filter((b) => b.getBoundingClientRect().width > 0 && !b.classList.contains('overflow-x-auto'))
          expect(blocks, page).to.have.length.greaterThan(1)
          blocks.forEach((b) => {
            const { left, right } = b.getBoundingClientRect()
            expect(left, `${page} : marge gauche`).to.be.at.least(MARGIN - 1)
            expect(right, `${page} : marge droite`).to.be.at.most(width - MARGIN + 1)
          })
          expect(overflowing(main), `${page} : débordements`).to.deep.eq([])
          expect(spilling(main), `${page} : boutons trop étroits`).to.deep.eq([])
          expect(main.scrollWidth, `${page} : défilement horizontal`).to.be.at.most(main.clientWidth)
        })
      })
    })
  })

  it('les activités proches commencent à la marge, et le nombre de filtres n’est pas coupé', () => {
    cy.visitApp('/activites', { onboarded: true, maxDistance: 5 })
    cy.get('.snap-start').first().should(([card]) => expect(card.getBoundingClientRect().left).to.be.closeTo(MARGIN, 1))
    cy.get('[aria-label="Filtres"] span').should(([badge]) => {
      const row = badge.closest('.overflow-x-auto')!
      expect(badge.getBoundingClientRect().top).to.be.at.least(row.getBoundingClientRect().top)
    })
  })

  it('l’écran de bienvenue défile au lieu d’écraser ses boutons', () => {
    cy.viewport(320, 568)
    cy.visit('/bienvenue')
    cy.contains('button', 'Commencer').invoke('outerHeight').should('be.closeTo', 48, 1)
    cy.contains('button', 'Commencer').scrollIntoView().should('be.visible')
  })

  it('le titre des panneaux est aligné sur leur contenu', () => {
    cy.visitApp('/trajet/t1-c6')
    cy.get('[aria-label="Notifications d’arrivée"]').click()
    cy.contains('[role=dialog] button', 'Activer les notifications').then(([button]) => {
      cy.contains('[role=dialog] h2', 'Me prévenir à l’approche').should(([title]) => {
        expect(title.getBoundingClientRect().left).to.be.closeTo(button.getBoundingClientRect().left, 1)
        expect(getComputedStyle(title).textAlign).to.eq('left')
      })
    })
  })
})

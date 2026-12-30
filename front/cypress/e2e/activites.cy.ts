import type { Activity, AppConfig, CategoryStyle, UserDefaults } from '../../src/api/types'
import { filterActivities } from '../../src/lib/activities'

describe('Activités', () => {
  beforeEach(function () {
    cy.fixture<Activity[]>('activities').as('activities')
    cy.fixture<CategoryStyle[]>('activities/categories').as('categories')
    cy.fixture<string[]>('activities/filters').as('filters')
    cy.fixture<AppConfig>('config').as('config')
    cy.fixture<UserDefaults>('me/defaults').as('defaults')
  })

  it('liste les activités selon les filtres et filtre par catégorie', function () {
    const activities: Activity[] = this.activities
    const categories: CategoryStyle[] = this.categories
    const { activityDistance }: AppConfig = this.config
    const { maxDistance, activityFilters, history }: UserDefaults = this.defaults
    const visible = filterActivities(activities, {
      activityFilters,
      maxDistance,
      minDistance: activityDistance.min,
      history,
    })
    cy.visitApp('/activites')

    cy.contains(`${visible.length} activité`)
    visible.forEach((a) => cy.contains('button', `${a.category} · ${a.address}`).should('contain', a.name))

    const category = categories.find((c) => visible.some((a) => a.category === c.name))!
    cy.contains('button[aria-pressed]', category.name).click()
    const kept = visible.filter((a) => a.category === category.name)
    cy.contains(`${kept.length} activité`)
    visible.filter((a) => a.category !== category.name).forEach((a) => cy.contains(a.address).should('not.exist'))
  })

  it('le panneau de filtres reprend les options et bornes de l’API', function () {
    const filters: string[] = this.filters
    const { activityDistance }: AppConfig = this.config
    cy.visitApp('/activites')
    cy.get('[aria-label="Filtres"]').click()
    cy.contains('Vos envies du moment ?')
    filters.forEach((f) => cy.contains('label', f))
    cy.contains(`${activityDistance.min.toLocaleString('fr-FR')} km`)
    cy.contains(`${activityDistance.max.toLocaleString('fr-FR')} km`)
  })

  it('recherche une activité par mot-clé et ouvre sa fiche détail', function () {
    const activities: Activity[] = this.activities
    const target = activities[activities.length - 1]
    cy.visitApp('/activites/recherche')
    cy.get('input[placeholder="Rechercher une activité, un lieu…"]').type(target.name)
    cy.contains('button', target.name).should('contain', target.travel).click()
    cy.contains('button', 'Y aller maintenant').click()
    cy.location('pathname').should('eq', '/itineraire/resultats')
    cy.location('search').should('include', encodeURIComponent(target.name))
  })

  it('tourne la roue et ajoute l’activité proposée à la sortie', function () {
    const activities: Activity[] = this.activities
    const { wheel, spinsLeft, sortie }: UserDefaults = this.defaults
    const { dailySpins }: AppConfig = this.config
    const wheelNames = wheel.map((id) => activities.find((a) => a.id === id)!.shortName)
    cy.visitApp('/activites/roue')

    cy.contains(`${spinsLeft} tirages restants sur ${dailySpins}`)
    cy.contains(`Ma sortie · ${sortie.length} étape`)
    cy.contains('button', 'Tourner la roue').click()

    cy.get('[role=dialog]', { timeout: 8000 })
      .should('contain', 'La roue propose')
      .find('h2')
      .invoke('text')
      .then((picked) => {
        expect(wheelNames).to.include(picked)
        cy.contains('button', 'Ajouter à ma sortie').click()
        cy.contains(`Ma sortie · ${sortie.length + 1} étapes`)
        cy.contains(`${spinsLeft - 1} tirage`)
      })
  })

  it('bloque la roue quand il n’y a plus de tirages', function () {
    const { dailySpins }: AppConfig = this.config
    cy.visitApp('/activites/roue', { onboarded: true, spinsLeft: 0 })
    cy.contains('button', 'Plus de tirages aujourd’hui').click()
    cy.get('[role=dialog]').should('contain', `Vous avez utilisé vos ${dailySpins} tirages`)
  })

  it('compose la sortie avec horaire, CO₂ et suppression d’étapes', function () {
    const activities: Activity[] = this.activities
    const { outing }: AppConfig = this.config
    const { sortie }: UserDefaults = this.defaults
    const steps = sortie.map((id) => activities.find((a) => a.id === id)!)
    cy.visitApp('/activites/sortie')

    cy.contains(outing.departure)
    steps.forEach((a) => cy.contains(a.name))
    cy.contains('kg de CO₂ économisé')

    steps.forEach((a) => cy.get(`[aria-label="Retirer ${a.name}"]`).click())
    cy.contains('Aucune étape pour l’instant')
  })

  it('modifie la roue dans les limites de la configuration', function () {
    const activities: Activity[] = this.activities
    const { wheel: limits }: AppConfig = this.config
    const { wheel }: UserDefaults = this.defaults
    const extra = activities.find((a) => !wheel.includes(a.id))!
    cy.visitApp('/activites/roue')
    cy.contains('button', 'Modifier').click()

    cy.contains(`${wheel.length} activités · de ${limits.min} à ${limits.max} possibles`)
    cy.contains('button', extra.shortName).click()
    cy.contains(`${wheel.length + 1} activités`)
    cy.contains('button', 'Enregistrer la roue').click()
    cy.contains('Roue enregistrée')
    cy.location('pathname').should('eq', '/activites/roue')
    cy.get(`svg[aria-label^="Roue de ${wheel.length + 1} activités"]`).should('contain', extra.shortName)
  })

  it('vider la sortie ou retirer une étape peut s’annuler', function () {
    const activities: Activity[] = this.activities
    const sortie = ['musee', 'bowling', 'cinema']
    const names = sortie.map((id) => activities.find((a) => a.id === id)!.name)
    const expectSteps = (expected: string[]) =>
      cy.get('[aria-label^="Retirer "]').should(($b) => expect([...$b].map((b) => b.getAttribute('aria-label'))).to.deep.eq(expected.map((n) => `Retirer ${n}`)))
    cy.visitApp('/activites/sortie', { onboarded: true, sortie })
    expectSteps(names)

    cy.get('[aria-label="Vider la sortie"]').click()
    cy.contains('Aucune étape pour l’instant')
    cy.contains('[data-sonner-toast]', 'Sortie vidée').contains('button', 'Annuler').click()
    expectSteps(names)

    cy.get(`[aria-label="Retirer ${names[1]}"]`).click()
    expectSteps([names[0], names[2]])
    cy.contains('[data-sonner-toast]', 'retiré de votre sortie').contains('button', 'Annuler').click()
    expectSteps(names)
  })
})

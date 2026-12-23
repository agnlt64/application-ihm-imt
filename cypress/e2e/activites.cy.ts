import type { Activity, AppConfig, CategoryStyle, UserDefaults } from '../../src/api/types'

describe('Activités', () => {
  beforeEach(function () {
    cy.fixture<Activity[]>('activities').as('activities')
    cy.fixture<CategoryStyle[]>('activities/categories').as('categories')
    cy.fixture<string[]>('activities/filters').as('filters')
    cy.fixture<AppConfig>('config').as('config')
    cy.fixture<UserDefaults>('me/defaults').as('defaults')
  })

  it('liste les activités dans le rayon et filtre par catégorie', function () {
    const activities: Activity[] = this.activities
    const categories: CategoryStyle[] = this.categories
    const { maxDistance }: UserDefaults = this.defaults
    const inRange = activities.filter((a) => a.distanceKm <= maxDistance)
    cy.visitApp('/activites')

    cy.contains(`${inRange.length} activités`)
    inRange.forEach((a) => cy.contains('button', `${a.category} · ${a.address}`).should('contain', a.name))

    const category = categories.find((c) => inRange.some((a) => a.category === c.name))!
    cy.contains('button[aria-pressed]', category.name).click()
    const kept = inRange.filter((a) => a.category === category.name)
    cy.contains(`${kept.length} activités`)
    inRange.filter((a) => a.category !== category.name).forEach((a) => cy.contains(a.address).should('not.exist'))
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

  it('recherche une activité par mot-clé', function () {
    const activities: Activity[] = this.activities
    const target = activities[activities.length - 1]
    cy.visitApp('/activites/recherche')
    cy.get('input[placeholder="Rechercher une activité, un lieu…"]').type(target.name)
    cy.contains('button', target.name).should('contain', target.travel).click()
    cy.fixture<{ id: string }>('trips/current').then(({ id }) => cy.location('pathname').should('eq', `/trajet/${id}`))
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

  it('compose la sortie selon les règles de la configuration', function () {
    const activities: Activity[] = this.activities
    const { outing }: AppConfig = this.config
    const { sortie }: UserDefaults = this.defaults
    const steps = sortie.map((id) => activities.find((a) => a.id === id)!)
    cy.visitApp('/activites/sortie')

    cy.contains(outing.departure)
    cy.contains(`${outing.firstLeg.minutes} min`)
    steps.forEach((a) => cy.contains(a.name).parent().should('contain', outing.start))
    cy.contains(`${(steps.length * outing.co2PerTripKg).toLocaleString('fr-FR')} kg de CO₂`)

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
})

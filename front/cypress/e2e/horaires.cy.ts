import type { Line, NearbyLine, Stop, UserDefaults } from '../../src/api/types'

/** Arrêt favori ; une ligne favorite peut porter le même nom, d'où la recherche dans la section. */
const favStop = (name: string) => cy.contains('h2', 'Mes arrêts').parent().next().contains('button', name)

describe('Horaires', () => {
  beforeEach(function () {
    cy.fixture<Line[]>('lines').as('lines')
    cy.fixture<Stop[]>('stops').as('stops')
    cy.fixture<NearbyLine[]>('stops/nearby').as('nearby')
    cy.fixture<UserDefaults>('me/defaults').as('defaults')
  })

  it('liste les lignes et arrêts favoris avec leurs prochains passages', function () {
    const lines: Line[] = this.lines
    const nearby: NearbyLine[] = this.nearby
    const { favLines, favStops }: UserDefaults = this.defaults
    cy.visitApp('/horaires')

    favLines.forEach((code) => {
      const line = lines.find((l) => l.code === code)!
      const distance = nearby.find((n) => n.line === code)?.distance
      cy.contains('div', line.name).should('contain', code)
      if (distance) cy.contains('div', line.name).should('contain', distance)
    })
    ;(this.stops as Stop[])
      .filter((s) => favStops.includes(s.id))
      .forEach((s) => favStop(s.name).should('contain', s.distance))

    const stop = (this.stops as Stop[]).find((s) => favStops.includes(s.id))!
    stop.directions.forEach((d) => favStop(stop.name).should('contain', d.label).and('contain', `${d.times[0]} min`))
  })

  it('une ligne favorite ouvre les horaires de son arrêt le plus proche', function () {
    const [code]: string[] = this.defaults.favLines
    const line = (this.lines as Line[]).find((l) => l.code === code)!
    const near = (this.nearby as NearbyLine[]).find((n) => n.line === code)!
    cy.visitApp('/horaires')
    cy.contains('button', line.name).click()
    cy.location('pathname').should('eq', `/horaires/arret/${near.stopId}`)
  })

  it('ne propose de retirer un favori qu’après « Modifier », et permet d’annuler', function () {
    const { favLines, favStops }: UserDefaults = this.defaults
    const stop = (this.stops as Stop[]).find((s) => s.id === favStops[0])!
    const removeLine = `[aria-label="Retirer la ligne ${favLines[0]} des favoris"]`
    const removeStop = `[aria-label="Retirer l’arrêt ${stop.name} des favoris"]`
    cy.visitApp('/horaires')
    cy.contains('button', stop.name)
    cy.get('[aria-label^="Retirer"]').should('not.exist')

    cy.contains('button', 'Modifier').click()
    // zone tactile suffisante
    cy.get(removeLine).invoke('outerWidth').should('be.gte', 44)
    cy.get(removeLine).click()
    cy.get(removeLine).should('not.exist')
    cy.get(removeStop).click()
    cy.get(removeStop).should('not.exist')

    // chaque annulation ne remet que son propre favori
    cy.contains('[data-sonner-toast]', stop.name).contains('button', 'Annuler').click()
    cy.get(removeStop).should('exist')
    cy.get(removeLine).should('not.exist')
    cy.contains('[data-sonner-toast]', `Ligne ${favLines[0]}`).contains('button', 'Annuler').click({ force: true })
    // … et à sa place d'origine
    cy.get('[aria-label^="Retirer la ligne"]').first().should('have.attr', 'aria-label', `Retirer la ligne ${favLines[0]} des favoris`)

    cy.contains('button', 'Terminer').click()
    cy.get('[aria-label^="Retirer"]').should('not.exist')
  })

  it('filtre les lignes à proximité par mode et ajoute un favori', function () {
    const lines: Line[] = this.lines
    const nearby: NearbyLine[] = this.nearby
    const modeOf = (code: string) => lines.find((l) => l.code === code)?.mode
    const nameOf = (code: string) => lines.find((l) => l.code === code)!.name
    cy.visitApp('/horaires')

    cy.contains('[role=tab]', 'Tramway').click()
    nearby.filter((n) => modeOf(n.line) === 'tram').forEach((n) => cy.contains('button', nameOf(n.line)).should('contain', n.distance))
    nearby.filter((n) => modeOf(n.line) !== 'tram').forEach((n) => cy.contains(nameOf(n.line)).should('not.exist'))

    const tram = nearby.find((n) => modeOf(n.line) === 'tram')!
    cy.get(`[aria-label="Ajouter ${tram.line} aux favoris"]`).click()
    cy.get(`[aria-label="Retirer ${tram.line} des favoris"]`).should('exist')
    cy.contains('[role=tab]', 'Favoris').click()
    cy.contains(nameOf(tram.line))
  })

  it('affiche les prochains passages d’un arrêt', function () {
    const stop: Stop = (this.stops as Stop[]).find((s) => s.problem) ?? this.stops[0]
    cy.visitApp(`/horaires/arret/${stop.id}`)
    cy.contains('h1', stop.name)
    cy.contains(`À ${stop.distance} · ${stop.walkMinutes} min à pied`)
    stop.directions.forEach((d) => {
      cy.contains('span', d.label)
        .closest('div.rounded-2xl')
        .within(() => d.times.forEach((t) => cy.contains(`${t} min`)))
    })
    cy.contains(`Dernier départ à ${stop.lastDeparture}`)
    if (stop.problem) cy.contains(stop.problem)
  })
})

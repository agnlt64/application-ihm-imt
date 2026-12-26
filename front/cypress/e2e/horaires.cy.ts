import type { Line, NearbyLine, Stop, UserDefaults } from '../../src/api/types'

describe('Horaires', () => {
  beforeEach(function () {
    cy.fixture<Line[]>('lines').as('lines')
    cy.fixture<Stop[]>('stops').as('stops')
    cy.fixture<NearbyLine[]>('stops/nearby').as('nearby')
    cy.fixture<UserDefaults>('me/defaults').as('defaults')
  })

  it('liste les lignes et arrêts favoris, et permet d’en retirer', function () {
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
      .forEach((s) => cy.contains('button', s.name).should('contain', s.distance))

    const removed = lines.find((l) => l.code === favLines[0])!
    cy.get(`[aria-label="Retirer la ligne ${removed.code} des favoris"]`).click()
    cy.contains(removed.name).should('not.exist')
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

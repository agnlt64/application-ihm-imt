import type { AppConfig, Trip, UserDefaults } from '../../src/api/types'

const TRIP_ID = 't1-c6'

/** Arrêts attendus : chaque montée dans une 2e ligne ou plus (correspondance) et l'arrêt où l'on descend de la dernière. */
function expectedStops(trip: Trip) {
  const lineSteps = trip.steps.filter((s) => s.line)
  return { changes: lineSteps.slice(1), final: trip.steps[trip.steps.indexOf(lineSteps[lineSteps.length - 1]) + 1] }
}

const listFr = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`)

describe('Notifications d’arrivée (interface)', () => {
  beforeEach(function () {
    cy.fixture<Trip>(`trips/${TRIP_ID}`).as('trip')
    cy.fixture<AppConfig>('config').as('config')
    cy.fixture<UserDefaults>('me/defaults').as('defaults')
  })

  it('sont désactivées par défaut', function () {
    expect((this.defaults as UserDefaults).tripAlerts.enabled).to.eq(false)
    cy.visitApp(`/trajet/${TRIP_ID}`)
    cy.get('[aria-label="Notifications d’arrivée"]').should('have.attr', 'aria-pressed', 'false')
    cy.contains('Prévenu').should('not.exist')
    cy.get('[aria-label="Notification prévue"]').should('not.exist')
  })

  it('proposent les correspondances, l’arrêt final et les délais de l’API', function () {
    const { changes, final } = expectedStops(this.trip)
    const { tripAlerts }: AppConfig = this.config
    const defaults: UserDefaults = this.defaults
    cy.visitApp(`/trajet/${TRIP_ID}`)
    cy.get('[aria-label="Notifications d’arrivée"]').click()

    cy.get('[role=dialog]').within(() => {
      cy.contains('Me prévenir à l’approche')
      changes.forEach((s) => {
        cy.contains('label', s.place).should('contain', `Correspondance · ${s.time}`).and('contain', s.direction!)
      })
      cy.contains('label', final.place).should('contain', `Arrêt final · ${final.time}`)
      // tous les arrêts sont proposés cochés
      ;[...changes, final].forEach((s) => cy.get(`[aria-label="Me prévenir avant ${s.place}"]`).should('have.attr', 'aria-checked', 'true'))

      tripAlerts.leadMinutes.forEach((m) => cy.contains('[role=radio]', `${m} min avant`))
      cy.contains('[role=radio]', `${defaults.tripAlerts.leadMinutes} min avant`).should('have.attr', 'aria-checked', 'true')
      cy.contains('button', 'Désactiver').should('not.exist')
    })
  })

  it('s’activent pour les arrêts et le délai choisis', function () {
    const { changes, final } = expectedStops(this.trip)
    const { tripAlerts }: AppConfig = this.config
    const lead = tripAlerts.leadMinutes[tripAlerts.leadMinutes.length - 1]
    const skipped = changes[0] ?? final
    const kept = [...changes, final].filter((s) => s !== skipped)
    cy.visitApp(`/trajet/${TRIP_ID}`)
    cy.get('[aria-label="Notifications d’arrivée"]').click()

    cy.get('[role=dialog]').within(() => {
      cy.get(`[aria-label="Me prévenir avant ${skipped.place}"]`).click().should('have.attr', 'aria-checked', 'false')
      cy.contains('[role=radio]', `${lead} min avant`).click()
      cy.contains('button', 'Activer les notifications').click()
    })

    cy.contains('Notifications activées')
    cy.contains(`${lead} min avant ${listFr(kept.map((s) => s.place))}`)
    cy.get('[aria-label="Notifications d’arrivée"]').should('have.attr', 'aria-pressed', 'true')
    cy.contains('button', `Prévenu ${lead} min avant · ${kept.length} arrêt`)
    kept.forEach((s) => cy.contains('li', s.place).find('[aria-label="Notification prévue"]').should('exist'))
    cy.contains('li', skipped.place).find('[aria-label="Notification prévue"]').should('not.exist')

    // les choix sont conservés sur l'appareil
    cy.reload()
    cy.contains('button', `Prévenu ${lead} min avant · ${kept.length} arrêt`).click()
    cy.get(`[aria-label="Me prévenir avant ${skipped.place}"]`).should('have.attr', 'aria-checked', 'false')
    cy.contains('[role=radio]', `${lead} min avant`).should('have.attr', 'aria-checked', 'true')
  })

  it('ne peuvent pas être activées sans arrêt choisi', function () {
    const { changes, final } = expectedStops(this.trip)
    cy.visitApp(`/trajet/${TRIP_ID}`)
    cy.get('[aria-label="Notifications d’arrivée"]').click()
    ;[...changes, final].forEach((s) => cy.get(`[aria-label="Me prévenir avant ${s.place}"]`).click())
    cy.contains('button', 'Activer les notifications').should('be.disabled')
  })

  it('se désactivent depuis le panneau', function () {
    const defaults: UserDefaults = this.defaults
    cy.visitApp(`/trajet/${TRIP_ID}`, { onboarded: true, tripAlerts: { ...defaults.tripAlerts, enabled: true, tripId: TRIP_ID } })
    cy.get('[aria-label="Notifications d’arrivée"]').should('have.attr', 'aria-pressed', 'true').click()
    cy.contains('button', 'Désactiver').click()
    cy.contains('Notifications désactivées')
    cy.get('[aria-label="Notifications d’arrivée"]').should('have.attr', 'aria-pressed', 'false')
    cy.get('[aria-label="Notification prévue"]').should('not.exist')
  })
  it('ne valent que pour leur trajet : en choisir un autre les désactive et garde le délai', function () {
    const { tripAlerts }: AppConfig = this.config
    const lead = tripAlerts.leadMinutes[tripAlerts.leadMinutes.length - 1]
    cy.visitApp('/trajet/t2-75', { onboarded: true, tripAlerts: { enabled: true, leadMinutes: lead, tripId: TRIP_ID, stops: ['Beaujoire'] } })
    cy.get('[aria-label="Notifications d’arrivée"]').should('have.attr', 'aria-pressed', 'false').click()
    cy.contains('[role=radio]', `${lead} min avant`).should('have.attr', 'aria-checked', 'true')
    cy.fixture<Trip>('trips/t2-75').then((trip) => {
      const { changes, final } = expectedStops(trip)
      ;[...changes, final].forEach((s) => cy.get(`[aria-label="Me prévenir avant ${s.place}"]`).should('have.attr', 'aria-checked', 'true'))
    })
  })

  it('ne sont pas proposées pour un trajet à pied', () => {
    cy.visitApp('/trajet/a-pied')
    cy.contains('À pied')
    cy.get('[aria-label="Notifications d’arrivée"]').should('not.exist')
  })
})

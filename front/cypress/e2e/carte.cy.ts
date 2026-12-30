import type { Map as MapLibreMap } from 'maplibre-gl'
import type { LngLat, RecentTrip, Stop, Trip } from '../../src/api/types'

/** Carte affichée, une fois le contenu dessiné et immobile. */
const carte = () =>
  cy
    .window()
    .should((win) => {
      const map = (win as unknown as { carte?: MapLibreMap }).carte
      expect(map, 'carte').to.exist
      expect(map!.isMoving(), 'carte en mouvement').to.eq(false)
      expect(map!.loaded(), 'carte chargée').to.eq(true)
    })
    .then((win) => (win as unknown as { carte: MapLibreMap }).carte)

const panel = (label: string) => cy.get(`section[aria-label="${label}"]`)
/** Vérifie que des lieux sont dans la partie de la carte que le panneau ne cache pas. */
const expectVisible = (points: LngLat[], label: string) =>
  panel(label).then(($panel) => {
    const panelTop = $panel[0].offsetTop
    carte().should((map) => {
      points.forEach((p) => {
        const { x, y } = map.project(p)
        expect(x, 'x').to.be.within(0, map.getContainer().clientWidth)
        expect(y, 'y').to.be.within(0, panelTop)
      })
    })
  })

describe('Carte', () => {
  describe('accueil', () => {
    it('montre la position et les arrêts ; un arrêt ouvre ses horaires', () => {
      cy.visitApp('/')
      cy.fixture<{ position: LngLat }>('me/position').then(({ position }) => expectVisible([position], 'Panneau de recherche'))
      cy.get('[aria-label="Votre position"]').should('be.visible')
      cy.fixture<Stop[]>('stops').then((stops) => {
        stops.forEach((s) => cy.get(`[aria-label="Voir les horaires de l’arrêt ${s.name}"]`).should('exist'))
        cy.get(`[aria-label="Voir les horaires de l’arrêt ${stops[0].name}"]`).click()
        cy.location('pathname').should('eq', `/horaires/arret/${stops[0].id}`)
        cy.contains('h1', stops[0].name)
      })
    })

    it('se zoome, se déplace à la souris et se recentre', () => {
      cy.visitApp('/')
      carte().then((map) => {
        const zoom = map.getZoom()
        const start = map.getCenter()

        cy.get('[aria-label="Zoomer"]').click()
        carte().should((m) => expect(m.getZoom()).to.be.closeTo(zoom + 1, 0.01))
        cy.get('[aria-label="Dézoomer"]').click()
        carte().should((m) => expect(m.getZoom()).to.be.closeTo(zoom, 0.01))

        // un cran de molette, tel que l'envoie un navigateur
        cy.get('.maplibregl-canvas').then(([canvas]) => {
          const { WheelEvent } = canvas.ownerDocument.defaultView!
          canvas.dispatchEvent(new WheelEvent('wheel', { deltaY: -4.000244140625 * 25, clientX: 100, clientY: 150, bubbles: true, cancelable: true }))
        })
        carte().should((m) => expect(m.getZoom()).to.be.greaterThan(zoom + 0.1))

        cy.get('.maplibregl-canvas')
          .trigger('mousedown', 60, 250, { button: 0, buttons: 1 })
          .trigger('mousemove', 120, 280, { buttons: 1 })
          .trigger('mousemove', 200, 330, { buttons: 1 })
          .trigger('mouseup', 200, 330, { button: 0 })
        carte().should((m) => expect(m.getCenter().distanceTo(start), 'déplacement (m)').to.be.greaterThan(20))

        cy.get('[aria-label="Recentrer sur ma position"]').click()
        carte().should((m) => {
          expect(m.getZoom()).to.be.closeTo(zoom, 0.01)
          expect(m.getCenter().distanceTo(start), 'écart (m)').to.be.lessThan(2)
        })
      })
    })

    ;[375, 430].forEach((width) => {
      it(`les boutons ne cachent aucun nom d’arrêt à l’ouverture (${width} px)`, () => {
        cy.viewport(width, 812)
        cy.visitApp('/')
        carte()
        cy.get('[aria-label="Zoomer"]').then(([zoom]) => {
          const controls = zoom.parentElement!.parentElement!.getBoundingClientRect()
          cy.get('[aria-label^="Voir les horaires de l’arrêt"] span:last-child').should(($labels) => {
            ;[...$labels].forEach((label) => {
              const r = label.getBoundingClientRect()
              const hidden = r.right > controls.left && r.left < controls.right && r.bottom > controls.top && r.top < controls.bottom
              expect(hidden, `${label.textContent} caché`).to.eq(false)
            })
          })
        })
      })
    })

    it('un trajet récent ouvre son détail', () => {
      cy.fixture<RecentTrip[]>('trips/recent').then(([trip]) => {
        cy.visitApp('/')
        cy.contains('button', `${trip.from} → ${trip.to}`).click()
        cy.location('pathname').should('eq', `/trajet/${trip.id}`)
      })
    })
  })

  describe('trajet', () => {
    ;['c6', 't2-75', 't1-c6', 'a-pied'].forEach((id) => {
      it(`trace chaque tronçon et cadre tout le trajet (${id})`, () => {
        cy.fixture<Trip>(`trips/${id}`).then((trip) => {
          cy.visitApp(`/trajet/${id}`)
          expectVisible(
            trip.legs.flatMap((l) => l.geometry),
            'Détail du trajet',
          )
          carte().should((map) => {
            const drawn = (layer: string) => new Set(map.queryRenderedFeatures({ layers: [layer] }).map((f) => f.properties.line ?? 'marche'))
            expect([...drawn('trajet-ligne')], 'lignes tracées').to.have.members(trip.segments)
            expect([...drawn('trajet-marche')], 'marche tracée').to.deep.eq(['marche'])
          })
          trip.legs.forEach((l) => l.line && cy.contains(`[data-mode=${l.mode}]`, l.line).should('exist'))
          cy.get(`[aria-label="Arrivée : ${trip.to}"]`).should('be.visible')
        })
      })
    })

    it('les tronçons se suivent sans trou', () => {
      const meters = ([a, b]: LngLat, [c, d]: LngLat) => Math.hypot((a - c) * 75_600, (b - d) * 110_574)
      ;['c6', 't2-75', 't1-c6', 'a-pied'].forEach((id) => {
        cy.fixture<Trip>(`trips/${id}`).then(({ legs }) => {
          legs.slice(1).forEach((leg, i) => {
            const previous = legs[i].geometry
            expect(meters(previous[previous.length - 1], leg.geometry[0]), `${id} : écart avant le tronçon ${i + 2} (m)`).to.be.lessThan(30)
          })
        })
      })
    })

    it('toucher une étape la centre et ramène le panneau à mi-hauteur', () => {
      cy.fixture<Trip>('trips/t1-c6').then((trip) => {
        const step = trip.steps[2]
        cy.visitApp('/trajet/t1-c6')
        carte()
        // chaque étape porte un repère qui la signale comme cliquable
        trip.steps.forEach((s) => cy.get(`[title="Voir ${s.place} sur la carte"] .lucide-map-pin`).should('exist'))
        cy.get('[aria-label="Déplier le panneau"]').click()
        panel('Détail du trajet').should('have.attr', 'data-position', 'deplie')
        cy.get(`[title="Voir ${step.place} sur la carte"]`).click()
        panel('Détail du trajet').should('have.attr', 'data-position', 'moitie')
        carte().should((map) => {
          const { x, y } = map.project(step.position)
          expect(x).to.be.closeTo(map.getContainer().clientWidth / 2, 3)
          expect(y).to.be.closeTo(map.getContainer().clientHeight / 4, 3)
        })
        cy.get('[aria-label="Recentrer sur le trajet"]').click()
        carte().should((map) => expect(map.getZoom()).to.be.lessThan(14))
      })
    })

    it('le panneau a trois positions et le trajet reste cadré quand il se réduit', () => {
      cy.fixture<Trip>('trips/t1-c6').then((trip) => {
        cy.visitApp('/trajet/t1-c6')
        carte().then((map) => {
          const zoom = map.getZoom()
          panel('Détail du trajet').should('have.attr', 'data-position', 'moitie')
          cy.get('[aria-label="Déplier le panneau"]').click()
          cy.get('[aria-label="Réduire le panneau"]').click()
          panel('Détail du trajet').should('have.attr', 'data-position', 'reduit')
          // le résumé reste lisible, et la place gagnée sert à agrandir le trajet
          cy.contains(`${trip.duration} min`).should('be.visible')
          carte().should((m) => expect(m.getZoom()).to.be.greaterThan(zoom + 0.3))
        })
      })
    })

    it('reste cadré quand la fenêtre change de taille', () => {
      cy.fixture<Trip>('trips/t1-c6').then((trip) => {
        cy.visitApp('/trajet/t1-c6')
        carte()
        cy.viewport(390, 680)
        carte().should((map) => expect(map.getContainer().clientHeight).to.be.lessThan(680))
        expectVisible(
          trip.legs.flatMap((l) => l.geometry),
          'Détail du trajet',
        )
      })
    })

    it('sans fond de carte (hors ligne), le trajet reste tracé', () => {
      cy.intercept('https://tiles.openfreemap.org/**', { forceNetworkError: true })
      cy.visitApp('/trajet/t1-c6')
      carte().should((map) => {
        expect(map.getLayer('fond-de-test')).to.eq(undefined)
        expect(map.queryRenderedFeatures({ layers: ['trajet-ligne'] })).to.have.length.greaterThan(0)
      })
    })

    it('un trajet inconnu affiche une erreur et laisse revenir à l’accueil', () => {
      cy.intercept('GET', '/api/trips/inconnu', { statusCode: 404, body: {} })
      cy.visitApp('/trajet/inconnu')
      cy.contains('[role=alert]', 'Impossible de charger les données')
      cy.get('[aria-label="Fermer le trajet"]').click()
      cy.location('pathname').should('eq', '/')
    })
  })
})

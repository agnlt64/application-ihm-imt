import { useState } from 'react'
import { useNavigate } from 'react-router'
import { motion } from 'motion/react'
import { Clock, Compass, Dices, Ellipsis, Footprints, GraduationCap, House, Leaf, Route, Search, TriangleAlert, User, X } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { BlurFade } from '@/components/ui/blur-fade'
import { Ripple } from '@/components/ui/ripple'
import { ShimmerButton } from '@/components/ui/shimmer-button'
import { MapView, ReportDiamond } from '@/components/app/map-view'
import { IconBubble, LineChip, RoundButton, Row, Segments, TabBar, bigButton } from '@/components/app/kit'
import { useStore } from '@/store'
import { cn } from '@/lib/utils'

/* A0 · Bienvenue (premier lancement) — retour « but premier de l'appli pas clair » */
export function Bienvenue() {
  const { pseudo, finishOnboarding } = useStore()
  const [name, setName] = useState(pseudo)
  const navigate = useNavigate()
  const points = [
    { icon: Route, title: 'Itinéraires et horaires', sub: 'En temps réel, depuis la carte' },
    { icon: TriangleAlert, title: 'Infos trafic partagées', sub: 'Signalez et consultez les problèmes du réseau' },
    { icon: Compass, title: 'Activités et sorties', sub: 'Tournez la roue pour composer votre après-midi' },
    { icon: Leaf, title: 'CO₂ économisé', sub: 'Suivez votre impact et votre rang' },
  ]
  return (
    <main className="no-scrollbar flex flex-1 flex-col gap-5 overflow-y-auto bg-card px-7 pt-[max(env(safe-area-inset-top),24px)] pb-[max(env(safe-area-inset-bottom),24px)]">
      <div className="relative -mx-7 -mt-2 grid h-44 place-items-center overflow-hidden">
        <Ripple mainCircleSize={96} numCircles={5} className="[&>div]:border-primary/40 [&>div]:bg-primary/10" />
        <span className="relative grid size-16 place-items-center rounded-[20px] bg-primary text-white shadow-lg">
          <Route className="size-8" />
        </span>
      </div>
      <BlurFade delay={0.05}>
        <h1 className="text-[30px] leading-[1.1] font-bold tracking-tight">
          Bougez à Nantes,
          <br />
          sortez plus.
        </h1>
        <p className="mt-2 text-[15px] text-muted-foreground">
          Une seule app pour vos trajets en transport en commun et pour trouver quoi faire au bout du trajet.
        </p>
      </BlurFade>
      <ul className="flex flex-col gap-4">
        {points.map((p, i) => (
          <BlurFade key={p.title} delay={0.15 + i * 0.08}>
            <li className="flex items-center gap-3.5">
              <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                <p.icon className="size-[22px]" />
              </span>
              <span>
                <span className="block text-[15px] font-semibold">{p.title}</span>
                <span className="block text-[13px] text-muted-foreground">{p.sub}</span>
              </span>
            </li>
          </BlurFade>
        ))}
      </ul>
      <div className="mt-auto flex flex-col gap-2 pt-4">
        <label htmlFor="pseudo" className="text-[13px] font-semibold text-muted-foreground">
          Votre pseudo (pas de compte à créer)
        </label>
        <div className="relative">
          <User className="absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-muted-foreground" />
          <Input id="pseudo" value={name} onChange={(e) => setName(e.target.value)} className="h-12 rounded-xl bg-background pl-11 text-[15px]" />
        </div>
      </div>
      <ShimmerButton
        background="#2448C9"
        borderRadius="12px"
        className={cn(bigButton, 'text-white')}
        onClick={() => {
          finishOnboarding(name)
          navigate('/', { replace: true })
        }}
      >
        Commencer
      </ShimmerButton>
    </main>
  )
}

/* A1 / A2 · Accueil : carte + panneau (glisser vers le haut pour déplier) */
export function Accueil() {
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(false)

  return (
    <>
      <div className="relative flex-1 overflow-hidden">
        <MapView />
        <ReportDiamond onClick={() => navigate('/signaler')} className="top-[40%] right-4" />
        <motion.section
          aria-label="Panneau de recherche"
          className="absolute inset-x-0 bottom-0 z-10 flex flex-col rounded-t-3xl bg-card shadow-[0_-4px_16px_rgba(16,24,40,0.12)]"
          initial={false}
          animate={{ top: expanded ? 56 : '52%' }}
          transition={{ type: 'spring', damping: 30, stiffness: 300 }}
          drag="y"
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={0.15}
          onDragEnd={(_, info) => {
            if (info.offset.y < -40) setExpanded(true)
            if (info.offset.y > 40) setExpanded(false)
          }}
        >
          <button
            type="button"
            aria-label={expanded ? 'Réduire le panneau' : 'Déplier le panneau'}
            aria-expanded={expanded}
            onClick={() => setExpanded((e) => !e)}
            className="mx-auto flex h-6 w-24 items-center justify-center"
          >
            <span className="h-[5px] w-10 rounded-full bg-border" />
          </button>
          <div className="no-scrollbar flex flex-1 flex-col gap-3 overflow-y-auto px-5 pb-4">
            <button
              type="button"
              onClick={() => navigate('/itineraire')}
              className="flex h-12 items-center gap-2.5 rounded-xl border bg-background px-3.5 text-[15px] text-muted-foreground"
            >
              <Search className="size-5" />
              Rechercher un itinéraire
            </button>
            <div>
              <Row
                onClick={() => navigate('/itineraire/resultats')}
                leading={<IconBubble icon={House} />}
                title="Maison"
                sub="18 min · 12 rue des Olivettes"
                trailing={<Ellipsis className="size-5 text-muted-foreground" />}
              />
              <Row
                onClick={() => navigate('/itineraire/resultats')}
                leading={<IconBubble icon={GraduationCap} />}
                title="École"
                sub="24 min · IMT Atlantique"
                trailing={<Ellipsis className="size-5 text-muted-foreground" />}
              />
            </div>
            <button
              type="button"
              onClick={() => navigate('/activites')}
              className="flex items-center gap-3 rounded-2xl bg-secondary px-3.5 py-2.5 text-left"
            >
              <span className="grid size-9 place-items-center rounded-[10px] bg-primary text-white">
                <Dices className="size-[18px]" />
              </span>
              <span className="flex-1">
                <span className="block text-[15px] font-semibold text-primary">Envie de sortir ?</span>
                <span className="block text-[13px]">Trouvez une activité et on calcule le trajet</span>
              </span>
            </button>
            <div className="h-px bg-border" />
            {['Chantrerie|44300 Nantes', '17 avenue du Général Leclerc|44000 Nantes', '67 rue Tasty Crousty|44000 Nantes'].map((r) => {
              const [t, s] = r.split('|')
              return <Row key={t} onClick={() => navigate('/itineraire/resultats')} leading={<Clock className="size-5 text-muted-foreground" />} title={t} sub={s} className="py-2" />
            })}
            <h2 className="pt-1 text-[17px] font-semibold">Récemment consulté</h2>
            <button type="button" onClick={() => navigate('/trajet')} className="flex flex-col gap-2.5 rounded-2xl border bg-background p-4 text-left">
              <span className="text-[15px] font-semibold">Place Nelson Mandela → IMT Atlantique</span>
              <span className="flex items-center justify-between">
                <Segments codes={['C6', 'T2']} />
                <span className="text-[15px] font-semibold">47 min</span>
              </span>
            </button>
          </div>
        </motion.section>
      </div>
      <TabBar />
    </>
  )
}

/* A3 · Accueil avec le trajet choisi (depuis un itinéraire, une activité ou une sortie) */
export function TrajetChoisi() {
  const navigate = useNavigate()
  const steps = [
    { time: '10:55', place: '67 rue Tasty Crousty', walk: 'Marcher 267 m · 3 min', color: '#98A2B3' },
    { time: '10:58', place: 'Commerce', line: 'C6', dir: 'vers Chantrerie', color: '#1B8A3A', deps: ['11:00', '11:06', '11:12'] },
    { time: '11:24', place: 'Hôtel Dieu', line: 'T2', dir: 'vers Beaujoire', color: '#D7263D', deps: ['11:30'] },
    { time: '11:42', place: 'IMT Atlantique' },
  ]
  return (
    <>
      <div className="relative flex-1 overflow-hidden">
        <MapView variant="trajet" />
        <ReportDiamond onClick={() => navigate('/signaler')} className="top-[30%] right-4" />
        <section className="absolute inset-x-0 top-[40%] bottom-0 z-10 flex flex-col rounded-t-3xl bg-card shadow-[0_-4px_16px_rgba(16,24,40,0.12)]">
          <span className="mx-auto mt-2.5 h-[5px] w-10 rounded-full bg-border" />
          <div className="no-scrollbar flex flex-1 flex-col gap-4 overflow-y-auto px-5 pt-3 pb-4">
            <div className="flex items-center gap-3">
              <div className="flex-1">
                <div className="flex items-baseline gap-2.5">
                  <span className="text-xl font-bold">47 min</span>
                  <span className="text-[13px] font-semibold text-muted-foreground">10:55 → 11:42</span>
                </div>
                <div className="mt-1.5">
                  <Segments codes={['C6', 'T2']} />
                </div>
              </div>
              <RoundButton aria-label="Fermer le trajet" onClick={() => navigate('/')}>
                <X className="size-5" />
              </RoundButton>
            </div>
            <ol>
              {steps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="w-10 shrink-0 text-[13px] font-semibold">{s.time}</span>
                  <span className="flex flex-col items-center">
                    <span className="size-3 rounded-full border-[3px] bg-card" style={{ borderColor: s.color ?? '#101828' }} />
                    {s.color && <span className="w-1 flex-1 rounded-full" style={{ background: s.color }} />}
                  </span>
                  <div className={cn('flex flex-1 flex-col gap-1.5', s.color && 'pb-4')}>
                    <span className="text-[15px] leading-none font-semibold">{s.place}</span>
                    {s.walk && (
                      <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                        <Footprints className="size-4" /> {s.walk}
                      </span>
                    )}
                    {s.line && (
                      <span className="flex items-center gap-2 text-[13px] text-muted-foreground">
                        <LineChip code={s.line} /> {s.dir}
                      </span>
                    )}
                    {s.deps && (
                      <span className="flex gap-1.5">
                        {s.deps.map((d, j) => (
                          <span key={d} className={cn('rounded-lg px-2 py-1 text-[13px] font-semibold', j === 0 ? 'bg-secondary text-primary' : 'bg-muted text-muted-foreground')}>
                            {j === 0 ? `Départ ${d}` : d}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
      <TabBar />
    </>
  )
}

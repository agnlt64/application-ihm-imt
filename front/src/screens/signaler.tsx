import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import confetti from 'canvas-confetti'
import { toast } from 'sonner'
import { Ban, CarFront, Clock, Construction, Ellipsis, ShieldAlert, Sparkles, Users, Wrench, Search, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { BlurFade } from '@/components/ui/blur-fade'
import { Callout, LineChip, Screen, TopBar, bigButton } from '@/components/app/kit'
import { QueryState } from '@/components/app/query-state'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { useData } from '@/api/data-provider'
import { useQuery } from '@/api/use-query'

const ICONS: Record<string, LucideIcon> = {
  retard: Clock,
  accident: CarFront,
  bloquee: Ban,
  obstacle: Construction,
  danger: ShieldAlert,
  affluence: Users,
  panne: Wrench,
  proprete: Sparkles,
  autre: Ellipsis,
}

/* E1 · Type de problème */
export function SignalerType() {
  const navigate = useNavigate()
  const types = useQuery('reports/types', api.reportTypes)
  return (
    <Screen tabs={false}>
      <TopBar title="Signaler un problème" sub="Étape 1 sur 2 · Que se passe-t-il ?" />
      <QueryState queries={[types]} />
      <div className="grid grid-cols-3 gap-x-2 gap-y-5 pt-2">
        {types.data?.map((t, i) => {
          const Icon = ICONS[t.id] ?? Ellipsis
          return (
            <BlurFade key={t.id} delay={i * 0.03}>
              <button type="button" onClick={() => navigate(`/signaler/ligne?type=${t.id}`)} className="flex w-full flex-col items-center gap-2 active:scale-95">
                <span className="grid size-[68px] place-items-center rounded-full bg-secondary text-primary">
                  <Icon className="size-7" />
                </span>
                <span className="text-center text-[13px] leading-tight font-semibold">{t.label}</span>
              </button>
            </BlurFade>
          )
        })}
      </div>
      <Callout icon={Users}>Vos signalements alimentent l’onglet Infos pour tous les usagers.</Callout>
    </Screen>
  )
}

/* E2 · Ligne concernée, triée par pertinence */
export function SignalerLigne() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { addHistory, activeTrip } = useStore()
  const { lineByCode } = useData()
  const types = useQuery('reports/types', api.reportTypes)
  const reportLines = useQuery('reports/lines', api.reportLines)
  const [picked, setLine] = useState<string>()
  const [q, setQ] = useState('')
  const [details, setDetails] = useState('')
  const type = types.data?.find((t) => t.id === params.get('type')) ?? types.data?.[0]
  // rien n'est coché d'avance, sauf si l'utilisateur a démarré un trajet sur une seule de ces lignes
  const riding = (reportLines.data ?? []).filter((l) => activeTrip?.segments.includes(l.line))
  const line = picked ?? (riding.length === 1 ? riding[0].line : undefined)
  const lines = (reportLines.data ?? []).filter((l) => (l.line + lineByCode(l.line)?.name).toLowerCase().includes(q.toLowerCase()))
  const groups = [...new Set(lines.map((l) => l.group))]

  if (!type || !reportLines.data)
    return (
      <Screen tabs={false}>
        <TopBar title="Signaler un problème" sub="Étape 2 sur 2 · Quelle ligne ?" />
        <QueryState queries={[types, reportLines]} />
      </Screen>
    )
  const Icon = ICONS[type.id] ?? Ellipsis

  const confirm = () => {
    if (!line) return
    const note = details.trim()
    addHistory({ kind: 'signalement', title: `${type.label} signalé · ${line}`, sub: `Signalement · en attente de confirmation${note && ` · « ${note} »`}` })
    confetti({ particleCount: 80, spread: 70, origin: { y: 0.8 }, colors: ['#2448C9', '#F5C518', '#12803F'] })
    toast.success('Merci, c’est envoyé !', { description: `${type.label} sur la ligne ${line}. Il apparaîtra dans Infos.` })
    navigate('/', { replace: true })
  }

  return (
    <Screen tabs={false}>
      <TopBar title="Signaler un problème" sub="Étape 2 sur 2 · Quelle ligne ?" />
      <button type="button" onClick={() => navigate(-1)} className="flex items-center gap-2 rounded-xl bg-secondary px-3 py-2 text-primary">
        <Icon className="size-[18px]" />
        <span className="flex-1 text-left text-[15px] font-semibold">{type.label}</span>
        <span className="text-[13px] font-semibold">Modifier</span>
      </button>
      <label className="flex h-12 items-center gap-2.5 rounded-xl border bg-card px-3.5">
        <Search className="size-5 text-muted-foreground" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher une ligne" className="flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground" />
      </label>
      <RadioGroup value={line ?? ''} aria-label="Ligne concernée" onValueChange={setLine} className="gap-0 rounded-2xl border bg-card px-4 py-1">
        {groups.map((g) => (
          <div key={g}>
            <p className="pt-2.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{g}</p>
            {lines
              .filter((l) => l.group === g)
              .map((l) => (
                <label key={l.line} className="flex items-center gap-3 py-2.5">
                  <RadioGroupItem value={l.line} className="size-5" />
                  <LineChip code={l.line} />
                  <span className="text-[15px]">{l.direction}</span>
                </label>
              ))}
          </div>
        ))}
      </RadioGroup>
      <p className="text-[13px] text-muted-foreground">Ordre : trajet en cours, lignes proches, favoris, puis les autres.</p>
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted-foreground">
        Description (facultatif)
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={200}
          rows={3}
          placeholder="Ce qui se passe, l’arrêt ou la direction…"
          className="resize-none rounded-xl border bg-card px-3.5 py-3 text-[15px] font-normal text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-primary"
        />
      </label>
      <Button className={bigButton} disabled={!line} onClick={confirm}>
        {line ? `Confirmer le signalement · ${line}` : 'Choisissez une ligne'}
      </Button>
    </Screen>
  )
}

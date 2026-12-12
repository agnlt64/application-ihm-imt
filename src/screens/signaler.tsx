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
  const { addHistory } = useStore()
  const { lineByCode } = useData()
  const types = useQuery('reports/types', api.reportTypes)
  const reportLines = useQuery('reports/lines', api.reportLines)
  const [picked, setLine] = useState<string>()
  const [q, setQ] = useState('')
  const type = types.data?.find((t) => t.id === params.get('type')) ?? types.data?.[0]
  // par défaut : la ligne la plus pertinente (trajet en cours)
  const line = picked ?? reportLines.data?.[0]?.line
  const lines = (reportLines.data ?? []).filter((l) => (l.line + lineByCode(l.line)?.name).toLowerCase().includes(q.toLowerCase()))
  const groups = [...new Set(lines.map((l) => l.group))]

  if (!type || !line)
    return (
      <Screen tabs={false}>
        <TopBar title="Signaler un problème" sub="Étape 2 sur 2 · Quelle ligne ?" />
        <QueryState queries={[types, reportLines]} />
      </Screen>
    )
  const Icon = ICONS[type.id] ?? Ellipsis

  const confirm = () => {
    addHistory({ kind: 'signalement', title: `${type.label} signalé · ${line}`, sub: 'Signalement · en attente de confirmation' })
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
      <RadioGroup value={line} onValueChange={setLine} className="gap-0 rounded-2xl border bg-card px-4 py-1">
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
      <Button className={bigButton} onClick={confirm}>
        Confirmer le signalement
      </Button>
    </Screen>
  )
}

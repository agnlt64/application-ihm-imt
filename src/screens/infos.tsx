import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { ChevronDown, ChevronRight, Funnel, MapPin, TriangleAlert, Users } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { BlurFade } from '@/components/ui/blur-fade'
import { LineChip, Row, Screen, TopBar, bigButton } from '@/components/app/kit'
import { QueryState } from '@/components/app/query-state'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { useData } from '@/api/data-provider'
import { useQuery } from '@/api/use-query'
import type { IssueType } from '@/api/types'
import { cn } from '@/lib/utils'

/* D1 + D2 · Information sur les lignes, avec filtre des signalements */
export function Infos() {
  const navigate = useNavigate()
  const { issueFilters, setIssueFilters } = useStore()
  const { issueTypes } = useData()
  const groups = useQuery('issues', api.issues)
  // ouverture choisie par l'utilisateur ; sinon, celle proposée par l'API
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [filterOpen, setFilterOpen] = useState(false)
  const [draft, setDraft] = useState<IssueType[]>(issueFilters)

  return (
    <Screen>
      <h1 className="text-[22px] font-bold tracking-tight">Information sur les lignes</h1>
      <button
        type="button"
        onClick={() => {
          setDraft(issueFilters)
          setFilterOpen(true)
        }}
        className="flex h-12 items-center gap-2.5 rounded-xl border bg-card px-3.5 text-[15px] text-muted-foreground"
      >
        <Funnel className="size-5" />
        <span className="flex-1 text-left">Filtrer les signalements utilisateurs</span>
        <span className="rounded-full bg-secondary px-2 py-0.5 text-[11px] font-semibold text-primary">{issueFilters.length}</span>
      </button>

      <QueryState queries={[groups]} />
      {groups.data?.map((g, i) => {
        const items = g.issues.filter((x) => issueFilters.includes(x.type))
        const count = g.total ?? items.length
        const expanded = open[g.title] ?? g.defaultOpen
        const isOpen = expanded && items.length > 0
        return (
          <BlurFade key={g.title} delay={i * 0.05}>
            <section className="rounded-2xl border bg-card px-4">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpen((o) => ({ ...o, [g.title]: !expanded }))}
                className="flex w-full items-center gap-2 py-3.5 text-left"
              >
                <span className="flex-1 text-[15px] font-semibold">{g.title}</span>
                <span className={cn('rounded-full px-2 py-0.5 text-[13px] font-semibold', count > 5 ? 'bg-danger-soft text-danger' : 'bg-warning-soft text-warning')}>{count}</span>
                {isOpen ? <ChevronDown className="size-5 text-muted-foreground" /> : <ChevronRight className="size-5 text-muted-foreground" />}
              </button>
              {isOpen && (
                <div className="divide-y border-t">
                  {items.map((x) => (
                    <Row key={x.id} onClick={() => navigate(`/infos/${x.id}`)} leading={<LineChip code={x.line} />} title={x.title} sub={x.summary} chevron />
                  ))}
                </div>
              )}
            </section>
          </BlurFade>
        )
      })}

      <Dialog open={filterOpen} onOpenChange={setFilterOpen}>
        <DialogContent className="max-w-[340px] rounded-2xl">
          <DialogHeader>
            <DialogTitle>Afficher les signalements</DialogTitle>
            <DialogDescription>Choisissez les types qui vous concernent</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col">
            {issueTypes.map((t) => (
              <label key={t} className="flex items-center gap-3 py-2.5 text-[15px]">
                <Checkbox
                  className="size-5"
                  checked={draft.includes(t)}
                  onCheckedChange={(c) => setDraft((d) => (c ? [...d, t] : d.filter((x) => x !== t)))}
                />
                {t}
              </label>
            ))}
          </div>
          <Button
            className={bigButton}
            onClick={() => {
              setIssueFilters(draft)
              setFilterOpen(false)
            }}
          >
            Valider
          </Button>
        </DialogContent>
      </Dialog>
    </Screen>
  )
}

/* D3 · Détail d'un problème */
export function InfoDetail() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { lineByCode } = useData()
  const groups = useQuery('issues', api.issues)
  const all = groups.data?.flatMap((g) => g.issues) ?? []
  const issue = all.find((x) => x.id === id) ?? all[0]
  if (!issue)
    return (
      <Screen>
        <TopBar title="Information" />
        <QueryState queries={[groups]} />
      </Screen>
    )
  const line = lineByCode(issue.line)
  return (
    <Screen>
      <TopBar title={`Ligne ${issue.line} · ${issue.type === 'Ligne bloquée' ? 'déviée' : issue.type.toLowerCase()}`} sub={line?.name} />
      <span className="flex w-fit items-center gap-1.5 rounded-lg bg-danger-soft px-2.5 py-1 text-[13px] font-semibold text-danger">
        <TriangleAlert className="size-4" />
        {issue.summary}
        {issue.until && ` · jusqu’au ${issue.until}`}
      </span>
      <div className="flex flex-col gap-3.5 rounded-2xl border bg-card p-4">
        <div>
          <p className="text-[13px] font-semibold text-muted-foreground">Cause</p>
          <p className="text-[15px]">{issue.cause}</p>
        </div>
        <div>
          <p className="text-[13px] font-semibold text-muted-foreground">Informations</p>
          <p className="text-[15px]">{issue.info}</p>
        </div>
      </div>
      {issue.impactedStop && (
        <div className="flex flex-col gap-2 rounded-2xl border bg-card p-4">
          <p className="text-[13px] font-semibold text-muted-foreground">1 arrêt impacté</p>
          <p className="flex items-center gap-2.5">
            <MapPin className="size-5 text-destructive" />
            <span className="flex-1 text-[15px] font-semibold">{issue.impactedStop}</span>
            <span className="text-[13px] text-destructive">non desservi</span>
          </p>
        </div>
      )}
      <p className="flex items-center gap-2.5 text-[13px] text-muted-foreground">
        <Users className="size-[18px]" /> Confirmé par {issue.reports} signalements d’usagers
      </p>
      <Button variant="outline" className={`${bigButton} border-primary text-primary`} onClick={() => navigate('/horaires')}>
        Voir les horaires de la {issue.line}
      </Button>
    </Screen>
  )
}

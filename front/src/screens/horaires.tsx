import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { CircleMinus, CirclePlus, Footprints, LocateFixed, MapPin, Moon, Search, Star, TriangleAlert } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { BlurFade } from '@/components/ui/blur-fade'
import { Callout, ChipButton, IconBubble, LineBadge, LineChip, ListCard, RoundButton, Row, Screen, SectionTitle, TopBar } from '@/components/app/kit'
import { QueryState } from '@/components/app/query-state'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { useData } from '@/api/data-provider'
import { useQuery } from '@/api/use-query'
import type { Mode, Stop } from '@/api/types'
import { toastUndo } from '@/lib/undo'
import { cn } from '@/lib/utils'

type Tab = 'favoris' | Mode
const TABS: { id: Tab; label: string }[] = [
  { id: 'favoris', label: 'Favoris' },
  { id: 'tram', label: 'Tramway' },
  { id: 'velo', label: 'Vélo' },
  { id: 'bus', label: 'Bus' },
]

/** Prochain passage dans chaque direction. */
function NextDepartures({ directions = [], withLine }: { directions?: Stop['directions']; withLine?: boolean }) {
  return directions.map((d) => (
    <span key={d.line + d.label} className="mt-1 flex items-center gap-1.5">
      {withLine && <LineBadge code={d.line} />}
      <span className="min-w-0 flex-1 truncate">{d.label}</span>
      <span className="shrink-0 font-semibold text-primary">{d.times[0]} min</span>
    </span>
  ))
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" aria-label={label} onClick={onClick} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full active:bg-muted">
      <CircleMinus className="size-[22px] text-destructive" />
    </button>
  )
}

/* C1 / C2 · Horaires : favoris ou lignes à proximité */
export function Horaires() {
  const navigate = useNavigate()
  const { favLines, favStops, toggleFavLine, toggleFavStop, restore } = useStore()
  const { lineByCode } = useData()
  const stops = useQuery('stops', api.stops)
  const nearby = useQuery('stops/nearby', api.nearby)
  const [tab, setTab] = useState<Tab>('favoris')
  const [q, setQ] = useState('')
  // le retrait d'un favori n'apparaît qu'après « Modifier »
  const [editing, setEditing] = useState(false)
  const match = (s: string) => s.toLowerCase().includes(q.toLowerCase())
  const shownLines = favLines.filter((c) => match(c + lineByCode(c)?.name))
  const shownStops = stops.data?.filter((s) => favStops.includes(s.id) && match(s.name)) ?? []

  const removeLine = (code: string) => {
    toggleFavLine(code)
    toastUndo(`Ligne ${code} retirée des favoris`, () => restore('favLines', code, favLines.indexOf(code)))
  }
  const removeStop = (stop: Stop) => {
    toggleFavStop(stop.id)
    toastUndo(`${stop.name} retiré des favoris`, () => restore('favStops', stop.id, favStops.indexOf(stop.id)))
  }

  return (
    <Screen>
      <h1 className="text-[28px] font-bold tracking-tight">Horaires</h1>
      <div className="relative">
        <Search className="absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher un arrêt / ligne" className="h-12 rounded-xl bg-card pl-[46px] text-[15px]" />
      </div>
      <div className="no-scrollbar -mx-5 flex gap-2 overflow-x-auto px-5" role="tablist">
        {TABS.map((t) => (
          <ChipButton key={t.id} role="tab" aria-selected={tab === t.id} selected={tab === t.id} onClick={() => {
              setTab(t.id)
              setEditing(false)
            }}>
            {t.label}
          </ChipButton>
        ))}
      </div>
      <QueryState queries={[stops, nearby]} />

      {tab === 'favoris' ? (
        <>
          <SectionTitle
            action={
              favLines.length + favStops.length > 0 && (
                <button type="button" aria-pressed={editing} onClick={() => setEditing((e) => !e)} className="-my-2 -mr-2 h-11 px-2 text-[13px] font-semibold text-primary">
                  {editing ? 'Terminer' : 'Modifier'}
                </button>
              )
            }
          >
            Mes lignes
          </SectionTitle>
          {shownLines.length ? (
            <ListCard>
              {shownLines.map((c) => {
                const near = nearby.data?.find((n) => n.line === c)
                const departures = stops.data?.find((s) => s.id === near?.stopId)?.directions.filter((d) => d.line === c)
                return (
                  <Row
                    key={c}
                    onClick={!editing && near ? () => navigate(`/horaires/arret/${near.stopId}`) : undefined}
                    leading={<LineChip code={c} />}
                    title={lineByCode(c)?.name}
                    sub={
                      <>
                        {near && `${near.stop} · ${near.distance}`}
                        {!editing && <NextDepartures directions={departures} />}
                      </>
                    }
                    trailing={editing && <RemoveButton label={`Retirer la ligne ${c} des favoris`} onClick={() => removeLine(c)} />}
                    chevron={!editing && !!near}
                  />
                )
              })}
            </ListCard>
          ) : (
            <p className="text-[13px] text-muted-foreground">
              {favLines.length ? 'Aucune ligne favorite ne correspond.' : 'Aucune ligne favorite. Ajoutez-en depuis les onglets Tramway, Vélo ou Bus avec ⊕.'}
            </p>
          )}
          <SectionTitle>Mes arrêts</SectionTitle>
          {shownStops.length ? (
            <ListCard>
              {shownStops.map((s) => (
                <Row
                  key={s.id}
                  onClick={editing ? undefined : () => navigate(`/horaires/arret/${s.id}`)}
                  leading={<IconBubble icon={MapPin} size="sm" />}
                  title={s.name}
                  sub={
                    <>
                      {s.distance}
                      {!editing && <NextDepartures directions={s.directions} withLine />}
                    </>
                  }
                  trailing={editing && <RemoveButton label={`Retirer l’arrêt ${s.name} des favoris`} onClick={() => removeStop(s)} />}
                  chevron={!editing}
                />
              ))}
            </ListCard>
          ) : (
            stops.data && (
              <p className="text-[13px] text-muted-foreground">
                {favStops.length ? 'Aucun arrêt favori ne correspond.' : 'Aucun arrêt favori. Ajoutez-en avec l’étoile, depuis les horaires d’un arrêt.'}
              </p>
            )
          )}
        </>
      ) : (
        <BlurFade key={tab} className="flex flex-col gap-4">
          <p className="flex items-center gap-1.5 text-[13px] text-muted-foreground">
            <LocateFixed className="size-4 text-primary" /> Triées par proximité de votre position
          </p>
          <ListCard>
            {nearby.data
              ?.filter((n) => lineByCode(n.line)?.mode === tab && match(n.line + n.stop + lineByCode(n.line)?.name))
              .map((n) => {
                const fav = favLines.includes(n.line)
                return (
                  <Row
                    key={n.line}
                    onClick={() => navigate(`/horaires/arret/${n.stopId}`)}
                    leading={<LineChip code={n.line} />}
                    title={lineByCode(n.line)?.name}
                    sub={`Arrêt ${n.stop}`}
                    trailing={
                      <span className="flex items-center gap-3">
                        <span className="text-[13px] font-semibold text-muted-foreground">{n.distance}</span>
                        <span
                          role="button"
                          tabIndex={0}
                          aria-label={fav ? `Retirer ${n.line} des favoris` : `Ajouter ${n.line} aux favoris`}
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleFavLine(n.line)
                          }}
                        >
                          {fav ? <Star className="size-[22px] fill-primary text-primary" /> : <CirclePlus className="size-[22px] text-primary" />}
                        </span>
                      </span>
                    }
                  />
                )
              })}
          </ListCard>
          <Callout icon={MapPin} tone="info">
            Sans localisation, les distances ne sont pas affichées.
          </Callout>
        </BlurFade>
      )}
    </Screen>
  )
}

/* C3 · Horaires d'un arrêt */
export function Arret() {
  const { id } = useParams()
  const { favStops, toggleFavStop } = useStore()
  const stops = useQuery('stops', api.stops)
  const stop = stops.data?.find((s) => s.id === id) ?? stops.data?.[0]
  if (!stop)
    return (
      <Screen>
        <TopBar title="Arrêt" />
        <QueryState queries={[stops]} />
      </Screen>
    )
  const fav = favStops.includes(stop.id)
  return (
    <Screen>
      <TopBar
        title={stop.name}
        sub={`Arrêt · Lignes ${stop.lines.join(', ')}`}
        right={
          <RoundButton tone="soft" aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'} aria-pressed={fav} onClick={() => toggleFavStop(stop.id)}>
            <Star className={cn('size-5', fav && 'fill-primary')} />
          </RoundButton>
        }
      />
      <span className="flex w-fit items-center gap-2 rounded-full bg-secondary px-3 py-1.5 text-[13px] font-semibold text-primary">
        <Footprints className="size-4" /> À {stop.distance} · {stop.walkMinutes} min à pied
      </span>
      {stop.directions.map((d, i) => (
        <BlurFade key={d.label} delay={i * 0.08}>
          <div className="flex flex-col gap-3 rounded-2xl border bg-card p-4">
            <div className="flex items-center gap-2">
              <LineChip code={d.line} />
              <span className="text-[15px] font-semibold">{d.label}</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {d.times.map((t, j) => (
                <div key={t} className={cn('flex flex-col items-center rounded-xl py-2.5', j === 0 ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                  <span className={cn('font-semibold', j === 0 ? 'text-[17px]' : 'text-[15px]')}>{t} min</span>
                  <span className={cn('text-[11px] font-medium', j === 0 ? 'text-primary-foreground/85' : 'text-muted-foreground')}>{j === 0 ? 'temps réel' : 'prévu'}</span>
                </div>
              ))}
            </div>
          </div>
        </BlurFade>
      ))}
      <p className="flex items-center gap-2.5 text-[13px] font-semibold text-muted-foreground">
        <Moon className="size-[18px]" /> Dernier départ à {stop.lastDeparture}
      </p>
      {stop.problem && (
        <Callout tone="warning" icon={TriangleAlert}>
          <span className="block font-semibold">Problème sur la ligne</span>
          <span className="text-foreground">{stop.problem}</span>
        </Callout>
      )}
    </Screen>
  )
}

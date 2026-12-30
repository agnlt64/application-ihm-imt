import { useEffect, useState } from 'react'
import { ArrowLeftRight, Bell, BellRing, Flag } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { LineChip, RoundButton, bigButton } from '@/components/app/kit'
import { useData } from '@/api/data-provider'
import type { TripAlerts, TripStep } from '@/api/types'
import { useStore } from '@/store'

// Interface seulement : les préférences sont enregistrées dans le store, mais
// aucune notification n'est encore envoyée (fonctionnalité réelle à venir).

export type AlertStop = { place: string; kind: 'change' | 'arrival'; time: string; line?: string; direction?: string }

/** Arrêts du trajet pour lesquels on peut être prévenu : chaque correspondance et l'arrêt où l'on descend pour de bon. */
export function alertStops(steps: TripStep[]): AlertStop[] {
  const stops: AlertStop[] = []
  steps.forEach((s, i) => {
    // on descend à l'étape qui suit une ligne ; si on y reprend une ligne, c'est une correspondance
    if (!steps[i - 1]?.line) return
    if (s.line) stops.push({ place: s.place, kind: 'change', time: s.time, line: s.line, direction: s.direction })
    else stops.push({ place: s.place, kind: 'arrival', time: s.time })
  })
  return stops
}

/** Lieux pour lesquels une notification est prévue (aucun si désactivé ou réglé pour un autre trajet). */
export function alertedPlaces(alerts: TripAlerts, tripId: string, stops: AlertStop[]) {
  if (!alerts.enabled || alerts.tripId !== tripId) return []
  const places = stops.map((s) => s.place)
  return alerts.stops ? places.filter((p) => alerts.stops!.includes(p)) : places
}

const listFr = (items: string[]) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} et ${items[items.length - 1]}`)

/** Bouton cloche de l'en-tête du trajet. */
export function TripAlertsButton({ active, onClick }: { active: boolean; onClick: () => void }) {
  return (
    <RoundButton tone={active ? 'primary' : 'surface'} aria-label="Notifications d’arrivée" aria-pressed={active} onClick={onClick}>
      {active ? <BellRing className="size-5" /> : <Bell className="size-5" />}
    </RoundButton>
  )
}

/** Rappel affiché sous le résumé du trajet quand des notifications sont prévues. */
export function TripAlertsSummary({ count, leadMinutes, onClick }: { count: number; leadMinutes: number; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-fit items-center gap-1.5 rounded-full bg-secondary px-2.5 py-1 text-[13px] font-semibold text-primary">
      <BellRing className="size-4" />
      Prévenu {leadMinutes} min avant · {count} arrêt{count > 1 ? 's' : ''}
    </button>
  )
}

/** Panneau de réglage des notifications d'arrivée. */
export function TripAlertsDrawer({ open, onOpenChange, tripId, stops }: { open: boolean; onOpenChange: (open: boolean) => void; tripId: string; stops: AlertStop[] }) {
  const { tripAlerts, setTripAlerts } = useStore()
  const { leadMinutes: leadOptions } = useData().config.tripAlerts
  const [selected, setSelected] = useState<string[]>([])
  const [lead, setLead] = useState(tripAlerts.leadMinutes)

  // à chaque ouverture, on repart des préférences enregistrées (par défaut : tous les arrêts)
  useEffect(() => {
    if (!open) return
    const previous = tripAlerts.tripId === tripId ? tripAlerts.stops : undefined
    setSelected(stops.map((s) => s.place).filter((p) => !previous || previous.includes(p)))
    setLead(tripAlerts.leadMinutes)
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (place: string, on: boolean) => setSelected((s) => (on ? [...s, place] : s.filter((p) => p !== place)))
  const ordered = stops.map((s) => s.place).filter((p) => selected.includes(p))

  const enable = () => {
    setTripAlerts({ enabled: true, leadMinutes: lead, tripId, stops: ordered })
    toast.success('Notifications activées', { description: `${lead} min avant ${listFr(ordered)}` })
    onOpenChange(false)
  }
  const disable = () => {
    setTripAlerts({ ...tripAlerts, enabled: false })
    toast('Notifications désactivées')
    onOpenChange(false)
  }

  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-w-[430px]">
        <DrawerHeader className="text-left">
          <DrawerTitle className="text-[17px]">Me prévenir à l’approche</DrawerTitle>
          <DrawerDescription>Une notification avant chaque arrêt choisi, pour ne pas le manquer.</DrawerDescription>
        </DrawerHeader>
        <div className="flex flex-col gap-4 px-5 pb-[max(env(safe-area-inset-bottom),20px)]">
          <div className="divide-y rounded-2xl border bg-card px-4">
            {stops.map((s) => {
              const Icon = s.kind === 'arrival' ? Flag : ArrowLeftRight
              const id = `alerte-${s.place}`
              return (
                <label key={s.place} htmlFor={id} className="flex items-center gap-3 py-3">
                  <span className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-secondary text-primary">
                    <Icon className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold">{s.place}</span>
                    <span className="block text-[13px] text-muted-foreground">
                      {s.kind === 'arrival' ? 'Arrêt final' : 'Correspondance'} · {s.time}
                    </span>
                    {s.line && (
                      <span className="mt-1 flex items-center gap-1.5 text-[13px] text-muted-foreground">
                        <LineChip code={s.line} /> {s.direction}
                      </span>
                    )}
                  </span>
                  <Switch id={id} checked={selected.includes(s.place)} onCheckedChange={(on) => toggle(s.place, on)} aria-label={`Me prévenir avant ${s.place}`} />
                </label>
              )
            })}
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-[13px] font-semibold text-muted-foreground">Me prévenir</p>
            <ToggleGroup
              type="single"
              value={String(lead)}
              onValueChange={(v) => v && setLead(Number(v))}
              className="w-full rounded-xl bg-muted p-1"
              aria-label="Délai avant l’arrêt"
            >
              {leadOptions.map((m) => (
                <ToggleGroupItem key={m} value={String(m)} className="h-9 flex-1 rounded-lg data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
                  {m} min avant
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          <Button className={bigButton} disabled={ordered.length === 0} onClick={enable}>
            {tripAlerts.enabled ? 'Enregistrer' : 'Activer les notifications'}
          </Button>
          {tripAlerts.enabled && (
            <Button variant="outline" className={`${bigButton} border-primary text-primary`} onClick={disable}>
              Désactiver
            </Button>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  )
}

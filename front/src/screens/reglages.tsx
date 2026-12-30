import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { useTheme } from 'next-themes'
import { MapPin, Monitor, Moon, Pencil, Plus, RotateCcw, Sun } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group'
import { IconBubble, ListCard, Row, Screen, SectionTitle, TopBar, bigButton } from '@/components/app/kit'
import { QueryState } from '@/components/app/query-state'
import { PLACE_ICON, SavedPlaceDrawer, useSavedPlaces } from '@/components/app/saved-places'
import { useData } from '@/api/data-provider'
import type { SavedPlace } from '@/api/types'
import { useStore } from '@/store'

const THEMES = [
  { id: 'light', label: 'Clair', icon: Sun },
  { id: 'dark', label: 'Sombre', icon: Moon },
  { id: 'system', label: 'Système', icon: Monitor },
]

/* G4 · Réglages : pseudo, thème, adresses, notifications et réinitialisation */
export function Reglages() {
  const navigate = useNavigate()
  const { pseudo, setPseudo, tripAlerts, setTripAlerts, reset } = useStore()
  const { leadMinutes } = useData().config.tripAlerts
  const { theme, setTheme } = useTheme()
  const { query, places } = useSavedPlaces()
  const [name, setName] = useState(pseudo)
  const [edited, setEdited] = useState<SavedPlace | 'nouvelle' | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const trimmed = name.trim()

  return (
    <Screen>
      <TopBar title="Réglages" sub="Enregistrés sur cet appareil" />

      <form
        className="mt-2 flex flex-col gap-2.5"
        onSubmit={(e) => {
          e.preventDefault()
          setPseudo(trimmed)
          setName(trimmed)
          toast.success('Pseudo enregistré')
        }}
      >
        <label htmlFor="reglage-pseudo" className="text-[17px] font-semibold">
          Pseudo
        </label>
        <div className="flex gap-2">
          <Input id="reglage-pseudo" value={name} maxLength={20} autoComplete="nickname" onChange={(e) => setName(e.target.value)} className="h-12 flex-1 rounded-xl bg-card px-4 text-[15px]" />
          <Button type="submit" className="h-12 rounded-xl px-4" disabled={!trimmed || trimmed === pseudo}>
            Enregistrer
          </Button>
        </div>
      </form>

      <SectionTitle>Thème</SectionTitle>
      <ToggleGroup type="single" value={theme} onValueChange={(v) => v && setTheme(v)} className="w-full rounded-xl bg-muted p-1" aria-label="Thème">
        {THEMES.map(({ id, label, icon: Icon }) => (
          <ToggleGroupItem key={id} value={id} className="h-11 flex-1 rounded-lg data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
            <Icon className="size-4" /> {label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <SectionTitle>Mes adresses</SectionTitle>
      <QueryState queries={[query]} />
      <ListCard>
        {places.map((p) => (
          <Row
            key={p.id}
            onClick={() => setEdited(p)}
            leading={<IconBubble icon={PLACE_ICON[p.kind] ?? MapPin} />}
            title={p.label}
            sub={p.address}
            trailing={<Pencil className="size-4 text-muted-foreground" aria-label="Modifier" />}
          />
        ))}
        <Row onClick={() => setEdited('nouvelle')} leading={<IconBubble icon={Plus} />} title={<span className="font-semibold text-primary">Ajouter une adresse</span>} />
      </ListCard>

      <SectionTitle>Notifications de trajet</SectionTitle>
      <div className="flex flex-col gap-2">
        <p className="text-[13px] text-muted-foreground">Délai proposé avant chaque arrêt. Les notifications s’activent avec la cloche, sur un trajet.</p>
        <ToggleGroup
          type="single"
          value={String(tripAlerts.leadMinutes)}
          onValueChange={(v) => v && setTripAlerts({ ...tripAlerts, leadMinutes: Number(v) })}
          className="w-full rounded-xl bg-muted p-1"
          aria-label="Délai avant l’arrêt"
        >
          {leadMinutes.map((m) => (
            <ToggleGroupItem key={m} value={String(m)} className="h-11 flex-1 rounded-lg data-[state=on]:bg-primary data-[state=on]:text-primary-foreground">
              {m} min avant
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      </div>

      <SectionTitle>Données</SectionTitle>
      <Button variant="outline" className={`${bigButton} text-destructive`} onClick={() => setConfirmReset(true)}>
        <RotateCcw className="size-5" /> Réinitialiser la démo
      </Button>

      <SavedPlaceDrawer place={edited} onClose={() => setEdited(null)} />

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent showCloseButton={false} className="max-w-[340px] rounded-2xl">
          <DialogTitle className="text-[17px]">Réinitialiser la démo ?</DialogTitle>
          <DialogDescription>Votre pseudo, vos favoris, vos adresses, votre sortie et votre historique seront effacés. Cette action est définitive.</DialogDescription>
          <div className="flex flex-col gap-2">
            <Button
              variant="destructive"
              className={bigButton}
              onClick={() => {
                reset()
                navigate('/')
              }}
            >
              Tout réinitialiser
            </Button>
            <Button variant="outline" className={bigButton} onClick={() => setConfirmReset(false)}>
              Garder mes données
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </Screen>
  )
}

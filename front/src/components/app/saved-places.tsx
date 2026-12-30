import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Briefcase, GraduationCap, House, MapPin, Trash2, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle } from '@/components/ui/drawer'
import { Input } from '@/components/ui/input'
import { bigButton } from '@/components/app/kit'
import { useStore } from '@/store'
import { api } from '@/api/client'
import { useQuery } from '@/api/use-query'
import type { SavedPlace } from '@/api/types'
import { toastUndo } from '@/lib/undo'

export const PLACE_ICON: Record<SavedPlace['kind'], LucideIcon> = { home: House, school: GraduationCap, work: Briefcase, other: MapPin }

/** Adresses enregistrées : celles de l'API, tant que l'utilisateur ne les a pas modifiées sur l'appareil. */
export function useSavedPlaces() {
  const { savedPlaces } = useStore()
  const query = useQuery('places/saved', api.savedPlaces)
  return { query, places: savedPlaces ?? query.data ?? [] }
}

/** Ajout (`place` = 'nouvelle'), modification ou suppression d'une adresse enregistrée. */
export function SavedPlaceDrawer({ place, onClose }: { place: SavedPlace | 'nouvelle' | null; onClose: () => void }) {
  const { setSavedPlaces } = useStore()
  const { places } = useSavedPlaces()
  const [label, setLabel] = useState('')
  const [address, setAddress] = useState('')
  const existing = place === 'nouvelle' ? null : place

  useEffect(() => {
    if (!place) return
    setLabel(existing?.label ?? '')
    setAddress(existing?.address ?? '')
  }, [place]) // eslint-disable-line react-hooks/exhaustive-deps

  const save = () => {
    const next = { label: label.trim(), address: address.trim() }
    if (existing) {
      // la durée connue ne vaut que pour l'ancienne adresse
      const duration = next.address === existing.address ? existing.duration : undefined
      setSavedPlaces(places.map((p) => (p.id === existing.id ? { ...p, ...next, duration } : p)))
    } else {
      setSavedPlaces([...places, { id: crypto.randomUUID(), kind: 'other', ...next }])
    }
    toast.success('Adresse enregistrée')
    onClose()
  }
  const remove = () => {
    if (!existing) return
    setSavedPlaces(places.filter((p) => p.id !== existing.id))
    toastUndo(`${existing.label} supprimé de vos adresses`, () => setSavedPlaces(places))
    onClose()
  }

  return (
    <Drawer open={!!place} onOpenChange={(open) => !open && onClose()}>
      <DrawerContent className="mx-auto max-w-[430px]">
        <DrawerHeader>
          <DrawerTitle className="text-[17px]">{existing ? `Modifier « ${existing.label} »` : 'Nouvelle adresse'}</DrawerTitle>
          <DrawerDescription>Un raccourci vers vos lieux habituels, sur l’accueil.</DrawerDescription>
        </DrawerHeader>
        <form
          className="flex flex-col gap-4 px-5 pb-[max(env(safe-area-inset-bottom),20px)]"
          onSubmit={(e) => {
            e.preventDefault()
            save()
          }}
        >
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted-foreground">
            Nom
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Travail, salle de sport…" className="h-12 rounded-xl px-4 text-[15px] font-normal text-foreground" />
          </label>
          <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-muted-foreground">
            Adresse
            <Input value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Rue, arrêt ou lieu" className="h-12 rounded-xl px-4 text-[15px] font-normal text-foreground" />
          </label>
          <Button type="submit" className={bigButton} disabled={!label.trim() || !address.trim()}>
            Enregistrer
          </Button>
          {existing && (
            <Button type="button" variant="ghost" className={`${bigButton} text-destructive`} onClick={remove}>
              <Trash2 className="size-5" /> Supprimer
            </Button>
          )}
        </form>
      </DrawerContent>
    </Drawer>
  )
}

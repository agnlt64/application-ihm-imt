import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ThemeProvider } from 'next-themes'
import { CloudOff, LoaderCircle } from 'lucide-react'
import { Toaster } from '@/components/ui/sonner'
import { Button } from '@/components/ui/button'
import { PhoneFrame } from '@/components/app/kit'
import { DataProvider } from '@/api/data-provider'
import { StoreProvider, useStore } from '@/store'
import { Accueil, Bienvenue, TrajetChoisi, TrajetEnCours } from '@/screens/accueil'
import { ItineraireResultats, ItineraireSaisie } from '@/screens/itineraire'
import { Arret, Horaires } from '@/screens/horaires'
import { InfoDetail, Infos } from '@/screens/infos'
import { SignalerLigne, SignalerType } from '@/screens/signaler'
import { Activites, MaSortie, ModifierRoue, RechercheActivite, Roue } from '@/screens/activites'
import { Reglages } from '@/screens/reglages'
import { Classement, Compte, Historique } from '@/screens/compte'

/** Au premier lancement, on montre l'écran de bienvenue (retour utilisateur V2). */
function RequireOnboarding({ children }: { children: ReactNode }) {
  const { onboarded } = useStore()
  return onboarded ? children : <Navigate to="/bienvenue" replace />
}

/** Écran affiché tant que les données de référence ne sont pas chargées. */
function Startup({ error, retry }: { error?: Error; retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
      {error ? (
        <>
          <CloudOff className="size-10 text-destructive" />
          <p role="alert" className="text-[15px] font-semibold">
            Impossible de joindre le serveur.
          </p>
          <Button onClick={retry}>Réessayer</Button>
        </>
      ) : (
        <p role="status" className="flex items-center gap-2 text-[15px] text-muted-foreground">
          <LoaderCircle className="size-5 animate-spin" /> Chargement…
        </p>
      )}
    </main>
  )
}

export function App() {
  return (
    // la clé est aussi lue par le script d'index.html
    <ThemeProvider attribute="class" defaultTheme="system" storageKey="bougez-nantes-theme" disableTransitionOnChange>
      <BrowserRouter>
        <PhoneFrame>
          <DataProvider fallback={(state) => <Startup {...state} />}>
            <StoreProvider>
              <Routes>
                <Route path="/bienvenue" element={<Bienvenue />} />
                <Route
                  path="/"
                  element={
                    <RequireOnboarding>
                      <Accueil />
                    </RequireOnboarding>
                  }
                />
                <Route path="/trajet" element={<TrajetEnCours />} />
                <Route path="/trajet/:id" element={<TrajetChoisi />} />
                <Route path="/itineraire" element={<ItineraireSaisie />} />
                <Route path="/itineraire/resultats" element={<ItineraireResultats />} />
                <Route path="/horaires" element={<Horaires />} />
                <Route path="/horaires/arret/:id" element={<Arret />} />
                <Route path="/infos" element={<Infos />} />
                <Route path="/infos/:id" element={<InfoDetail />} />
                <Route path="/signaler" element={<SignalerType />} />
                <Route path="/signaler/ligne" element={<SignalerLigne />} />
                <Route path="/activites" element={<Activites />} />
                <Route path="/activites/recherche" element={<RechercheActivite />} />
                <Route path="/activites/roue" element={<Roue />} />
                <Route path="/activites/roue/modifier" element={<ModifierRoue />} />
                <Route path="/activites/sortie" element={<MaSortie />} />
                <Route path="/compte" element={<Compte />} />
                <Route path="/compte/reglages" element={<Reglages />} />
                <Route path="/compte/classement" element={<Classement />} />
                <Route path="/compte/historique" element={<Historique />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </StoreProvider>
          </DataProvider>
          <Toaster position="top-center" richColors />
        </PhoneFrame>
      </BrowserRouter>
    </ThemeProvider>
  )
}

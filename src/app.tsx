import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { Toaster } from '@/components/ui/sonner'
import { PhoneFrame } from '@/components/app/kit'
import { StoreProvider, useStore } from '@/store'
import { Accueil, Bienvenue, TrajetChoisi } from '@/screens/accueil'
import { ItineraireResultats, ItineraireSaisie } from '@/screens/itineraire'
import { Arret, Horaires } from '@/screens/horaires'
import { InfoDetail, Infos } from '@/screens/infos'
import { SignalerLigne, SignalerType } from '@/screens/signaler'
import { Activites, MaSortie, ModifierRoue, RechercheActivite, Roue } from '@/screens/activites'
import { Classement, Compte, Historique } from '@/screens/compte'

/** Au premier lancement, on montre l'écran de bienvenue (retour utilisateur V2). */
function RequireOnboarding({ children }: { children: ReactNode }) {
  const { onboarded } = useStore()
  return onboarded ? children : <Navigate to="/bienvenue" replace />
}

export function App() {
  return (
    <StoreProvider>
      <BrowserRouter>
        <PhoneFrame>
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
            <Route path="/trajet" element={<TrajetChoisi />} />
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
            <Route path="/compte/classement" element={<Classement />} />
            <Route path="/compte/historique" element={<Historique />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <Toaster position="top-center" richColors />
        </PhoneFrame>
      </BrowserRouter>
    </StoreProvider>
  )
}

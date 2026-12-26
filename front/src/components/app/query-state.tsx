import { CloudOff, LoaderCircle } from 'lucide-react'
import type { Query } from '@/api/use-query'
import { Callout } from '@/components/app/kit'

/** Affiche le chargement ou l'erreur d'une ou plusieurs requêtes ; rien quand tout est prêt. */
export function QueryState({ queries }: { queries: Query<unknown>[] }) {
  const failed = queries.filter((q) => q.error)
  if (failed.length) {
    return (
      <Callout tone="danger" icon={CloudOff} onClick={() => failed.forEach((q) => q.retry())}>
        <span role="alert">Impossible de charger les données. Touchez pour réessayer.</span>
      </Callout>
    )
  }
  if (queries.some((q) => q.loading)) {
    return (
      <p role="status" className="flex items-center justify-center gap-2 py-6 text-[13px] text-muted-foreground">
        <LoaderCircle className="size-4 animate-spin" /> Chargement…
      </p>
    )
  }
  return null
}

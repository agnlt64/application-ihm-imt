import { toast } from 'sonner'

/** Confirme une suppression en laissant le temps de l'annuler. */
export const toastUndo = (message: string, undo: () => void) => toast(message, { duration: 6000, action: { label: 'Annuler', onClick: undo } })

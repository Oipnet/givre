import type { KeptLine } from '~/lib/stock'

interface UndoMessage {
  texte: string
  /** Faux pour un simple avis, sans « Annuler ». */
  annulable?: boolean
  /** La ligne d'où l'on a sorti une unité, telle qu'elle était, tant que la sortie peut être annulée. */
  line?: KeptLine
}

/** La dernière action à pouvoir annuler. Le message passe d'une page à l'autre, jusqu'au UxAnnulation qui le montre. */
export function useUndo() {
  const message = useState<UndoMessage | null>('undo-message', () => null)
  const action = useState<(() => Promise<void>) | null>('undo-action', () => null)

  /** Avec `line`, les actions qui se suivent sur la même ligne s'annulent ensemble. */
  function offer(texte: string, undo: () => Promise<void>, line?: KeptLine) {
    const kept = message.value?.line
    const following = line !== undefined && kept?.id === line.id
    const previous = following ? action.value : null
    action.value = previous ? async () => void await Promise.all([previous(), undo()]) : undo
    message.value = { texte, line: following ? kept : line }
  }

  /** Un avis au même endroit, près du pouce : en haut de l'écran, une erreur passerait inaperçue. */
  function warn(texte: string) {
    action.value = null
    message.value = { texte, annulable: false }
  }

  async function undo() {
    const current = action.value
    action.value = null
    try {
      await current?.()
    }
    catch {
      warn('L’annulation n’a pas été enregistrée. Vérifiez le réseau, puis le stock.')
    }
  }

  return { message, offer, warn, undo }
}

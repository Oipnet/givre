interface UndoMessage {
  texte: string
  /** Faux pour un simple avis, sans « Annuler ». */
  annulable?: boolean
  /** L'article sorti, tant que sa sortie peut être annulée. */
  itemId?: string
}

/** La dernière action à pouvoir annuler. Le message passe d'une page à l'autre, jusqu'au UxAnnulation qui le montre. */
export function useUndo() {
  const message = useState<UndoMessage | null>('undo-message', () => null)
  const action = useState<(() => Promise<void>) | null>('undo-action', () => null)

  /** Avec `itemId`, les actions qui se suivent sur le même article s'annulent ensemble. */
  function offer(texte: string, undo: () => Promise<void>, itemId?: string) {
    const previous = itemId && message.value?.itemId === itemId ? action.value : null
    action.value = previous ? async () => void await Promise.all([previous(), undo()]) : undo
    message.value = { texte, itemId }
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

/** La dernière action à pouvoir annuler. Le message passe d'une page à l'autre, jusqu'au UxAnnulation qui le montre. */
export function useUndo() {
  const message = useState<{ texte: string } | null>('undo-message', () => null)
  const action = useState<(() => Promise<void>) | null>('undo-action', () => null)

  function offer(texte: string, undo: () => Promise<void>) {
    action.value = undo
    message.value = { texte }
  }

  async function undo() {
    await action.value?.()
  }

  return { message, offer, undo }
}

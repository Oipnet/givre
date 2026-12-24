/** La sortie « −1 » : elle agit tout de suite, et « Annuler » reste proposé quelques secondes. */
export function useExit() {
  const { items, move } = useItems()
  const { offer, warn } = useUndo()

  async function takeOut({ id, name }: Item) {
    const sent = move(id, 'exit', -1)
    let undone = false

    const left = items.value?.find(item => item.id === id)?.quantity
    offer(left ? `${name} : il en reste ${left}` : `${name} : c’était le dernier`, async () => {
      undone = true
      const failed = sent.then(() => false, () => true)
      try {
        await move(id, 'correction', 1, undefined, sent)
      }
      catch (error) {
        // Une sortie jamais enregistrée n'a pas besoin d'être annulée.
        if (!await failed) throw error
      }
    }, id)

    try {
      await sent
    }
    catch {
      if (!undone) warn(`${name} : la sortie n’a pas été enregistrée. Réessayez.`)
    }
  }

  return { takeOut }
}

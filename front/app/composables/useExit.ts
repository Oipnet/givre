import type { StockLine } from '~/lib/stock'
import { lineOf } from '~/lib/stock'

/** La sortie « −1 » et son contraire : chacun agit tout de suite, et « Annuler » reste proposé quelques secondes. */
export function useExit() {
  const { items, move } = useItems()
  const { offer, warn } = useUndo()

  /** Sort une unité du lot le plus urgent. */
  async function takeOut(line: StockLine) {
    const lot = line.lots[0]
    if (!lot) return
    const { id } = lot
    const { name } = line
    const sent = move(id, 'exit', -1)
    let undone = false

    const left = items.value && lineOf(items.value, id)?.quantity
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
    }, line)

    try {
      await sent
    }
    catch {
      if (!undone) warn(`${name} : la sortie n’a pas été enregistrée. Réessayez.`)
    }
  }

  /** Remet une unité dans un lot, par une correction. */
  async function putBack({ id, name, balance }: Item) {
    // Un stock négatif s'affiche à zéro : il faut d'abord le combler pour qu'une unité apparaisse.
    const quantity = 1 - Math.min(0, balance)
    const sent = move(id, 'correction', quantity)
    const line = items.value && lineOf(items.value, id)
    offer(`${name} : il y en a ${line?.quantity}`, () => move(id, 'correction', -quantity, undefined, sent), line)
    await sent.catch(() => warn(`${name} : la correction n’a pas été enregistrée. Réessayez.`))
  }

  return { takeOut, putBack }
}

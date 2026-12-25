import type { ScannedProduct } from '~/lib/scan'
import { planExit } from '~/lib/scan'
import { isListed } from '~/lib/shopping'
import type { StockLine } from '~/lib/stock'
import { lineOf } from '~/lib/stock'
import { placeName } from '~/lib/suggestions'

/** La sortie « −1 » et son contraire : chacun agit tout de suite, et « Annuler » reste proposé quelques secondes. */
export function useExit() {
  const { items, shopping, move, moveAll } = useItems()
  const { freezers } = useFreezers()
  const { offer, warn } = useUndo()

  const listed = (name: string) => isListed(items.value ?? [], shopping.value, name)
  /** Le produit vient de passer sous son minimum : la personne doit savoir que Givre l'a noté. */
  const describeListed = (name: string, before: boolean) => !before && listed(name) ? ', ajouté aux courses' : ''

  /** Sort une unité d'un lot, le plus urgent sauf si la personne en tient un autre en main. */
  async function takeOut(line: StockLine, lot = line.lots[0]) {
    if (!lot) return
    const { id } = lot
    const { name } = line
    const before = listed(name)
    const saved = move(id, 'exit', -1)

    const left = items.value && lineOf(items.value, id)?.quantity
    offer(`${name} : ${left ? `il en reste ${left}` : 'c’était le dernier'}${describeListed(name, before)}`, async () => {
      await saved
      await move(id, 'correction', 1)
    }, line)
    await saved.catch(() => warn(`${name} : la sortie n’a pas été enregistrée. Réessayez.`))
  }

  /** Remet une unité dans un lot, par une correction. */
  async function putBack({ id, name, balance }: Item) {
    // Un stock négatif s'affiche à zéro : il faut d'abord le combler pour qu'une unité apparaisse.
    const quantity = 1 - Math.min(0, balance)
    const saved = move(id, 'correction', quantity)
    const line = items.value && lineOf(items.value, id)
    offer(`${name} : il y en a ${line?.quantity}`, async () => {
      await saved
      await move(id, 'correction', -quantity)
    }, line)
    await saved.catch(() => warn(`${name} : la correction n’a pas été enregistrée. Réessayez.`))
  }

  /** Sort un produit scanné, le plus ancien d'abord, dans tous les tiroirs. S'il en reste moins que demandé, tout sort. */
  async function takeOutOldest({ name, lots, quantity: stock }: ScannedProduct, asked: number) {
    const plan = planExit(lots, asked)
    if (!plan.length) return
    const before = listed(name)
    const saved = moveAll('exit', plan.map(({ itemId, quantity }) => ({ itemId, quantity: -quantity })))

    const quantity = Math.min(asked, stock)
    const places = new Set(plan.map(({ itemId }) => placeName(freezers.value ?? [], lots.find(({ id }) => id === itemId)?.compartmentId)))
    const from = places.size === 1 ? [...places][0] : `${places.size} tiroirs`
    offer(`Sorti de ${from} : ${quantity} × ${name}, ${stock > quantity ? `il en reste ${stock - quantity}` : 'il n’en reste plus'}${describeListed(name, before)}`, async () => {
      await saved
      await moveAll('correction', plan)
    })
    await saved.catch(() => warn(`${name} : la sortie n’a pas été enregistrée. Réessayez.`))
  }

  return { takeOut, takeOutOldest, putBack }
}

import type { Draft } from '~/lib/draft'
import { lineOf } from '~/lib/stock'

/** Le rangement d'un produit et son contraire : « Annuler » reste proposé quelques secondes. */
export function useEntry() {
  const { items, settle, moveAll } = useItems()
  const { freezers } = useFreezers()
  const { offer } = useUndo()
  const chosenFreezer = useState('chosen-freezer', () => '')

  /** Enregistre un produit complet, et montre son congélateur sur l'accueil. */
  async function putAway(draft: Draft) {
    const { itemId, name, quantity, compartmentId } = draft
    const bought = await settle([draft])
    const freezer = freezers.value?.find(({ compartments }) => compartments.some(({ id }) => id === compartmentId))
    const compartment = freezer?.compartments.find(({ id }) => id === compartmentId)
    chosenFreezer.value = freezer?.id ?? ''
    // Un même produit déjà dans ce tiroir se cumule : le message dit le total.
    const total = lineOf(items.value ?? [], itemId)?.quantity ?? quantity
    offer(`Rangé dans ${compartment?.name} : ${quantity} × ${name.trim()}${total > quantity ? `, ${total} en tout` : ''}`, () => moveAll('correction', [{ itemId, quantity: -quantity }], bought))
  }

  return { putAway }
}

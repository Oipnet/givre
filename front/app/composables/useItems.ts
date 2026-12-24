import type { Draft } from '~/lib/draft'
import { toNewItem } from '~/lib/draft'
import { uuidv7 } from '~/lib/uuid'

/**
 * Les articles du foyer courant, y compris ceux dont le stock est à zéro. `undefined` tant qu'ils ne sont pas chargés.
 */
export function useItems() {
  const { household } = useHousehold()
  const items = useState<Item[] | undefined>('items', () => undefined)

  async function load() {
    if (!household.value) throw new Error('Aucun foyer chargé.')
    items.value = await $fetch<Item[]>(`/api/households/${household.value.id}/items`)
  }

  /** Change le stock d'un article. `id` identifie le mouvement si la demande est renvoyée. */
  async function move(itemId: string, type: NewMovement['type'], quantity: number, id = uuidv7()) {
    const body: NewMovement = { id, itemId, type, quantity, occurredAt: new Date().toISOString(), device: deviceId() }
    await $fetch('/api/movements', { method: 'POST', body })
  }

  /**
   * Crée l'article, puis son entrée en stock. Après un essai dont la réponse s'est perdue, l'article peut déjà
   * exister, avec ou sans son stock : seul ce qui manque ou a changé depuis est envoyé.
   */
  async function add(draft: Draft) {
    const item = toNewItem(draft)
    const saved = await $fetch<Item>('/api/items', { method: 'POST', body: item })
    const { id, ...fields } = item
    if (Object.entries(fields).some(([key, value]) => saved[key as keyof typeof fields] !== value)) {
      await $fetch(`/api/items/${id}`, { method: 'PATCH', body: fields })
    }

    const missing = draft.quantity - saved.balance
    if (saved.balance === 0) await move(id, 'entry', missing, draft.entryId)
    else if (missing) await move(id, 'correction', missing)
  }

  return { items, load, add, move }
}

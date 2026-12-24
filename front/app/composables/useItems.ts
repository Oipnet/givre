import type { Draft } from '~/lib/draft'
import { draftChanges, toNewItem } from '~/lib/draft'
import { applyMovement } from '~/lib/stock'
import { uuidv7 } from '~/lib/uuid'

/** Les mouvements dont la réponse n'est pas arrivée, et le nombre de mouvements faits depuis l'ouverture. */
const sending = new Set<Promise<void>>()
let started = 0

/**
 * Les articles du foyer courant, y compris ceux dont le stock est à zéro. `undefined` tant qu'ils ne sont pas chargés.
 */
export function useItems() {
  const { household } = useHousehold()
  const items = useState<Item[] | undefined>('items', () => undefined)

  /** Une liste lue pendant un mouvement peut l'ignorer : elle est relue, sinon le stock affiché reviendrait en arrière. */
  async function load() {
    let seen: number
    let loaded: Item[]
    do {
      while (sending.size) await Promise.allSettled(sending)
      if (!household.value) throw new Error('Aucun foyer chargé.')
      seen = started
      loaded = await $fetch<Item[]>(`/api/households/${household.value.id}/items`)
    } while (seen !== started)
    items.value = loaded
  }

  function apply(itemId: string, quantity: number) {
    if (items.value) items.value = applyMovement(items.value, itemId, quantity)
  }

  /**
   * Change le stock d'un article, à l'écran tout de suite, puis sur le serveur. En cas d'échec, l'écran revient en arrière.
   * `id` identifie le mouvement si la demande est renvoyée. `after` est un mouvement sans lequel celui-ci n'a pas lieu.
   */
  function move(itemId: string, type: NewMovement['type'], quantity: number, id = uuidv7(), after?: Promise<void>) {
    const body: NewMovement = { id, itemId, type, quantity, occurredAt: new Date().toISOString(), device: deviceId() }

    async function send() {
      try {
        await after
        // Sans risque de compter deux fois : le serveur reconnaît l'identifiant.
        await $fetch('/api/movements', { method: 'POST', body, retry: 2, retryDelay: 500 })
      }
      catch (error) {
        apply(itemId, -quantity)
        throw error
      }
    }

    started++
    apply(itemId, quantity)
    const sent = send().finally(() => sending.delete(sent))
    sending.add(sent)
    return sent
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

  /**
   * Enregistre ce qui a changé depuis `item`. Une nouvelle quantité devient une correction : la quantité comptée
   * moins le stock du serveur, qu'un autre membre a pu changer entre-temps.
   */
  async function update(draft: Draft, item: Item) {
    while (sending.size) await Promise.allSettled(sending)
    const saved = await $fetch<Item>(`/api/items/${item.id}`, { method: 'PATCH', body: draftChanges(draft, item) })
    const missing = draft.quantity - saved.balance
    if (draft.quantity !== item.quantity && missing) await move(item.id, 'correction', missing, draft.entryId)
  }

  return { items, load, add, move, update }
}

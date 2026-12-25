import type { Draft } from '~/lib/draft'
import { draftChanges, draftOf, toNewItem } from '~/lib/draft'
import { sameProduct } from '~/lib/scan'
import type { StockLine } from '~/lib/stock'
import { uuidv7 } from '~/lib/uuid'

/**
 * Les articles du foyer courant, y compris ceux dont le stock est à zéro. `undefined` tant qu'ils ne sont pas chargés.
 *
 * Chaque changement entre dans la file de l'appareil : il se voit tout de suite, puis part au serveur dès que le réseau
 * le permet. Il n'échoue que si l'appareil ne peut pas l'écrire.
 */
export function useItems() {
  const { data, store } = useLocal()
  const { load, syncSoon } = useSync()
  const items = computed(() => data.value.items)

  const now = () => ({ id: uuidv7(), at: new Date().toISOString() })

  function movement(itemId: string, type: NewMovement['type'], quantity: number, id = uuidv7()): Change {
    const stamp = now()
    return { ...stamp, kind: 'movement', movement: { id, itemId, type, quantity, occurredAt: stamp.at, device: deviceId() } }
  }

  async function save(...changes: Change[]) {
    if (!changes.length) return
    await store.enqueue(...changes)
    syncSoon()
  }

  /** Change le stock d'un article. */
  const move = (itemId: string, type: NewMovement['type'], quantity: number) => save(movement(itemId, type, quantity))

  /** Change le stock de plusieurs articles, tous ou aucun. */
  const moveAll = (type: NewMovement['type'], moves: { itemId: string, quantity: number }[]) =>
    save(...moves.map(({ itemId, quantity }) => movement(itemId, type, quantity)))

  const creation = (draft: Draft): Change[] =>
    [{ ...now(), kind: 'item.create', item: toNewItem(draft) }, movement(draft.itemId, 'entry', draft.quantity, draft.entryId)]

  /** Crée l'article et son entrée en stock. */
  const add = (draft: Draft) => save(...creation(draft))

  /** Range et sort plusieurs produits d'un coup, tous ou aucun. Les quantités à sortir sont positives. */
  const settle = (drafts: Draft[], exits: { itemId: string, quantity: number }[]) =>
    save(...drafts.flatMap(creation), ...exits.map(({ itemId, quantity }) => movement(itemId, 'exit', -quantity)))

  /**
   * Enregistre ce qui a changé depuis `item`. Une nouvelle quantité devient une correction : la quantité comptée
   * moins le stock connu, qui a pu changer entre-temps.
   * Un nouveau nom ou une nouvelle catégorie vaut pour les autres lots du même code-barres.
   */
  function update(draft: Draft, item: Item) {
    const edit = (itemId: string, fields: ReturnType<typeof draftChanges>): Change[] =>
      Object.keys(fields).length ? [{ ...now(), kind: 'item.update', itemId, fields }] : []
    const fields = draftChanges(draft, item)
    const { name = item.name, category = item.category } = fields
    const others = name !== item.name || category !== item.category ? sameProduct(items.value ?? [], item) : []
    const missing = draft.quantity - (items.value?.find(({ id }) => id === item.id) ?? item).balance
    return save(
      ...edit(item.id, fields),
      ...others.flatMap(other => edit(other.id, draftChanges({ ...draftOf(other), name, category }, other))),
      ...(draft.quantity !== item.quantity && missing ? [movement(item.id, 'correction', missing, draft.entryId)] : []),
    )
  }

  /**
   * Note que les lots d'une ligne viennent d'être vérifiés, avec les corrections à y apporter, tout ou rien.
   * `undo` défait les deux.
   */
  function check({ lots }: StockLine, corrections: { itemId: string, quantity: number }[]) {
    const at = new Date().toISOString()
    const record = (sign: 1 | -1, checkedAt: (lot: Item) => string | null) => save(
      ...corrections.map(({ itemId, quantity }) => movement(itemId, 'correction', sign * quantity)),
      ...lots.map((lot): Change => ({ ...now(), kind: 'item.update', itemId: lot.id, fields: { checkedAt: checkedAt(lot) } })),
    )
    const saved = record(1, () => at)
    const undo = async () => {
      await saved
      await record(-1, lot => lot.checkedAt ?? null)
    }
    return { saved, undo }
  }

  return { items, load, add, move, moveAll, settle, update, check }
}

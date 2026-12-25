import type { Draft } from '~/lib/draft'
import type { ShoppingRow } from '~/lib/shopping'
import { basketFields, fieldsOf, findLine, quantityFields, removedFields, shoppingKey, shoppingRows, soldOut, wantedLine } from '~/lib/shopping'
import { readQuantity } from '~/lib/suggestions'

/** La liste de courses du foyer : partagée, et utilisable sans réseau comme le stock. */
export function useShopping() {
  const { items, shopping, note, settle, moveAll } = useItems()
  const { offer, warn } = useUndo()

  const rows = computed(() => shoppingRows(items.value ?? [], shopping.value))
  const buy = computed(() => rows.value.filter(({ inBasket }) => !inBasket))
  const basket = computed(() => rows.value.filter(({ inBasket }) => inBasket))
  const gone = computed(() => soldOut(items.value ?? [], shopping.value))

  /** Une case ou un nombre se corrige en y touchant de nouveau : seul un échec se dit. */
  const write = (...lines: Parameters<typeof note>) => note(...lines).catch(() => warn('La liste n’a pas été enregistrée. Réessayez.'))

  /** Ajoute « lait » ou « 6 œufs ». Faux s'il n'y a pas de nom. */
  function add(text: string): boolean {
    const wanted = wantedLine(text, rows.value)
    if (wanted) void write(wanted)
    return wanted !== undefined
  }

  /** « 2 oignons » est sur la liste si les oignons y sont. */
  const isListed = (text: string) => rows.value.some(({ key }) => key === shoppingKey(readQuantity(text).name))

  /** Ajoute ce qui manque pour une recette. Ce qui est déjà sur la liste ne change pas. */
  function addAll(names: readonly string[], reason: string) {
    void write(...names.filter(name => !isListed(name)).flatMap((name) => {
      const wanted = wantedLine(name, rows.value)
      return wanted ? [{ ...wanted, fields: { ...wanted.fields, note: reason.slice(0, 160) } }] : []
    }))
  }

  const toggle = (row: ShoppingRow) => void write({ name: row.line.name, fields: basketFields(row, !row.inBasket) })

  /** Zéro retire le produit de la liste. */
  function setQuantity(row: ShoppingRow, quantity: number) {
    const { line, name } = row
    if (quantity > 0) return void write({ name: line.name, fields: quantityFields(row, quantity) })
    const saved = note({ name: line.name, fields: removedFields(line, new Date().toISOString()) })
    offer(`${name} : retiré de la liste`, async () => {
      await saved
      await note({ name: line.name, fields: fieldsOf(line) })
    })
    saved.catch(() => warn('La liste n’a pas été enregistrée. Réessayez.'))
  }

  const minimumOf = (name: string) => findLine(shopping.value, name).minimum
  const setMinimum = (name: string, minimum: number) => void write({ name, fields: { minimum, dismissedAt: null } })

  /** Range les courses et vide le panier, tout ou rien. « Annuler » défait l'ensemble. */
  async function putAway(drafts: Draft[]) {
    const lines = await settle(drafts, [], basket.value.map(({ line }) => line))
    const total = drafts.reduce((sum, { quantity }) => sum + quantity, 0)
    offer(total ? `Courses rangées : ${total} de plus au congélateur` : 'Courses terminées', () =>
      moveAll('correction', drafts.map(({ itemId, quantity }) => ({ itemId, quantity: -quantity })), lines))
  }

  return { rows, buy, basket, gone, add, addAll, isListed, toggle, setQuantity, minimumOf, setMinimum, putAway }
}

/**
 * Les articles du foyer courant, y compris ceux dont le stock est à zéro.
 * `undefined` tant qu'ils ne sont pas chargés.
 */
export function useItems() {
  const { household } = useHousehold()
  const items = useState<Item[] | undefined>('items', () => undefined)

  async function load() {
    if (!household.value) throw new Error('Aucun foyer chargé.')
    items.value = await $fetch<Item[]>(`/api/households/${household.value.id}/items`)
  }

  return { items, load }
}

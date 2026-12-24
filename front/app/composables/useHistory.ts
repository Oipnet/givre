import { lineItems } from '~/lib/stock'

const PAGE = 50
/** Le serveur n'en rend pas plus. */
const MAX = 500
/** Au-delà, l'adresse de la demande serait trop longue. */
const MAX_ITEMS = 100

/** Les mouvements d'un produit, donc de tous ses lots, même épuisés. Sans `itemId`, ceux de tout le foyer. */
export function useHistory(itemId: () => string | undefined) {
  const { household } = useHousehold()
  const { items } = useItems()
  const { store } = useLocal()
  const { sync } = useSync()
  const movements = ref<Movement[]>()
  const limit = ref(PAGE)
  const hasMore = computed(() => limit.value < MAX && movements.value?.length === limit.value)

  /** Sans réseau, ce que l'appareil connaît : ses derniers mouvements, et ceux qui attendent d'être envoyés. */
  async function read(limit: number, lots?: string[]) {
    try {
      await sync()
      return await $fetch<Movement[]>(`/api/households/${household.value!.id}/movements`, { query: { limit, item: lots?.slice(0, MAX_ITEMS) } })
    }
    catch {
      return store.movements(limit, lots)
    }
  }

  /** À appeler une fois les articles chargés. */
  async function load(wanted = PAGE) {
    if (!household.value) throw new Error('Aucun foyer chargé.')
    let id: string | undefined
    let loaded: Movement[]
    do {
      id = itemId()
      // Un UUID v7 commence par son heure de création : les lots les plus récents passent d'abord.
      const lots = id ? lineItems(items.value ?? [], id).map(({ id }) => id).sort().reverse() : undefined
      loaded = await read(wanted, lots?.length ? lots : undefined)
      // La personne a pu changer d'historique pendant l'attente : il faut alors lire l'autre.
    } while (id !== itemId())
    movements.value = loaded
    limit.value = wanted
  }

  const loadMore = () => load(Math.min(MAX, limit.value + PAGE))

  return { movements, hasMore, load, loadMore }
}

import { FetchError } from 'ofetch'
import type { KeptIdea, KeptMeals, MealExit, MealProduct } from '~/lib/meals'
import { areFresh, mealProducts, mealRequest, possibleIdeas } from '~/lib/meals'
import { uuidv7 } from '~/lib/uuid'

/** Pourquoi il n'y a pas de nouvelles idées. */
export type MealFailure = 'offline' | 'limited' | 'unavailable'

/** Un peu plus que le serveur, qui attend lui-même Claude. */
const TIMEOUT = 45_000

/** Des repas avec ce qui reste : les demander au serveur, garder les derniers, et sortir leurs produits du stock. */
export function useMeals() {
  const { data, store } = useLocal()
  const { items, moveAll } = useItems()
  const { connection, sync } = useSync()
  const { offer, warn } = useUndo()

  const products = computed<MealProduct[]>(() => mealProducts(items.value ?? []))
  const kept = computed(() => data.value.meals)
  /** Un repas dont un produit n'est plus en stock ne se propose plus. */
  const ideas = computed(() => possibleIdeas(kept.value?.ideas ?? [], products.value))

  const chosenPeople = useState<number | null>('meal-people', () => null)
  const people = computed({
    get: () => chosenPeople.value ?? kept.value?.people ?? 2,
    set: (count) => {
      chosenPeople.value = count
    },
  })

  /** Demande d'autres repas que ceux du jour. Rien n'est gardé tant que `keep` n'est pas appelé. */
  async function find(wish: Wish): Promise<KeptMeals | MealFailure> {
    const seen = kept.value && areFresh(kept.value) ? kept.value.seen : []
    try {
      const { ideas } = await $fetch<MealIdeas>(`/api/households/${data.value.household?.id}/meal-ideas`, {
        method: 'POST',
        body: mealRequest(products.value, people.value, wish, seen),
        retry: 0,
        timeout: TIMEOUT,
      })
      return {
        key: 'last',
        at: new Date().toISOString(),
        people: people.value,
        wish,
        ideas: ideas.map(idea => ({ ...idea, id: uuidv7() })),
        seen: [...seen, ...ideas.map(({ name }) => name)],
      }
    }
    catch (error) {
      const status = error instanceof FetchError ? error.statusCode : undefined
      if (status === 429) return 'limited'
      if (status !== undefined) return 'unavailable'
      // C'est la synchronisation qui dira le retour du réseau. Si elle passe, seule cette demande a échoué.
      await sync().catch(() => {})
      return connection.value === 'offline' ? 'offline' : 'unavailable'
    }
  }

  /** Sort les produits d'un repas, tous ou aucun, et retire son idée. « Annuler » remet tout. */
  async function cook(idea: KeptIdea, exits: readonly MealExit[]) {
    const plan = exits.flatMap(({ plan }) => plan)
    if (!plan.length) return
    const before = kept.value
    const saved = moveAll('exit', plan.map(({ itemId, quantity }) => ({ itemId, quantity: -quantity })))

    const total = plan.reduce((sum, { quantity }) => sum + quantity, 0)
    offer(`${total} sorti${total > 1 ? 's' : ''} pour le repas`, async () => {
      await saved
      await moveAll('correction', plan)
      if (before) await store.keepMeals(before)
    })
    try {
      await saved
      if (before) await store.keepMeals({ ...before, ideas: before.ideas.filter(({ id }) => id !== idea.id) })
    }
    catch {
      warn('La sortie n’a pas été enregistrée. Réessayez.')
    }
  }

  return { products, kept, ideas, people, find, keep: store.keepMeals.bind(store), cook }
}

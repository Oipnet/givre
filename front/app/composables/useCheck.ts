import { countChecked, linesToCheck, planCount, reasonToCheck, WEEKLY_CHECKS } from '~/lib/check'
import { lineOf } from '~/lib/stock'

interface Answer {
  /** Un des lots du produit. */
  itemId: string
  texte: string
  undo: () => Promise<void>
}

/**
 * La vérification de la semaine, un produit après l'autre. Chaque réponse est enregistrée tout de suite : on peut
 * s'arrêter en route, et ce qu'un autre membre vérifie au même moment n'est plus demandé ici.
 */
export function useCheck() {
  const { items, check } = useItems()
  const answers = ref<Answer[]>([])
  /** Produits à montrer d'abord : ceux auxquels on est revenu, et celui qu'on est en train de compter. */
  const pinned = ref<string[]>([])
  /** Après « En vérifier d’autres », le nombre de réponses à atteindre. Avant, ce sont les cinq de la semaine, pour tout le foyer. */
  const goal = ref<number>()

  const remaining = computed(() => {
    const stock = items.value ?? []
    const first = pinned.value.flatMap(id => lineOf(stock, id) ?? []).filter(({ quantity }) => quantity > 0)
    const others = linesToCheck(stock).filter(({ id }) => !first.some(line => line.id === id))
    const left = goal.value === undefined ? WEEKLY_CHECKS - countChecked(stock) : goal.value - answers.value.length
    return [...first, ...others].slice(0, Math.max(first.length, left))
  })
  const line = computed(() => remaining.value[0])
  const total = computed(() => answers.value.length + remaining.value.length)
  const reason = computed(() => line.value && reasonToCheck(line.value, items.value ?? []))
  /** Vrai si d'autres produits attendent, une fois ceux de la semaine vérifiés. */
  const hasMore = computed(() => !line.value && linesToCheck(items.value ?? []).length > 0)

  /** Garde ce produit à l'écran, même si un autre appareil change l'ordre. */
  function pin() {
    const lot = line.value?.lots[0]
    if (lot) pinned.value = [lot.id, ...pinned.value.filter(id => id !== lot.id)]
  }

  async function answer(counted: number) {
    if (!line.value) return
    const { name, quantity, lots } = line.value
    const itemId = lots[0]!.id
    const texte = counted === quantity ? 'toujours là' : counted ? `il en reste ${counted}` : 'sorti'
    const { saved, undo } = check(line.value, planCount(line.value, counted))
    answers.value.push({ itemId, texte: `${name} : ${texte}`, undo })
    pinned.value = pinned.value.filter(id => id !== itemId)
    try {
      await saved
    }
    catch (error) {
      // L'écran a déjà remis le produit comme avant.
      answers.value = answers.value.filter(other => other.undo !== undo)
      throw error
    }
  }

  /** Défait la dernière réponse et repose la question. */
  async function goBack() {
    const last = answers.value.pop()
    if (!last) return
    pinned.value = [last.itemId, ...pinned.value]
    await last.undo()
  }

  function askMore() {
    goal.value = answers.value.length + WEEKLY_CHECKS
  }

  return { line, reason, total, answers, hasMore, pin, answer, goBack, askMore }
}

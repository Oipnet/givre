import type { Category } from '../../shared/types/category'
import type { Item } from '../../shared/types/item'
import { categoryNames } from './categories'
import { byDeadline, deadline } from './stock'
import { matches, normalize, sameWords } from './text'

/** `all` : tout le stock ; `soon` : à finir, dépassé compris. */
export type Filter = 'all' | 'soon' | Category

export const filterNames: Record<Filter, string> = { all: 'Tout', soon: 'À finir', ...categoryNames }

export const isFilter = (value: unknown): value is Filter => typeof value === 'string' && Object.hasOwn(filterNames, value)

export interface Answer {
  titre: string
  sousTitre: string
}

const isSoon = ({ bestBefore }: Item, now?: string) => deadline(bestBefore, now).etat !== 'bon'
const passes = (item: Item, filter: Filter, now?: string) =>
  filter === 'all' || (filter === 'soon' ? isSoon(item, now) : item.category === filter)
const count = (items: readonly Item[]) => items.reduce((total, { quantity }) => total + quantity, 0)

/**
 * Un article en stock répond par son nom, ou par sa catégorie écrite en entier : « poisson » trouve le saumon,
 * mais « pain » ne trouve pas les croissants.
 */
function searchStock(items: readonly Item[], query: string, keptId?: string): Item[] {
  return items
    .filter(({ id, name, category, quantity }) =>
      (quantity > 0 || id === keptId) && (!normalize(query) || matches(name, query) || sameWords(categoryNames[category], query)))
    .sort(byDeadline)
}

/** Les filtres utiles : ceux qui montrent quelque chose, et celui qui est choisi. */
export function availableFilters(items: readonly Item[], chosen: Filter): Filter[] {
  const stock = searchStock(items, '')
  return (Object.keys(filterNames) as Filter[])
    .filter(filter => filter === 'all' || filter === 'soon' || filter === chosen || stock.some(item => passes(item, filter)))
}

/**
 * Ce qu'il reste, le plus urgent en premier, et la réponse à « est-ce qu'on en a ? ».
 * L'article `keptId` reste à sa place même à zéro, mais ne compte pas dans la réponse.
 */
export function askStock(items: readonly Item[], query: string, filter: Filter, keptId?: string, now?: string): { found: Item[], answer: Answer } {
  const matching = searchStock(items, query, keptId)
  const found = matching.filter(item => passes(item, filter, now))
  const left = count(found)
  const asked = normalize(query) !== ''
  return { found, answer: { titre: title(), sousTitre: subtitle() } }

  function title() {
    if (!asked) return filter === 'all' ? 'Tout le stock' : filterNames[filter]
    if (left) return `Oui, il en reste ${left}`
    // Le filtre cache peut-être ce qui est cherché : répondre « non » ferait racheter.
    return count(matching) ? `Rien dans « ${filterNames[filter]} »` : 'Non, il n’y en a plus'
  }

  function subtitle() {
    if (!left) {
      if (count(matching)) return asked ? `Il en reste ${count(matching)} hors de ce filtre.` : 'Rien pour le moment.'
      return 'Vous pouvez l’ajouter ici.'
    }
    if (asked || filter !== 'all') return 'Le plus urgent est en premier.'
    const soon = found.filter(item => item.quantity > 0 && isSoon(item, now)).length
    if (!soon) return 'Rien à finir en priorité.'
    return soon === 1 ? '1 article à finir en priorité.' : `${soon} articles à finir en priorité.`
  }
}

import type { Category } from '../../shared/types/category'
import type { Item } from '../../shared/types/item'
import { categoryNames } from './categories'
import type { StockLine } from './stock'
import { deadline, stockLines } from './stock'
import { matches, normalize, sameWords } from './text'

/** `all` : tout le stock ; `soon` : à finir, dépassé compris. */
export type Filter = 'all' | 'soon' | Category

export const filterNames: Record<Filter, string> = { all: 'Tout', soon: 'À finir', ...categoryNames }

export const isFilter = (value: unknown): value is Filter => typeof value === 'string' && Object.hasOwn(filterNames, value)

export interface Answer {
  titre: string
  sousTitre: string
}

const isSoon = ({ bestBefore }: StockLine, now?: string) => deadline(bestBefore, now).etat !== 'bon'
const passes = (item: StockLine, filter: Filter, now?: string) =>
  filter === 'all' || (filter === 'soon' ? isSoon(item, now) : item.category === filter)
const count = (items: readonly StockLine[]) => items.reduce((total, { quantity }) => total + quantity, 0)

/**
 * Un produit en stock répond par son nom, ou par sa catégorie écrite en entier : « poisson » trouve le saumon,
 * mais « pain » ne trouve pas les croissants.
 */
function searchStock(items: readonly Item[], query: string): StockLine[] {
  return stockLines(items).filter(({ name, category }) =>
    !normalize(query) || matches(name, query) || sameWords(categoryNames[category], query))
}

/** Les filtres utiles : ceux qui montrent quelque chose, et celui qui est choisi. */
export function availableFilters(items: readonly Item[], chosen: Filter): Filter[] {
  const stock = searchStock(items, '')
  return (Object.keys(filterNames) as Filter[])
    .filter(filter => filter === 'all' || filter === 'soon' || filter === chosen || stock.some(item => passes(item, filter)))
}

/** Ce qu'il reste, le plus urgent en premier, et la réponse à « est-ce qu'on en a ? ». */
export function askStock(items: readonly Item[], query: string, filter: Filter, now?: string): { found: StockLine[], answer: Answer } {
  const matching = searchStock(items, query)
  const found = matching.filter(item => passes(item, filter, now))
  const asked = normalize(query) !== ''
  return { found, answer: { titre: title(), sousTitre: subtitle() } }

  function title() {
    if (!asked) return filter === 'all' ? 'Tout le stock' : filterNames[filter]
    if (found.length) return `Oui, il en reste ${count(found)}`
    // Le filtre cache peut-être ce qui est cherché : répondre « non » ferait racheter.
    return matching.length ? `Rien dans « ${filterNames[filter]} »` : 'Non, il n’y en a plus'
  }

  function subtitle() {
    if (!found.length) {
      if (matching.length) return asked ? `Il en reste ${count(matching)} hors de ce filtre.` : 'Rien pour le moment.'
      return 'Vous pouvez l’ajouter ici.'
    }
    if (asked || filter !== 'all') return 'Le plus urgent est en premier.'
    const soon = found.filter(item => isSoon(item, now)).length
    if (!soon) return 'Rien à finir en priorité.'
    return soon === 1 ? '1 article à finir en priorité.' : `${soon} articles à finir en priorité.`
  }
}

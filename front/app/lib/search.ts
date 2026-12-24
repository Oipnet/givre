import type { Category } from '../../shared/types/category'
import type { Item } from '../../shared/types/item'
import { categoryNames } from './categories'
import type { KeptLine, StockLine } from './stock'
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
function searchStock(items: readonly Item[], query: string, kept?: KeptLine): StockLine[] {
  return stockLines(items, kept).filter(({ name, category }) =>
    !normalize(query) || matches(name, query) || sameWords(categoryNames[category], query))
}

/** Les filtres utiles : ceux qui montrent quelque chose, et celui qui est choisi. */
export function availableFilters(items: readonly Item[], chosen: Filter): Filter[] {
  const stock = searchStock(items, '')
  return (Object.keys(filterNames) as Filter[])
    .filter(filter => filter === 'all' || filter === 'soon' || filter === chosen || stock.some(item => passes(item, filter)))
}

/**
 * Ce qu'il reste, le plus urgent en premier, et la réponse à « est-ce qu'on en a ? ».
 * La ligne `kept` reste à sa place, même à zéro ou sortie du filtre, mais la réponse n'en compte alors plus rien.
 */
export function askStock(items: readonly Item[], query: string, filter: Filter, kept?: KeptLine, now?: string): { found: StockLine[], answer: Answer } {
  const matching = searchStock(items, query, kept)
  const passing = matching.filter(item => passes(item, filter, now))
  // Le lot suivant est parfois moins urgent : jugée sur sa nouvelle date, la ligne quitterait « À finir » sous le doigt.
  const found = matching.filter(item => passing.includes(item)
    || (item.id === kept?.id && passes({ ...item, bestBefore: kept.bestBefore }, filter, now)))
  const left = count(passing)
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
    const soon = passing.filter(item => item.quantity > 0 && isSoon(item, now)).length
    if (!soon) return 'Rien à finir en priorité.'
    return soon === 1 ? '1 article à finir en priorité.' : `${soon} articles à finir en priorité.`
  }
}

import type { Category } from '../../shared/types/category'
import type { Item } from '../../shared/types/item'
import { today } from './bestBefore'
import { singular } from './text'

/** À partir de ce nombre de jours avant la date limite, un article est à finir. */
export const SOON_DAYS = 14

/** Prêt pour UxEcheance. */
export interface Deadline {
  etat: 'bon' | 'bientot' | 'depasse'
  texte: string
}

const DAY = 86_400_000
const monthAndYear = new Intl.DateTimeFormat('fr-FR', { month: 'short', year: 'numeric', timeZone: 'UTC' })

/** Les deux dates sont au format AAAA-MM-JJ. Le jour de la date limite, l'article est encore bon. */
export function deadline(bestBefore: string, now = today()): Deadline {
  const days = Math.round((Date.parse(bestBefore) - Date.parse(now)) / DAY)

  if (days < 0) return { etat: 'depasse', texte: `Dépassé de ${-days} j` }
  if (days === 0) return { etat: 'bientot', texte: 'Dernier jour' }
  if (days <= SOON_DAYS) return { etat: 'bientot', texte: `Encore ${days} j` }
  return { etat: 'bon', texte: `Jusqu’à ${monthAndYear.format(Date.parse(bestBefore))}` }
}

/** Ajoute une quantité signée au stock d'un article, comme le fera le serveur en enregistrant le mouvement. */
export function applyMovement(items: readonly Item[], itemId: string, quantity: number): Item[] {
  return items.map((item) => {
    if (item.id !== itemId) return item
    const balance = item.balance + quantity
    return { ...item, balance, quantity: Math.max(0, balance) }
  })
}

/**
 * Un produit dans un tiroir : la ligne qu'on voit. Derrière elle, un lot (un article) par ajout, chacun avec ses dates.
 */
export interface StockLine {
  /** Le même tant que le produit reste dans ce tiroir, quels que soient ses lots. */
  id: string
  name: string
  category: Category
  compartmentId: string
  /** Total des lots. */
  quantity: number
  /** Date limite du lot le plus urgent. */
  bestBefore: string
  /** Les lots en stock, le plus urgent en premier : c'est lui qu'on sort. Vide à zéro. */
  lots: Item[]
}

/** Une ligne à garder à sa place, même à zéro : celle d'où l'on vient de sortir une unité. */
export type KeptLine = Pick<StockLine, 'id' | 'bestBefore'>

const lineId = ({ compartmentId, name }: Item) => `${compartmentId} ${singular(name)}`

const byUrgency = (a: Item, b: Item) =>
  a.bestBefore.localeCompare(b.bestBefore) || a.frozenOn.localeCompare(b.frozenOn) || a.id.localeCompare(b.id)

/** Cumule les articles du même nom et du même emplacement. La ligne la plus urgente est en premier. */
export function stockLines(items: readonly Item[], kept?: KeptLine): StockLine[] {
  const groups = new Map<string, Item[]>()
  for (const item of items) {
    const id = lineId(item)
    const group = groups.get(id)
    if (group) group.push(item)
    else groups.set(id, [item])
  }

  const lines: StockLine[] = []
  for (const [id, group] of groups) {
    const sorted = group.sort(byUrgency)
    const lots = sorted.filter(({ quantity }) => quantity > 0)
    if (!lots.length && id !== kept?.id) continue
    // À zéro, la ligne garde la date du dernier lot sorti.
    const { name, category, compartmentId, bestBefore } = lots[0] ?? sorted.at(-1)!
    lines.push({ id, name, category, compartmentId, bestBefore, quantity: lots.reduce((total, lot) => total + lot.quantity, 0), lots })
  }

  // Sortir le dernier d'un lot change la date de la ligne. Elle ne bouge pas tout de suite : un deuxième appui rapide
  // toucherait la ligne voisine.
  const urgency = ({ id, bestBefore }: StockLine) => id === kept?.id ? kept.bestBefore : bestBefore
  return lines.sort((a, b) => urgency(a).localeCompare(urgency(b)) || a.name.localeCompare(b.name, 'fr'))
}

/** Tous les articles de la même ligne qu'un article, lui compris, épuisés ou non. Vide s'il n'existe pas. */
export function lineItems(items: readonly Item[], itemId: string): Item[] {
  const item = items.find(({ id }) => id === itemId)
  return item ? items.filter(other => lineId(other) === lineId(item)) : []
}

/** La ligne où se trouve un article, même s'il n'en reste plus. */
export function lineOf(items: readonly Item[], itemId: string): StockLine | undefined {
  const group = lineItems(items, itemId)
  return group[0] && stockLines(group, { id: lineId(group[0]), bestBefore: group[0].bestBefore })[0]
}

/** Les lignes en stock, rangées par identifiant d'emplacement. */
export function stockByCompartment(items: readonly Item[], kept?: KeptLine): Map<string, StockLine[]> {
  // Map.groupBy ferait pareil, mais il manque avant iOS 17.4.
  const stock = new Map<string, StockLine[]>()
  for (const line of stockLines(items, kept)) {
    const content = stock.get(line.compartmentId)
    if (content) content.push(line)
    else stock.set(line.compartmentId, [line])
  }
  return stock
}

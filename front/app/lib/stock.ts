import type { Item } from '../../shared/types/item'
import { today } from './bestBefore'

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

/** Le plus urgent en premier. */
export const byDeadline = (a: Item, b: Item) =>
  a.bestBefore.localeCompare(b.bestBefore) || a.name.localeCompare(b.name, 'fr')

/** Ajoute une quantité signée au stock d'un article, comme le fera le serveur en enregistrant le mouvement. */
export function applyMovement(items: readonly Item[], itemId: string, quantity: number): Item[] {
  return items.map((item) => {
    if (item.id !== itemId) return item
    const balance = item.balance + quantity
    return { ...item, balance, quantity: Math.max(0, balance) }
  })
}

/**
 * Les articles en stock, rangés par identifiant d'emplacement. Dans chacun, le plus urgent est en premier.
 * L'article `keptId` reste à sa place même à zéro.
 */
export function stockByCompartment(items: readonly Item[], keptId?: string): Map<string, Item[]> {
  const inStock = items
    .filter(({ id, quantity }) => quantity > 0 || id === keptId)
    .sort(byDeadline)

  // Map.groupBy ferait pareil, mais il manque avant iOS 17.4.
  const stock = new Map<string, Item[]>()
  for (const item of inStock) {
    const content = stock.get(item.compartmentId)
    if (content) content.push(item)
    else stock.set(item.compartmentId, [item])
  }
  return stock
}

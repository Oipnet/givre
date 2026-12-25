import type { Item } from '../../shared/types/item'
import { planExit } from './scan'
import type { StockLine } from './stock'
import { deadline, lineItems, stockLines } from './stock'

/** Nombre de produits à vérifier par semaine, pour tout le foyer. */
export const WEEKLY_CHECKS = 5

const DAY = 86_400_000
/** Une vérification vaut pour la semaine. Un jour de moins que sept : on peut s'y prendre plus tôt la fois d'après. */
const WEEK = 6 * DAY
/** Vérifié depuis moins longtemps, un produit passe après tous les autres. */
const TWO_WEEKS = 14 * DAY

const time = (date: string | null | undefined) => date ? Date.parse(date) : 0

/**
 * Quand quelqu'un a eu ce produit sous les yeux pour la dernière fois. Un lot épuisé compte aussi.
 * L'heure du dernier mouvement manque aux articles gardés par une ancienne version de l'appli.
 */
function lastSeen(items: readonly Item[]) {
  const checked = Math.max(...items.map(({ checkedAt }) => time(checkedAt)))
  const moved = Math.max(...items.map(({ movedAt, frozenOn }) => time(movedAt ?? frozenOn)))
  return { checked, seen: Math.max(checked, moved) }
}

/** Nombre de produits déjà vérifiés cette semaine, par n'importe quel membre. Un produit épuisé compte aussi. */
export function countChecked(items: readonly Item[], now = new Date()): number {
  const recent = items.filter(({ checkedAt }) => now.getTime() - time(checkedAt) < WEEK)
  return new Set(recent.map(({ id }) => lineItems(items, id)[0]!.id)).size
}

/**
 * Les produits en stock à vérifier, dans l'ordre : ceux que personne n'a touchés depuis le plus longtemps, et le même
 * jour, le plus urgent. Un produit vérifié cette semaine n'y est pas ; la semaine suivante, il vient en dernier.
 */
export function linesToCheck(items: readonly Item[], now = new Date()): StockLine[] {
  return stockLines(items)
    .map((line) => {
      const { checked, seen } = lastSeen(lineItems(items, line.lots[0]!.id))
      return { line, sinceCheck: now.getTime() - checked, day: Math.floor((now.getTime() - seen) / DAY) }
    })
    .filter(({ sinceCheck }) => sinceCheck >= WEEK)
    // Le tri garde l'ordre de stockLines(), par urgence, entre deux produits à égalité.
    .sort((a, b) => Number(a.sinceCheck < TWO_WEEKS) - Number(b.sinceCheck < TWO_WEEKS) || b.day - a.day)
    .map(({ line }) => line)
}

/** Ceux de la semaine, une fois retirés ceux que le foyer a déjà vérifiés. */
export function weeklyChecks(items: readonly Item[], now = new Date()): StockLine[] {
  return linesToCheck(items, now).slice(0, Math.max(0, WEEKLY_CHECKS - countChecked(items, now)))
}

/** Pourquoi vérifier ce produit : « Dépassé de 4 j », « Pas touché depuis 5 mois ». */
export function reasonToCheck(line: StockLine, items: readonly Item[], now = new Date()): string {
  const limit = deadline(line.bestBefore)
  if (limit.etat !== 'bon') return limit.texte
  const { checked, seen } = lastSeen(lineItems(items, line.lots[0]!.id))
  const days = Math.floor((now.getTime() - seen) / DAY)
  if (days < 1) return limit.texte
  return `${checked === seen ? 'Vérifié il y a' : 'Pas touché depuis'} ${duration(days)}`
}

function duration(days: number): string {
  if (days < 14) return `${days} jour${days > 1 ? 's' : ''}`
  if (days < 61) return `${Math.floor(days / 7)} semaines`
  return days < 730 ? `${Math.floor(days / 30.5)} mois` : `${Math.floor(days / 365)} ans`
}

/**
 * Ce qu'il faut ajouter à chaque lot pour arriver à la quantité comptée. Ce qui manque est pris au plus urgent d'abord,
 * comme « −1 ». Ce qu'il y a en plus va aussi au plus urgent : mieux vaut le finir trop tôt.
 */
export function planCount({ lots, quantity }: StockLine, counted: number): { itemId: string, quantity: number }[] {
  if (counted < quantity) return planExit(lots, quantity - counted).map(({ itemId, quantity }) => ({ itemId, quantity: -quantity }))
  return counted > quantity && lots[0] ? [{ itemId: lots[0].id, quantity: counted - quantity }] : []
}

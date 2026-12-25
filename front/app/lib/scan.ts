import type { Item } from '../../shared/types/item'
import type { Product } from '../../shared/types/product'
import type { Stock, Suggestion } from './suggestions'
import { describeProduct } from './suggestions'
import { sameWords } from './text'

/**
 * Le code EAN lu sur un emballage, ou rien si sa clé de contrôle est fausse.
 * Un code américain à 12 chiffres est complété à 13, comme dans Open Food Facts : selon le téléphone, le même
 * emballage donne l'un ou l'autre.
 */
export function readBarcode(text: string): string | undefined {
  if (!/^(?:\d{8}|\d{12,13})$/.test(text)) return undefined
  const code = text.length === 12 ? `0${text}` : text
  const sum = [...code].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1), 0)
  return sum % 10 === 0 ? code : undefined
}

/** Un produit scanné, prêt à être rangé ou sorti. */
export interface ScannedProduct extends Suggestion {
  barcode: string
  /** Le foyer l'a déjà rangé en le scannant : il n'y a rien à vérifier avant de le ranger de nouveau. */
  known: boolean
  /** Ce qu'il en reste, dans tous les tiroirs, le plus ancien en premier. */
  lots: Item[]
}

/** Le plus ancien d’abord. */
export const byAge = (a: Item, b: Item) =>
  a.frozenOn.localeCompare(b.frozenOn) || a.bestBefore.localeCompare(b.bestBefore) || a.id.localeCompare(b.id)

/**
 * Décrit un produit scanné. Les articles du foyer servent de mémoire : le dernier qui porte ce code donne tout,
 * corrections comprises, même sans réseau. Sinon, `found` vient d'Open Food Facts. Sans l'un ni l'autre, rien.
 *
 * Un lot du même nom compte aussi, même ajouté à la main : à l'écran, c'est la même ligne.
 */
export function describeScan(barcode: string, stock: Stock, found?: Product): ScannedProduct | undefined {
  const last = stock.items.filter(item => item.barcode === barcode).reduce<Item | undefined>(newest, undefined)
  const name = last?.name ?? found?.name
  if (!name) return undefined

  const guess = describeProduct(name, stock, found?.category ?? undefined)
  const inPlace = stock.freezers.some(({ compartments }) => compartments.some(({ id }) => id === last?.compartmentId))
  const lots = stock.items
    .filter(item => item.quantity > 0 && (item.barcode === barcode || sameWords(item.name, name)))
    .sort(byAge)

  return {
    ...guess,
    ...(last && { name, category: last.category }),
    ...(last && inPlace && { compartmentId: last.compartmentId }),
    weight: last ? last.weight : found?.weight,
    quantity: lots.reduce((total, lot) => total + lot.quantity, 0),
    barcode,
    known: last !== undefined,
    lots,
  }
}

/** Un UUID v7 commence par son heure de création. */
const newest = (a: Item | undefined, b: Item) => a && a.id > b.id ? a : b

/** Ce qu'il faut prendre dans chaque lot pour sortir `quantity` unités : un lot vidé, la suite vient du suivant. */
export function planExit(lots: readonly Item[], quantity: number): { itemId: string, quantity: number }[] {
  const plan: { itemId: string, quantity: number }[] = []
  let left = quantity
  for (const lot of lots) {
    const taken = Math.min(left, lot.quantity)
    if (taken > 0) plan.push({ itemId: lot.id, quantity: taken })
    left -= taken
  }
  return plan
}

/**
 * Les autres articles à corriger avec celui-ci : un même code est un même produit, et le prochain scan reprend le nom
 * et la catégorie du dernier ajouté. Les articles épuisés gardent leur ancien nom, sauf ce dernier.
 */
export function sameProduct(items: readonly Item[], item: Item): Item[] {
  if (!item.barcode) return []
  const others = items.filter(({ barcode }) => barcode === item.barcode)
  const last = others.reduce<Item | undefined>(newest, undefined)
  return others.filter(other => other.id !== item.id && (other.quantity > 0 || other === last))
}

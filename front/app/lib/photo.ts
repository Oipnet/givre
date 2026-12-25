import type { Item } from '../../shared/types/item'
import type { SeenProduct } from '../../shared/types/photo'
import type { Draft } from './draft'
import { newDraft } from './draft'
import { isFrozenProduct } from './shopping'
import type { Stock } from './suggestions'
import { describeProduct } from './suggestions'

/** Une photo gardée par l'appareil : sans réseau, elle attend d'être lue, puis vérifiée. */
export interface SavedPhoto {
  id: string
  /** Image JPEG, sans métadonnées. */
  image: ArrayBuffer
  /** Présents une fois la photo lue, vides si rien ne s'y reconnaît. */
  products?: SeenProduct[]
}

/** Un produit de la photo, à vérifier avant de le ranger. À zéro, ou sans nom, il ne le sera pas. */
export interface SeenEntry {
  draft: Draft
  seen: SeenProduct
  /** Sa place habituelle, où il retourne si la personne ne choisit plus de tiroir pour tout. */
  usualPlace: string
  open: boolean
}

/**
 * `place` est le tiroir choisi pour tout, vide si chaque produit va à sa place habituelle.
 * Le nom et la catégorie que le foyer utilise déjà passent avant ceux de Claude.
 */
export function toSeenEntry(seen: SeenProduct, stock: Stock, place = ''): SeenEntry {
  const guess = describe(seen.name ?? '', seen, stock)
  const draft = newDraft({ ...guess, name: seen.name === null ? '' : guess.name, weight: seen.weight }, seen.quantity)
  return placeEntry({ draft, seen, usualPlace: draft.compartmentId, open: false }, place)
}

/** « Autres » ne dit rien : les mots du nom peuvent faire mieux. */
const describe = (name: string, { category }: SeenProduct, stock: Stock) => describeProduct(name, stock, category === 'other' ? undefined : category)

/** Nomme un produit que Claude n'a pas reconnu. Sa catégorie et sa place suivent le nom, qui reste tel qu'il est écrit. */
export function nameEntry(entry: SeenEntry, name: string, stock: Stock, place = ''): SeenEntry {
  const { category, compartmentId = '' } = describe(name, entry.seen, stock)
  return placeEntry({ ...entry, draft: { ...entry.draft, name, category }, usualPlace: compartmentId }, place)
}

export function placeEntry(entry: SeenEntry, place: string): SeenEntry {
  return { ...entry, draft: { ...entry.draft, compartmentId: place || entry.usualPlace } }
}

/** Ce qui se garde au frigo ou au placard reste à côté, sauf si le foyer en a déjà congelé. */
export const goesToFreezer = ({ name, freezable }: SeenProduct, items: readonly Item[]) => name === null || freezable || isFrozenProduct(items, name)

/** Ce qu'il reste de ce produit, tous tiroirs confondus : une photo d'un tiroir montre aussi ce qui y est déjà rangé. */
export const inStock = (name: string, stock: Stock) => describeProduct(name, stock).quantity

/** Les produits à ranger. Un nom écrit à la main prend la forme que le foyer utilise déjà. */
export function draftsToStore(entries: readonly SeenEntry[], stock: Stock): Draft[] {
  return entries
    .filter(({ draft }) => draft.quantity > 0 && draft.name.trim())
    .map(({ draft, seen }) => seen.name === null ? { ...draft, name: describeProduct(draft.name, stock).name } : draft)
}

export const countUnits = (drafts: readonly { quantity: number }[]) => drafts.reduce((total, { quantity }) => total + quantity, 0)

/** « 6 produits » */
export const products = (count: number) => `${count} produit${count > 1 ? 's' : ''}`

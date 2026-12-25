import type { Freezer } from '../../shared/types/household'
import type { Item } from '../../shared/types/item'
import type { MealIdea, MealRequest, Wish } from '../../shared/types/meal'
import { today } from './bestBefore'
import { longDate } from './dates'
import { planExit } from './scan'
import type { Deadline } from './stock'
import { daysLeft, deadline, stockLines } from './stock'
import { placeName } from './suggestions'
import { singular } from './text'

/** La même limite que le serveur. */
export const MAX_PEOPLE = 12
const MAX_PRODUCTS = 200
const MAX_AVOIDED = 30

export const wishNames: Record<Wish, string> = { any: 'Peu importe', quick: 'Rapide', meatless: 'Sans viande' }

/** Une idée gardée par l'appareil. */
export interface KeptIdea extends MealIdea {
  id: string
}

/** Les dernières idées reçues : elles se relisent sans réseau. */
export interface KeptMeals {
  key: 'last'
  /** Date ISO 8601. */
  at: string
  people: number
  wish: Wish
  ideas: KeptIdea[]
  /** Tous les repas proposés ce jour-là, pour ne pas les redonner. */
  seen: string[]
}

/** Un produit en stock, tous tiroirs confondus : on cuisine des steaks, pas ceux d'un tiroir. */
export interface MealProduct {
  name: string
  quantity: number
  /** Date limite du lot le plus urgent. */
  bestBefore: string
  /** Le plus urgent en premier. */
  lots: Item[]
}

/** Le stock par produit, le plus urgent en premier. */
export function mealProducts(items: readonly Item[]): MealProduct[] {
  const products = new Map<string, MealProduct>()
  // Les lignes viennent de la plus urgente à la moins urgente : la première donne le nom et la date.
  for (const { name, quantity, bestBefore, lots } of stockLines(items)) {
    const known = products.get(singular(name))
    if (known) {
      known.quantity += quantity
      known.lots.push(...lots)
    }
    else {
      products.set(singular(name), { name, quantity, bestBefore, lots: [...lots] })
    }
  }
  for (const { lots } of products.values()) lots.sort((a, b) => a.bestBefore.localeCompare(b.bestBefore) || a.frozenOn.localeCompare(b.frozenOn))
  return [...products.values()]
}

/** Ce que Claude doit savoir. Ni les emplacements, ni les prénoms n'en font partie. */
export function mealRequest(products: readonly MealProduct[], people: number, wish: Wish, seen: readonly string[], now = today()): MealRequest {
  return {
    products: products.slice(0, MAX_PRODUCTS).map(({ name, quantity, bestBefore, lots }) => ({
      name,
      category: lots[0]?.category ?? 'other',
      quantity,
      weight: lots[0]?.weight ?? null,
      days: daysLeft(bestBefore, now),
    })),
    people,
    wish,
    avoid: seen.slice(-MAX_AVOIDED),
  }
}

const find = (products: readonly MealProduct[], name: string) => products.find(product => singular(product.name) === singular(name))

/** Les idées encore possibles avec le stock, celle qui utilise le produit le plus urgent en premier. */
export function possibleIdeas<T extends MealIdea>(ideas: readonly T[], products: readonly MealProduct[]): T[] {
  const urgency = (idea: T) => idea.products.map(({ name }) => find(products, name)?.bestBefore ?? '').sort()[0] ?? ''
  return ideas
    .filter(idea => idea.products.every(({ name }) => find(products, name)))
    .sort((a, b) => urgency(a).localeCompare(urgency(b)))
}

/** Les produits d'une idée qui sont à finir : « Steaks hachés, 9 j », « Soupe, dépassé de 4 j ». */
export function urgentUses(idea: MealIdea, products: readonly MealProduct[], now = today()): Deadline[] {
  return idea.products.flatMap(({ name }) => {
    const product = find(products, name)
    const limit = product && deadline(product.bestBefore, now)
    if (!limit || limit.etat === 'bon') return []
    const texte = limit.texte.replace('Encore ', '')
    return [{ etat: limit.etat, texte: `${product.name}, ${texte.charAt(0).toLowerCase()}${texte.slice(1)}` }]
  })
}

/** Un produit à sortir pour un repas. */
export interface MealExit {
  name: string
  quantity: number
  /** Tout ce qu'il en reste. */
  stock: number
  /** Où le prendre, et ce qu'il faut savoir avant de toucher « Sortir ». */
  detail: string
  /** Absente s'il n'est pas à finir. */
  deadline?: Deadline
  /** Ce qui sera pris dans chaque lot. */
  plan: { itemId: string, quantity: number }[]
}

/** Ce qui sortira du stock pour un repas. `chosen` garde les quantités changées par la personne, par nom. */
export function mealExits(
  idea: MealIdea,
  products: readonly MealProduct[],
  freezers: readonly Freezer[],
  people: number,
  chosen: Readonly<Record<string, number>> = {},
  now = today(),
): MealExit[] {
  return idea.products.map(({ name, quantity: units, perPerson }) => {
    const { quantity: stock, lots, bestBefore } = find(products, name) ?? { quantity: 0, lots: [], bestBefore: now }
    const wanted = units * (perPerson ? people : 1)
    const quantity = Math.min(stock, chosen[name] ?? wanted)
    const limit = deadline(bestBefore, now)
    const plan = planExit(lots, quantity)
    const notes = [
      placesOf(plan.length ? plan.map(({ itemId }) => lots.find(({ id }) => id === itemId)) : lots.slice(0, 1), freezers),
      !units && !quantity && stock ? 'Entamé, il reste au congélateur' : '',
      wanted > stock ? stock ? `Il n’en reste que ${stock}` : 'Il n’en reste plus' : '',
    ].filter(Boolean)
    return {
      name,
      quantity,
      stock,
      detail: notes.length > 1 || wanted > stock ? `${notes.join('. ')}.` : notes.join(''),
      ...(stock && limit.etat !== 'bon' && { deadline: limit }),
      plan,
    }
  })
}

function placesOf(lots: readonly (Item | undefined)[], freezers: readonly Freezer[]): string {
  const places = [...new Set(lots.map(lot => placeName(freezers, lot?.compartmentId)).filter(place => place !== undefined))]
  return places.length > 2 ? `${places.length} tiroirs` : places.join(' et ')
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString()

/** Les idées du jour se remontrent telles quelles. Le lendemain, le stock et l'envie ont changé. */
export const areFresh = ({ at }: KeptMeals, now = new Date()) => sameDay(new Date(at), now)

/** « idées d’hier soir » */
export function describeAge(at: string, now = new Date()): string {
  const date = new Date(at)
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
  if (sameDay(date, now)) return 'idées d’aujourd’hui'
  if (sameDay(date, yesterday)) return date.getHours() >= 18 ? 'idées d’hier soir' : 'idées d’hier'
  return `idées du ${longDate(today(date)).replace(/ \d+$/, '')}`
}

export const describePeople = (count: number) => `${count} personne${count > 1 ? 's' : ''}`

/** Les lignes du stock dont une idée se sert, à montrer dans les tiroirs. */
export function usedLines(idea: MealIdea, items: readonly Item[]): string[] {
  const names = new Set(idea.products.map(({ name }) => singular(name)))
  return stockLines(items).filter(({ name }) => names.has(singular(name))).map(({ id }) => id)
}

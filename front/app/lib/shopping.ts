import type { Item } from '../../shared/types/item'
import type { ShoppingFields, ShoppingLine } from '../../shared/types/shopping'
import type { Draft } from './draft'
import { ITEM_NAME_MAX_LENGTH, MAX_QUANTITY, newDraft } from './draft'
import type { Stock } from './suggestions'
import { describeProduct, readQuantity } from './suggestions'
import { capitalize, singular } from './text'

/** Au-delà, un produit épuisé n'est plus proposé. */
const SOLD_OUT_DAYS = 30
const MAX_SOLD_OUT = 4

/**
 * Ce qui réunit un produit et sa ligne : « Steaks hachés » et « steak haché » sont le même.
 * Des lignes enregistrées portent cette clé : changer son calcul les séparerait de leur produit.
 */
export const shoppingKey = (name: string) => singular(name) || name.trim()

/** Une ligne où rien n'est noté. */
export const emptyLine = (name: string): ShoppingLine =>
  ({ key: shoppingKey(name), name: name.trim(), quantity: null, inBasket: false, note: '', minimum: 0, dismissedAt: null })

export const findLine = (lines: readonly ShoppingLine[], name: string) => lines.find(({ key }) => key === shoppingKey(name)) ?? emptyLine(name)

/** Un produit à acheter, ou déjà dans le panier. */
export interface ShoppingRow {
  key: string
  name: string
  /** « Il en reste 4, minimum 6 », « Pour : gratin de poireaux », ou rien. */
  note: string
  /** Nombre à acheter, au moins 1. */
  quantity: number
  inBasket: boolean
  /** Ce qui manque pour atteindre le minimum. */
  missing: number
  line: ShoppingLine
}

interface Known {
  name: string
  quantity: number
  /** Dernier mouvement, en millisecondes. */
  movedAt: number
  newestId: string
  homemade: boolean
}

/** Les articles par produit, tous tiroirs confondus, épuisés compris. Le plus récent donne le nom. */
function knownProducts(items: readonly Item[]): Map<string, Known> {
  const products = new Map<string, Known>()
  for (const { id, name, category, quantity, movedAt } of items) {
    const key = shoppingKey(name)
    const known = products.get(key) ?? { name, quantity: 0, movedAt: 0, newestId: '', homemade: false }
    known.quantity += quantity
    known.movedAt = Math.max(known.movedAt, movedAt ? Date.parse(movedAt) : 0)
    if (id > known.newestId) Object.assign(known, { name, newestId: id, homemade: category === 'homemade' })
    products.set(key, known)
  }
  return products
}

/** Le minimum compte le stock de tous les congélateurs. */
const missingOf = ({ minimum }: ShoppingLine, left: number) => Math.max(0, minimum - left)

function describe({ note, minimum, quantity }: ShoppingLine, known: Known | undefined): string {
  if (note) return note
  if (!known) return ''
  if (!known.quantity) return 'Il n’y en a plus'
  if (minimum > known.quantity) return `Il en reste ${known.quantity}, minimum ${minimum}`
  return quantity === null ? '' : `Il en reste ${known.quantity}`
}

/** La liste de courses : ce qui passe sous son minimum d'abord, puis ce que la personne a ajouté. */
export function shoppingRows(items: readonly Item[], lines: readonly ShoppingLine[]): ShoppingRow[] {
  const products = knownProducts(items)
  const rows = lines.flatMap((line): ShoppingRow[] => {
    const known = products.get(line.key)
    const missing = missingOf(line, known?.quantity ?? 0)
    const dismissed = line.dismissedAt !== null && Date.parse(line.dismissedAt) >= (known?.movedAt ?? 0)
    if (line.quantity === null && !line.inBasket && (!missing || dismissed)) return []
    return [{
      key: line.key,
      name: known?.name ?? line.name,
      note: describe(line, known),
      quantity: line.quantity ?? Math.max(1, missing),
      inBasket: line.inBasket,
      missing,
      line,
    }]
  })
  return [...rows.filter(({ missing }) => missing), ...rows.filter(({ missing }) => !missing)]
}

export const isListed = (items: readonly Item[], lines: readonly ShoppingLine[], name: string) =>
  shoppingRows(items, lines).some(({ key }) => key === shoppingKey(name))

/** Les produits épuisés depuis peu, sans minimum : à proposer, la personne décide. Le dernier sorti d'abord. */
export function soldOut(items: readonly Item[], lines: readonly ShoppingLine[], now = Date.now()): string[] {
  const listed = new Set(shoppingRows(items, lines).map(({ key }) => key))
  return [...knownProducts(items)]
    .filter(([key, { quantity, movedAt, homemade }]) => !quantity && !homemade && !listed.has(key)
      && !lines.some(line => line.key === key && line.minimum) && now - movedAt < SOLD_OUT_DAYS * 86_400_000)
    .sort(([, a], [, b]) => b.movedAt - a.movedAt)
    .slice(0, MAX_SOLD_OUT)
    .map(([, { name }]) => name)
}

/** « 5 à acheter », « 2 à acheter, 3 dans le panier » */
export function describeShopping(rows: readonly ShoppingRow[]): string {
  const basket = rows.filter(({ inBasket }) => inBasket).length
  const buy = rows.length - basket
  if (buy) return `${buy} à acheter${basket ? `, ${basket} dans le panier` : ''}`
  return basket ? 'Tout est dans le panier' : 'Rien à acheter'
}

/** « 6 œufs » demande six œufs. Un produit déjà sur la liste n'y est pas deux fois : son nombre change s'il est écrit. */
export function wantedLine(text: string, rows: readonly ShoppingRow[]): { name: string, fields: ShoppingFields } | undefined {
  const { name, quantity } = readQuantity(text)
  if (!name) return undefined
  const row = rows.find(({ key }) => key === shoppingKey(name))
  const written = name !== text.trim()
  const fields = row && !written ? basketFields(row, false) : { quantity, inBasket: false }
  return { name: row?.line.name ?? capitalize(name.slice(0, ITEM_NAME_MAX_LENGTH)), fields: { ...fields, dismissedAt: null } }
}

/** Change le nombre à acheter. Égal à ce qui manque, il suit de nouveau le stock. */
export const quantityFields = ({ missing, inBasket }: ShoppingRow, quantity: number): ShoppingFields =>
  ({ quantity: !inBasket && quantity === missing ? null : Math.min(MAX_QUANTITY, quantity) })

/** Dans le panier, le nombre ne suit plus le stock : c'est celui qu'on a pris. */
export const basketFields = (row: ShoppingRow, inBasket: boolean): ShoppingFields =>
  ({ ...quantityFields({ ...row, inBasket }, row.quantity), inBasket })

/** Le produit quitte la liste, sans perdre son minimum. */
export const removedFields = ({ minimum }: ShoppingLine, at: string): ShoppingFields =>
  ({ quantity: null, inBasket: false, note: '', dismissedAt: minimum ? at : null })

/** Le produit vient d'être rangé. S'il en manque encore, la liste le montre de nouveau. */
export const boughtFields: ShoppingFields = { quantity: null, inBasket: false, note: '', dismissedAt: null }

/** Les champs pour revenir à une ligne telle qu'elle était. */
export const fieldsOf = ({ quantity, inBasket, note, minimum, dismissedAt }: ShoppingLine): ShoppingFields =>
  ({ quantity, inBasket, note, minimum, dismissedAt })

/** Les lignes que ranger ces produits satisfait : ce qu'on range n'est plus à acheter. */
export function boughtLines(lines: readonly ShoppingLine[], names: readonly string[]): ShoppingLine[] {
  const keys = new Set(names.map(shoppingKey))
  return lines.filter(({ key, quantity, inBasket }) => keys.has(key) && (quantity !== null || inBasket))
}

/**
 * Le nouveau nom d'un produit emporte son minimum et sa place sur la liste. Rien ne bouge si un autre lot garde
 * l'ancien nom, ou si le nouveau a déjà sa ligne.
 */
export function renamedLines(lines: readonly ShoppingLine[], items: readonly Item[], from: string, to: string): { name: string, fields: ShoppingFields }[] {
  const line = lines.find(({ key }) => key === shoppingKey(from))
  const taken = lines.some(({ key, quantity, minimum }) => key === shoppingKey(to) && (quantity !== null || minimum))
  if (!line || taken || shoppingKey(from) === shoppingKey(to) || items.some(({ name }) => shoppingKey(name) === line.key)) return []
  if (line.quantity === null && !line.minimum) return []
  return [{ name: to, fields: fieldsOf(line) }, { name: line.name, fields: fieldsOf(emptyLine(line.name)) }]
}

/** Un produit que le foyer a déjà congelé retourne au congélateur. Les autres restent à côté : Givre ne connaît que lui. */
export const isFrozenProduct = (items: readonly Item[], name: string) => items.some(item => shoppingKey(item.name) === shoppingKey(name))

/** À la place habituelle du produit, avec une nouvelle date limite. */
export const toShoppingDraft = ({ name, quantity }: ShoppingRow, stock: Stock): Draft => newDraft(describeProduct(name, stock), quantity)

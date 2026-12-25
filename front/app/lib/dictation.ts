import type { DictatedProduct } from '../../shared/types/dictation'
import type { Item } from '../../shared/types/item'
import type { Draft } from './draft'
import { newDraft } from './draft'
import { byAge, planExit } from './scan'
import type { Stock } from './suggestions'
import { describeProduct } from './suggestions'
import { matches, singular } from './text'

/** La même limite que le serveur. */
export const SENTENCE_MAX_LENGTH = 1000

/** Une phrase gardée par l'appareil : sans réseau, elle attend d'être analysée, puis vérifiée. */
export interface SavedSentence {
  id: string
  text: string
  /** Présents une fois la phrase analysée : il reste à les vérifier. */
  products?: DictatedProduct[]
  /** Vrai si la phrase n'a pas été comprise : il reste à saisir ses produits. */
  failed?: boolean
}

/**
 * Un produit à ranger. Le nom et la catégorie que le foyer utilise déjà passent avant ceux de Claude.
 * Sans emplacement dit, ou s'il a été retiré depuis, il va là où un ajout au clavier l'aurait mis.
 */
export function toDraft({ name, quantity, weight, category, compartmentId }: DictatedProduct, stock: Stock): Draft {
  const guess = describeProduct(name, stock, category)
  const exists = stock.freezers.some(({ compartments }) => compartments.some(({ id }) => id === compartmentId))
  return newDraft({ ...guess, weight, ...(compartmentId && exists && { compartmentId }) }, quantity)
}

/** Un produit à sortir, choisi parmi ceux du stock qui répondent à ce qui a été dit. */
export interface DictatedExit {
  /** Les noms qui répondent, celui du lot le plus ancien en premier. Vide si rien ne correspond. */
  choices: string[]
  /** Le nom choisi, vide si rien ne correspond. */
  name: string
  /** Ce qui a été dit. */
  asked: DictatedProduct
  quantity: number
}

const inStock = (items: readonly Item[]) => items.filter(({ quantity }) => quantity > 0).sort(byAge)

/**
 * Les produits en stock que désigne un nom : « steaks » trouve « Steaks hachés », et « sauce à la tomate » trouve
 * « Sauce tomate ». Un nom exact l'emporte sur les autres.
 */
function findNames(items: readonly Item[], asked: string): string[] {
  const names = new Map<string, string>()
  for (const { name } of inStock(items)) if (!names.has(singular(name))) names.set(singular(name), name)
  const exact = names.get(singular(asked))
  if (exact) return [exact]

  const all = [...names.values()]
  const longer = all.filter(name => matches(name, asked))
  return longer.length ? longer : all.filter(name => matches(asked, name))
}

/** Les lots d'un produit à sortir : ceux de l'endroit dit, puis du même congélateur, puis les autres ; le plus ancien d'abord. */
export function exitLots({ name, asked }: DictatedExit, { items, freezers }: Stock): Item[] {
  const said = freezers.find(({ compartments }) => compartments.some(({ id }) => id === asked.compartmentId))
  const distance = ({ compartmentId }: Item) => {
    if (!said || compartmentId === asked.compartmentId) return 0
    return said.compartments.some(({ id }) => id === compartmentId) ? 1 : 2
  }
  return inStock(items)
    .filter(item => singular(item.name) === singular(name))
    .sort((a, b) => distance(a) - distance(b) || byAge(a, b))
}

const count = (lots: readonly { quantity: number }[]) => lots.reduce((total, { quantity }) => total + quantity, 0)

export function toExit(asked: DictatedProduct, stock: Stock): DictatedExit {
  const choices = findNames(stock.items, asked.name)
  return chooseExit({ choices, name: '', asked, quantity: 0 }, choices[0] ?? '', stock)
}

/** Choisit un autre produit. On ne sort jamais plus que ce qu'il reste. */
export function chooseExit(exit: DictatedExit, name: string, stock: Stock): DictatedExit {
  const chosen = { ...exit, name }
  return { ...chosen, quantity: name ? Math.min(exit.asked.quantity, count(exitLots(chosen, stock))) : 0 }
}

/** Ce qu'il faut prendre dans chaque lot. Un produit nommé deux fois ne prend pas deux fois les mêmes unités. */
export function planExits(exits: readonly DictatedExit[], stock: Stock): { itemId: string, quantity: number }[][] {
  const taken = new Map<string, number>()
  return exits.map((exit) => {
    if (!exit.name) return []
    const lots = exitLots(exit, stock).map(lot => ({ ...lot, quantity: lot.quantity - (taken.get(lot.id) ?? 0) }))
    const plan = planExit(lots, exit.quantity)
    for (const { itemId, quantity } of plan) taken.set(itemId, (taken.get(itemId) ?? 0) + quantity)
    return plan
  })
}

/** « Rangé : 3 × Steaks hachés », ou « 2 produits rangés, 1 sorti » quand il y en a plusieurs. */
export function describeSettled(entries: readonly { name: string, quantity: number }[], exits: readonly { name: string, quantity: number }[]): string {
  const [only, ...others] = [...entries, ...exits]
  if (only && !others.length) return `${entries.length ? 'Rangé' : 'Sorti'} : ${only.quantity} × ${only.name}`
  const plural = (list: readonly unknown[]) => list.length > 1 ? 's' : ''
  const stored = entries.length ? `${entries.length} produit${plural(entries)} rangé${plural(entries)}` : ''
  if (!exits.length) return stored
  return stored ? `${stored}, ${exits.length} sorti${plural(exits)}` : `${exits.length} produit${plural(exits)} sorti${plural(exits)}`
}

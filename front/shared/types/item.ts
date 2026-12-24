import type { Category } from './category'

/** Un lot rangé dans un emplacement. */
export interface Item {
  id: string
  compartmentId: string
  name: string
  category: Category
  /** AAAA-MM-JJ. */
  frozenOn: string
  /** Date limite conseillée, AAAA-MM-JJ. */
  bestBefore: string
  /** Vrai si la date limite a été choisie à la main : elle n'est plus recalculée. */
  bestBeforeManual: boolean
  /** En grammes. */
  weight: number | null
  /** Prénom, absent si le compte n'existe plus. */
  addedBy: string | null
  /** Quantité à montrer, jamais négative. */
  quantity: number
  /** Somme exacte des mouvements, négative si les sorties dépassent les entrées. */
  balance: number
}

/** Article à créer, avec un identifiant choisi par l'appareil. Son stock vient ensuite d'un mouvement. */
export type NewItem = Omit<Item, 'addedBy' | 'quantity' | 'balance'>

export interface NewMovement {
  id: string
  itemId: string
  type: 'entry' | 'exit' | 'correction'
  /** Signée : négative pour une sortie. */
  quantity: number
  /** Date ISO 8601. */
  occurredAt: string
  device: string
}

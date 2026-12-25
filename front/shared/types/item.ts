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
  /** Absent sans photo. Il change quand la photo est remplacée. */
  photoId: string | null
  /** Code EAN de l'emballage, à 8 ou 13 chiffres. Absent si l'article n'a pas été scanné. */
  barcode: string | null
  /**
   * Dernière vérification du stock, date ISO 8601, ou `null`.
   * Comme `movedAt`, ce champ manque aux articles gardés par une ancienne version de l'appli.
   */
  checkedAt?: string | null
  /** Dernier mouvement, date ISO 8601, ou `null`. */
  movedAt?: string | null
}

/** Article à créer, avec un identifiant choisi par l'appareil. Son stock vient ensuite d'un mouvement. */
export type NewItem = Omit<Item, 'addedBy' | 'quantity' | 'balance' | 'photoId' | 'checkedAt' | 'movedAt'>

/** Les champs d'un article qui se modifient. */
export type ItemFields = Partial<Omit<NewItem, 'id'> & Pick<Item, 'checkedAt'>>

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

/** Une ligne de l'historique. */
export interface Movement extends Omit<NewMovement, 'device'> {
  /** Prénom, absent si le compte n'existe plus. */
  author: string | null
}

import type { Category } from './category'

/** Un lot rangé dans un emplacement. Les dates sont au format AAAA-MM-JJ. */
export interface Item {
  id: string
  compartmentId: string
  name: string
  category: Category
  frozenOn: string
  bestBefore: string
  /** La date limite a été saisie à la main : ne plus la recalculer. */
  bestBeforeManual: boolean
  /** En grammes. */
  weight: number | null
  /** Prénom, absent si le compte n'existe plus. */
  addedBy: string | null
  /** Stock à montrer, jamais négatif. */
  quantity: number
  /** Somme exacte des mouvements, négative si les sorties dépassent les entrées. */
  balance: number
}

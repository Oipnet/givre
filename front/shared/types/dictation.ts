import type { Category } from './category'

/** Un produit nommé dans une phrase dictée, tel que Claude l'a compris. */
export interface DictatedProduct {
  /** À ranger ou à sortir. */
  action: 'entry' | 'exit'
  name: string
  /** De 1 à 99. */
  quantity: number
  /** En grammes, absent s'il n'a pas été dit. */
  weight: number | null
  category: Category
  /** Absent si la phrase ne dit pas où. */
  compartmentId: string | null
}

export interface Dictation {
  /** Dans l'ordre de la phrase. Vide si elle ne contient aucun produit. */
  products: DictatedProduct[]
}

import type { Category } from './category'

/** Un produit du commerce, tel qu'Open Food Facts le décrit. */
export interface Product {
  name: string
  /** Absente si aucune catégorie d'Open Food Facts ne correspond à celles de Givre. */
  category: Category | null
  /** En grammes. */
  weight: number | null
}

import type { Category } from './category'

/** L'envie du moment. `quick` : 30 minutes au plus. `meatless` : ni viande ni volaille, le poisson reste. */
export type Wish = 'any' | 'quick' | 'meatless'

/** Un produit en stock, tous tiroirs confondus. */
export interface StockedProduct {
  name: string
  category: Category
  quantity: number
  /** Poids d'une unité en grammes. */
  weight: number | null
  /** Jours avant la date limite, négatif si elle est dépassée. */
  days: number
}

export interface MealRequest {
  /** De 1 à 200, le plus urgent en premier. */
  products: StockedProduct[]
  /** De 1 à 12. */
  people: number
  wish: Wish
  /** Repas déjà proposés, 30 au plus. */
  avoid: string[]
}

/** Un produit du congélateur dans un repas. */
export interface MealUse {
  /** Un des noms envoyés, tel quel. */
  name: string
  /** Unités à sortir. 0 si le sac ou la boîte sont seulement entamés et restent au congélateur. */
  quantity: number
  /** Vrai si `quantity` compte pour une personne, faux si elle vaut pour tout le repas. */
  perPerson: boolean
}

export interface MealIdea {
  name: string
  /** Préparation et cuisson, sans la décongélation. */
  minutes: number
  products: MealUse[]
  /** Ce qu'il faut en plus. */
  extras: string[]
  steps: string[]
}

export interface MealIdeas {
  /** Trois au plus, vide s'il n'y a rien à proposer. */
  ideas: MealIdea[]
}

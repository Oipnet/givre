import type { Category } from './category'

/** Un produit vu sur une photo, tel que Claude l'a reconnu. */
export interface SeenProduct {
  /** Absent si Claude voit un produit sans pouvoir dire lequel. */
  name: string | null
  /** Ce qui se voit, comme « Sachet blanc, sans étiquette ». */
  description: string
  /** De 1 à 99. */
  quantity: number
  /** En grammes, absent s'il ne se lit pas. */
  weight: number | null
  category: Category
  /** Faux pour ce qui se garde au frigo ou au placard. */
  freezable: boolean
}

export interface PhotoReading {
  /** Vide si aucun produit ne se reconnaît. */
  products: SeenProduct[]
}

/**
 * Ce que le foyer a noté d'un produit pour ses courses : à acheter, dans le panier, ou un minimum à garder.
 * Une ligne par nom de produit, qu'il aille au congélateur ou non.
 */
export interface ShoppingLine {
  /** Le nom sans accents, au singulier : `shoppingKey()`. Le serveur ne le calcule pas, il le compare. */
  key: string
  name: string
  /** Nombre demandé. `null` : le produit n'est sur la liste que si le stock est sous le minimum. */
  quantity: number | null
  inBasket: boolean
  /** Pourquoi l'acheter, par exemple pour une recette. Vide le plus souvent. */
  note: string
  /** Unités à garder, tous congélateurs confondus. Zéro : aucun minimum. */
  minimum: number
  /** Date ISO 8601 à laquelle la personne a retiré de la liste un produit sous son minimum. Il y revient au mouvement suivant. */
  dismissedAt: string | null
}

/** Les champs qui se modifient. */
export type ShoppingFields = Partial<Omit<ShoppingLine, 'key' | 'name'>>

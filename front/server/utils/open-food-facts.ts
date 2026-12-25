import { FetchError, ofetch } from 'ofetch'

const URL = 'https://world.openfoodfacts.org/api/v2/product'
const FIELDS = 'product_name,product_name_fr,categories_tags,product_quantity,product_quantity_unit'
/** La personne attend devant son congélateur : au-delà, elle écrit le nom. */
const TIMEOUT = 5_000

/** Un code EAN, tel que l'appli l'envoie. Il est vérifié avant d'entrer dans une adresse. */
export const BARCODE = /^(?:\d{8}|\d{13})$/

/** Réponse d'Open Food Facts. Les données viennent de contributeurs : tout champ peut manquer. */
export interface OpenFoodFactsResponse {
  /** 1 si le produit existe. */
  status?: number
  product?: {
    product_name?: string
    product_name_fr?: string
    /** Du plus général au plus précis : « en:frozen-foods », « en:pizzas »… */
    categories_tags?: string[]
    product_quantity?: number | string
    product_quantity_unit?: string
  }
}

/**
 * Étiquettes d'Open Food Facts qui désignent une catégorie de Givre. La première catégorie reconnue gagne :
 * une pizza au poulet porte aussi des étiquettes de volaille ou de légumes.
 */
const TAGS: [Category, string[]][] = [
  ['desserts', ['ice-creams-and-sorbets', 'ice-creams', 'sorbets', 'frozen-desserts', 'cakes', 'desserts']],
  ['bread', ['breads', 'viennoiseries', 'doughs', 'pie-dough']],
  ['homemade', ['meals', 'pizzas', 'pizzas-pies-and-quiches', 'soups', 'sandwiches', 'sauces']],
  ['herbs', ['aromatic-herbs', 'culinary-plants', 'aromatic-plants']],
  ['fish', ['seafood', 'fishes', 'fishes-and-their-products']],
  ['poultry', ['poultries', 'chickens', 'turkeys', 'ducks']],
  ['meat', ['meats', 'meats-and-their-products', 'prepared-meats']],
  ['vegetables', ['vegetables', 'frozen-vegetables', 'vegetables-based-foods', 'mushrooms', 'potatoes', 'fries']],
  ['fruits', ['fruits', 'frozen-fruits', 'fruits-based-foods']],
]

/** Le produit de ce code, absent s'il est inconnu ou sans nom. Échoue si Open Food Facts ne répond pas. */
export async function findProduct(code: string): Promise<Product | undefined> {
  try {
    return toProduct(await ofetch<OpenFoodFactsResponse>(`${URL}/${code}.json`, {
      query: { fields: FIELDS },
      headers: { 'user-agent': 'Givre/1.0' },
      timeout: TIMEOUT,
      retry: 0,
    }))
  }
  catch (error) {
    if (error instanceof FetchError && error.statusCode === 404) return undefined
    throw error
  }
}

export function toProduct({ status, product }: OpenFoodFactsResponse): Product | undefined {
  const name = (product?.product_name_fr?.trim() || product?.product_name?.trim() || '').slice(0, 120).trim()
  if (status !== 1 || !name) return undefined

  const tags = new Set(product?.categories_tags)
  const weight = Math.round(Number(product?.product_quantity))
  return {
    name,
    category: TAGS.find(([, names]) => names.some(tag => tags.has(`en:${tag}`)))?.[0] ?? null,
    weight: product?.product_quantity_unit === 'g' && weight >= 1 && weight <= 100_000 ? weight : null,
  }
}

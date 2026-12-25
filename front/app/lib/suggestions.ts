import type { Category } from '../../shared/types/category'
import type { Freezer } from '../../shared/types/household'
import type { Item } from '../../shared/types/item'
import { guessCategory } from './categories'
import { capitalize, matches, normalize, sameWords } from './text'

/** Produits courants, proposés tant que le foyer ne les a pas encore ajoutés. */
export const BASE_PRODUCTS = [
  'Steaks hachés', 'Viande hachée', 'Escalopes de veau', 'Côtes de porc', 'Rôti de porc', 'Saucisses', 'Merguez', 'Chipolatas', 'Lardons', 'Bœuf à braiser', 'Gigot d’agneau',
  'Blancs de poulet', 'Cuisses de poulet', 'Poulet entier', 'Escalopes de dinde', 'Magrets de canard', 'Nuggets de poulet',
  'Pavés de saumon', 'Filets de cabillaud', 'Filets de colin', 'Poisson pané', 'Crevettes', 'Moules', 'Noix de Saint-Jacques',
  'Haricots verts', 'Petits pois', 'Épinards', 'Brocolis', 'Carottes', 'Chou-fleur', 'Courgettes', 'Champignons', 'Poireaux', 'Poivrons', 'Oignons émincés', 'Potiron', 'Maïs', 'Frites', 'Poêlée de légumes',
  'Framboises', 'Fraises', 'Myrtilles', 'Fruits rouges', 'Mangue', 'Cerises', 'Rhubarbe',
  'Soupe de légumes', 'Soupe de potiron', 'Lasagnes', 'Sauce bolognaise', 'Sauce tomate', 'Gratin dauphinois', 'Hachis parmentier', 'Blanquette de veau', 'Bœuf bourguignon', 'Chili con carne', 'Curry de poulet', 'Ratatouille', 'Quiche', 'Purée', 'Pizza', 'Compote',
  'Baguettes', 'Pain', 'Pain de mie', 'Croissants', 'Pains au chocolat', 'Brioche', 'Pâte feuilletée', 'Pâte à pizza',
  'Glace vanille', 'Sorbet', 'Bâtonnets glacés', 'Tarte aux pommes', 'Gâteau au chocolat', 'Crêpes', 'Gaufres',
  'Basilic', 'Persil', 'Coriandre', 'Ciboulette', 'Beurre', 'Fromage râpé', 'Glaçons',
]

export interface Suggestion {
  name: string
  category: Category
  /** Emplacement proposé, absent si le foyer n'en a aucun. */
  compartmentId?: string
  /** Ce qu'il reste déjà sous ce nom. */
  quantity: number
  /** En grammes, quand un scan le donne. */
  weight?: number | null
  /** Le code scanné, à garder avec l'article. */
  barcode?: string
}

/** `\b` et `\W` prennent une lettre accentuée pour une fin de mot : « 2 gâteaux » pèserait deux grammes. */
const UNITS = /^(?:g|gr|kg|ml|cl|l|litres?|grammes?|kilos?)(?![\p{L}\p{N}])/iu

/**
 * Lit un nombre écrit devant le nom : « 6 steaks » ou « 6 x steaks » demande six unités.
 * « 2 kg de viande » reste un nom : ce nombre est un poids.
 */
export function readQuantity(text: string): { name: string, quantity: number } {
  const [, digits, name] = /^\s*(\d{1,2})(?:\s*[x×])?(?:\s+(.*))?$/i.exec(text) ?? []
  const quantity = Number(digits)
  if (!quantity || UNITS.test(name ?? '')) return { name: text.trim(), quantity: 1 }
  return { name: (name ?? '').trim(), quantity }
}

/** Ce que le foyer a déjà rangé et où il peut ranger. */
export interface Stock {
  items: readonly Item[]
  freezers: readonly Freezer[]
}

/** Du plus récent au plus ancien : un UUID v7 commence par son heure de création. */
function newestFirst(items: readonly Item[]): Item[] {
  return [...items].sort((a, b) => a.id < b.id ? 1 : -1)
}

/**
 * Complète un nom. La catégorie vient du dernier article du même nom, sinon de `found`, sinon des mots du nom.
 * L'emplacement est celui du dernier article du même nom, sinon de la même catégorie, sinon le dernier utilisé.
 */
export function describeProduct(name: string, { items, freezers }: Stock, found?: Category): Suggestion {
  const compartments = freezers.flatMap(freezer => freezer.compartments.map(({ id }) => id))
  const recent = newestFirst(items)
  const same = recent.filter(item => sameWords(item.name, name))
  const category = same[0]?.category ?? found ?? guessCategory(name)
  const places = [...same, ...recent.filter(item => item.category === category && category !== 'other'), ...recent]

  return {
    name: same[0]?.name ?? capitalize(name.trim()),
    category,
    compartmentId: places.find(item => compartments.includes(item.compartmentId))?.compartmentId ?? compartments[0],
    quantity: same.reduce((total, item) => total + item.quantity, 0),
  }
}

/**
 * Produits proposés pendant la frappe : ceux du foyer d'abord, puis la liste de base. Sans texte, les derniers ajoutés.
 * Trois suffisent : avec le clavier ouvert, il reste la place de quatre lignes, dont celle du nom écrit.
 */
export function suggestProducts(query: string, stock: Stock, limit = 3): Suggestion[] {
  const names: string[] = []
  const known = newestFirst(stock.items).map(({ name }) => name)
  const startsWithQuery = (name: string) => normalize(name).startsWith(normalize(query))
  const base = [...BASE_PRODUCTS].sort((a, b) => Number(startsWithQuery(b)) - Number(startsWithQuery(a)))
  for (const name of [...known, ...base]) {
    if (names.length === limit) break
    if ((!query.trim() || matches(name, query)) && !names.some(other => sameWords(other, name))) names.push(name)
  }
  const exact = names.findIndex(name => sameWords(name, query))
  if (exact > 0) names.unshift(...names.splice(exact, 1))

  return names.map(name => describeProduct(name, stock))
}

/** Le nom tel qu'il est écrit, s'il n'est pas déjà proposé. */
export function writtenProduct(query: string, suggestions: readonly Suggestion[], stock: Stock): Suggestion | undefined {
  if (!normalize(query) || suggestions.some(({ name }) => sameWords(name, query))) return undefined
  return describeProduct(query, stock)
}

/** « Garage, Tiroir 1 (haut) » */
export function placeName(freezers: readonly Freezer[], compartmentId: string | undefined): string | undefined {
  for (const freezer of freezers) {
    const compartment = freezer.compartments.find(({ id }) => id === compartmentId)
    if (compartment) return `${freezer.name}, ${compartment.name}`
  }
}

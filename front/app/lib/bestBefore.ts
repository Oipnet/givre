import type { Category } from '../../shared/types/category'

/** Durées conseillées, pas une règle sanitaire. « Viande » suit la viande hachée, la plus fragile. */
export const storageMonths: Record<Category, number> = {
  meat: 3,
  poultry: 9,
  fish: 6,
  vegetables: 12,
  fruits: 12,
  homemade: 3,
  bread: 3,
  desserts: 6,
  herbs: 6,
  other: 3,
}

/** Jour courant sur le téléphone, et non en UTC : à minuit et demi à Paris, l'UTC est encore à la veille. */
export function today(now = new Date()): string {
  return format(now.getFullYear(), now.getMonth(), now.getDate())
}

export interface BestBeforeInput {
  category: Category
  /** AAAA-MM-JJ, aujourd'hui par défaut. */
  frozenOn?: string
  /** Date choisie par l'utilisateur, au format AAAA-MM-JJ : elle remplace toujours le calcul. */
  manualBestBefore?: string | null
}

export function bestBefore({ category, frozenOn = today(), manualBestBefore }: BestBeforeInput): string {
  return manualBestBefore || addMonths(frozenOn, storageMonths[category])
}

/** Un jour absent du mois d'arrivée devient le dernier jour de ce mois : 30 novembre + 3 mois = 28 février. */
function addMonths(date: string, months: number): string {
  const [year, month, day] = parse(date)
  const lastDay = new Date(Date.UTC(year, month + months + 1, 0))

  return format(lastDay.getUTCFullYear(), lastDay.getUTCMonth(), Math.min(day, lastDay.getUTCDate()))
}

function parse(date: string): [year: number, month: number, day: number] {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) {
    throw new RangeError(`Date invalide : « ${date} ».`)
  }

  return [parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate()]
}

function format(year: number, month: number, day: number): string {
  return new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)
}

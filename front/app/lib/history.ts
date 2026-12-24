import type { Item, Movement } from '../../shared/types/item'

/** Prêt pour UxHistorique. */
export interface HistoryDay {
  titre: string
  lignes: { id: string, quantite: string, entree: boolean, nom: string, detail: string, heure: string }[]
}

const TIME = new Intl.DateTimeFormat('fr', { hour: '2-digit', minute: '2-digit' })
const DAY = new Intl.DateTimeFormat('fr', { weekday: 'long', day: 'numeric', month: 'long' })
const DAY_AND_YEAR = new Intl.DateTimeFormat('fr', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

/** « Aujourd’hui », « Hier », puis « Mardi 22 décembre », avec l'année si ce n'est pas l'année en cours. */
function dayTitle(date: Date, now: Date): string {
  if (date.toDateString() === now.toDateString()) return 'Aujourd’hui'
  if (date.toDateString() === new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString()) return 'Hier'
  const title = (date.getFullYear() === now.getFullYear() ? DAY : DAY_AND_YEAR).format(date).replace(' 1 ', ' 1er ')
  return title.charAt(0).toUpperCase() + title.slice(1)
}

interface HistoryOptions {
  items: readonly Item[]
  /** Lieu à montrer après l'auteur. */
  placeOf: (item: Item) => string | undefined
  /** L'historique d'un seul produit : chaque ligne dit ce qui s'est passé, au lieu de répéter son nom. */
  oneProduct?: boolean
}

const ACTIONS: Record<Movement['type'], string> = { entry: 'Ajout', exit: 'Sortie', correction: 'Correction' }

/** Range par jour des mouvements déjà triés, le plus récent en premier. Les jours et les heures sont ceux du téléphone. */
export function historyByDay(movements: readonly Movement[], { items, placeOf, oneProduct }: HistoryOptions, now = new Date()): HistoryDay[] {
  const itemsById = new Map(items.map(item => [item.id, item]))
  const days: HistoryDay[] = []

  for (const { id, itemId, type, quantity, occurredAt, author } of movements) {
    const date = new Date(occurredAt)
    const titre = dayTitle(date, now)
    if (days.at(-1)?.titre !== titre) days.push({ titre, lignes: [] })

    const item = itemsById.get(itemId)
    const who = type === 'correction' && !oneProduct ? `Corrigé par ${author ?? 'un ancien membre'}` : author ?? 'Un ancien membre'
    days.at(-1)!.lignes.push({
      id,
      quantite: `${quantity > 0 ? '+' : '−'}${Math.abs(quantity)}`,
      entree: quantity > 0,
      nom: oneProduct ? ACTIONS[type] : item?.name ?? 'Produit inconnu',
      detail: oneProduct ? who : [who, item && placeOf(item)].filter(Boolean).join(', '),
      heure: TIME.format(date),
    })
  }
  return days
}

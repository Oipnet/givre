import type { Item, Movement } from '../../shared/types/item'
import { singular } from './text'

/** Un nom et un nombre d'unités, prêts pour UxListe. */
export interface WeekLine {
  nom: string
  quantite: number
}

export interface WeekSummary {
  /** « La semaine du 18 au 24 décembre ». */
  titre: string
  entrees: WeekLine[]
  sorties: WeekLine[]
}

/** « Annuler » reste proposé six secondes. Une correction qui efface un ajout dans ce délai en vient : le produit n'est jamais entré. */
const UNDO_DELAY = 10_000

/** Les sept derniers jours, aujourd'hui compris. Les jours sont ceux du téléphone. */
export function summarizeWeek(movements: readonly Movement[], items: readonly Item[], now = new Date()): WeekSummary {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6)
  const byItem = new Map<string, Movement[]>()
  for (const movement of movements) {
    if (Date.parse(movement.occurredAt) < start.getTime()) continue
    const known = byItem.get(movement.itemId)
    if (known) known.push(movement)
    else byItem.set(movement.itemId, [movement])
  }

  const names = new Map(items.map(({ id, name }) => [id, name]))
  const entries = new Map<string, WeekLine>()
  const exits = new Map<string, WeekLine>()
  for (const [itemId, week] of byItem) {
    const nom = names.get(itemId) ?? 'Produit inconnu'
    const { entered, left } = balance(week)
    add(entries, nom, entered)
    add(exits, nom, left)
  }
  return { titre: `La semaine du ${range(start, now)}`, entrees: sorted(entries), sorties: sorted(exits) }
}

export const countUnits = (lines: readonly WeekLine[]) => lines.reduce((total, { quantite }) => total + quantite, 0)

/** Une correction en moins est une sortie que personne n'avait notée. En plus, elle rattrape une sortie notée à tort. */
function balance(movements: readonly Movement[]) {
  let entered = 0
  let changed = 0
  for (const { type, quantity, occurredAt } of movements) {
    if (type !== 'entry') {
      changed += quantity
      continue
    }
    const undone = movements.some((other) => {
      const delay = Date.parse(other.occurredAt) - Date.parse(occurredAt)
      return other.type === 'correction' && other.quantity === -quantity && delay >= 0 && delay < UNDO_DELAY
    })
    if (undone) changed += quantity
    else entered += quantity
  }
  return { entered, left: Math.max(0, -changed) }
}

function add(lines: Map<string, WeekLine>, nom: string, quantite: number) {
  if (!quantite) return
  const line = lines.get(singular(nom))
  if (line) line.quantite += quantite
  else lines.set(singular(nom), { nom, quantite })
}

const sorted = (lines: Map<string, WeekLine>) =>
  [...lines.values()].sort((a, b) => b.quantite - a.quantite || a.nom.localeCompare(b.nom, 'fr'))

const DAY = new Intl.DateTimeFormat('fr', { day: 'numeric' })
const DAY_AND_MONTH = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long' })

/** « 18 au 24 décembre », « 28 novembre au 4 décembre ». */
function range(start: Date, end: Date): string {
  const format = start.getMonth() === end.getMonth() ? DAY : DAY_AND_MONTH
  return [format.format(start), DAY_AND_MONTH.format(end)].map(date => date.replace(/^1(?= |$)/, '1er')).join(' au ')
}

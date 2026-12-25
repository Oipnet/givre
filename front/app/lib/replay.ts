import type { Item, Movement } from '../../shared/types/item'
import type { LabelFormat } from '../../shared/types/label'
import type { ShoppingLine } from '../../shared/types/shopping'
import type { Change } from '../../shared/types/sync'
import { emptyLine } from './shopping'

/**
 * Rejoue la file des changements sur les articles donnés par le serveur : c'est le stock à montrer.
 * Il n'y a donc rien à défaire quand un envoi échoue, ou quand le serveur refuse un changement.
 */
export function replay(items: readonly Item[], changes: readonly Change[], firstName: string | null = null): Item[] {
  const shown = new Map(items.map(item => [item.id, item]))

  for (const change of changes) {
    if (change.kind === 'labelFormat.update' || change.kind === 'shopping.update') continue
    if (change.kind === 'item.create') {
      const { item } = change
      if (!shown.has(item.id)) shown.set(item.id, { ...item, addedBy: firstName, quantity: 0, balance: 0, photoId: null, checkedAt: null, movedAt: null })
      continue
    }
    const item = shown.get(change.kind === 'movement' ? change.movement.itemId : change.itemId)
    if (!item) continue
    if (change.kind === 'item.update') {
      shown.set(item.id, { ...item, ...change.fields })
      continue
    }
    const { quantity, occurredAt } = change.movement
    const balance = item.balance + quantity
    const movedAt = item.movedAt && Date.parse(item.movedAt) > Date.parse(occurredAt) ? item.movedAt : occurredAt
    shown.set(item.id, { ...item, balance, quantity: Math.max(0, balance), movedAt })
  }
  return [...shown.values()]
}

/** Rejoue de même les réglages d'étiquettes. */
export function replayLabelFormats(formats: readonly LabelFormat[], changes: readonly Change[]): LabelFormat[] {
  const shown = new Map(formats.map(format => [format.output, format]))
  for (const change of changes) {
    if (change.kind === 'labelFormat.update') shown.set(change.output, { output: change.output, format: change.format } as LabelFormat)
  }
  return [...shown.values()]
}

/** Rejoue de même la liste de courses. */
export function replayShopping(lines: readonly ShoppingLine[], changes: readonly Change[]): ShoppingLine[] {
  const shown = new Map(lines.map(line => [line.key, line]))
  for (const change of changes) {
    if (change.kind !== 'shopping.update') continue
    const { key, name, fields } = change
    shown.set(key, { ...shown.get(key) ?? { ...emptyLine(name), key }, ...fields })
  }
  return [...shown.values()]
}

/** Les derniers mouvements, le plus récent en premier : ceux du serveur et ceux de la file. */
export function latestMovements(
  movements: readonly Movement[],
  changes: readonly Change[],
  { firstName = null, itemIds, limit }: { firstName?: string | null, itemIds?: readonly string[], limit: number },
): Movement[] {
  const waiting = changes.flatMap((change): Movement[] => {
    if (change.kind !== 'movement') return []
    const { id, itemId, type, quantity, occurredAt } = change.movement
    return [{ id, itemId, type, quantity, occurredAt, author: firstName }]
  })
  const wanted = itemIds && new Set(itemIds)

  return [...movements, ...waiting]
    .filter(({ itemId }) => !wanted || wanted.has(itemId))
    .sort((a, b) => Date.parse(b.occurredAt) - Date.parse(a.occurredAt) || b.id.localeCompare(a.id))
    .slice(0, limit)
}

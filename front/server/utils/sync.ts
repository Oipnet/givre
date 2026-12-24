import type { SymfonyItem, SymfonyMovement } from './items'
import { fromItem, fromMovement, itemPath, toItem, toMovement } from './items'

/** Changement tel que Symfony le lit : l'article et l'emplacement y sont des adresses. */
export function fromChange(change: Change): Record<string, unknown> {
  switch (change.kind) {
    case 'item.create':
      return { ...change, item: fromItem(change.item) }
    case 'item.update': {
      const { itemId, fields, ...rest } = change
      return { ...rest, item: itemPath(itemId), fields: fromItem(fields) }
    }
    case 'movement':
      return { ...change, movement: fromMovement(change.movement) }
    // Une version de l'appli plus récente que ce serveur : Symfony refuse ce changement sans bloquer les autres.
    default:
      return change
  }
}

/** Réponse telle que Symfony la rend. */
export type SymfonySyncResponse = Omit<SyncResponse, 'items' | 'movements'> & { items: SymfonyItem[], movements: SymfonyMovement[] }

export function toSyncResponse({ items, movements, ...response }: SymfonySyncResponse): SyncResponse {
  return { ...response, items: items.map(toItem), movements: movements.map(toMovement) }
}

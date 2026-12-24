/** Article tel que Symfony le rend : l'emplacement y est une adresse (« /api/compartments/… »). */
export type SymfonyItem = Omit<Item, 'compartmentId'> & { compartment: string }

export function toItem({ compartment, ...item }: SymfonyItem): Item {
  return { ...item, compartmentId: lastSegment(compartment) }
}

/** Mouvement tel que Symfony le rend : l'article y est une adresse. */
export type SymfonyMovement = Omit<Movement, 'itemId'> & { item: string, device: string }

export function toMovement({ id, item, type, quantity, occurredAt, author }: SymfonyMovement): Movement {
  return { id, itemId: lastSegment(item), type, quantity, occurredAt, author }
}

const lastSegment = (path: string) => path.slice(path.lastIndexOf('/') + 1)

export function fromItem<T extends Partial<NewItem>>({ compartmentId, ...item }: T) {
  return { ...item, ...(compartmentId !== undefined && { compartment: `/api/compartments/${compartmentId}` }) }
}

export const itemPath = (id: string) => `/api/items/${id}`

export function fromMovement({ itemId, ...movement }: NewMovement) {
  return { ...movement, item: itemPath(itemId) }
}

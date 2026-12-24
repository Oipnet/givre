/** Article tel que Symfony le rend : l'emplacement y est une adresse (« /api/compartments/… »). */
export type SymfonyItem = Omit<Item, 'compartmentId'> & { compartment: string }

export function toItem({ compartment, ...item }: SymfonyItem): Item {
  return { ...item, compartmentId: compartment.slice(compartment.lastIndexOf('/') + 1) }
}

export function fromItem<T extends Partial<NewItem>>({ compartmentId, ...item }: T) {
  return { ...item, ...(compartmentId !== undefined && { compartment: `/api/compartments/${compartmentId}` }) }
}

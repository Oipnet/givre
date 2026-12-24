/** Un article tel que Symfony l'envoie : l'emplacement y est une adresse, comme `/api/compartments/{id}`. */
export type SymfonyItem = Omit<Item, 'compartmentId'> & { compartment: string }

export function toItem({ compartment, ...item }: SymfonyItem): Item {
  return { ...item, compartmentId: compartment.slice(compartment.lastIndexOf('/') + 1) }
}

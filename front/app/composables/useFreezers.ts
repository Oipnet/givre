/**
 * Les congélateurs du foyer courant, dans l'ordre. `undefined` tant qu'ils ne sont pas chargés.
 * Ils se lisent sans réseau, mais ne se modifient qu'avec.
 */
export function useFreezers() {
  const { data } = useLocal()
  const { sync, load } = useSync()
  const freezers = computed(() => data.value.freezers)

  /**
   * Envoie d'abord la file : le serveur doit connaître tous les articles d'un tiroir avant qu'il soit retiré.
   * Synchronise ensuite : la liste montre aussi ce que les autres membres ont changé.
   */
  async function online<T>(action: () => Promise<T>): Promise<T> {
    await sync()
    const result = await action()
    await sync()
    return result
  }

  const add = (body: NewFreezer) => online(() => $fetch<Freezer>(`/api/households/${data.value.household?.id}/freezers`, { method: 'POST', body }))

  const addCompartment = (freezer: Freezer, name: string) =>
    online(() => $fetch(`/api/freezers/${freezer.id}/compartments`, { method: 'POST', body: { name } }))

  type Kind = 'freezers' | 'compartments'

  const change = (kind: Kind, id: string, body: { name: string } | { position: number }) =>
    online(() => $fetch(`/api/${kind}/${id}`, { method: 'PATCH', body }))

  /** `moveTo` : l'emplacement où vont les articles. Sans lui, le serveur répond 409 s'il en reste. */
  const remove = (kind: Kind, id: string, moveTo?: string) =>
    online(() => $fetch(`/api/${kind}/${id}`, { method: 'DELETE', query: { moveTo } }))

  return { freezers, load, add, addCompartment, change, remove }
}

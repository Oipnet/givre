/**
 * Les congélateurs du foyer courant, dans l'ordre. `undefined` tant qu'ils ne sont pas chargés.
 * Chaque modification recharge la liste : elle montre aussi ce que les autres membres ont changé.
 */
export function useFreezers() {
  const { household } = useHousehold()
  const freezers = useState<Freezer[] | undefined>('freezers', () => undefined)

  const path = () => {
    if (!household.value) throw new Error('Aucun foyer chargé.')
    return `/api/households/${household.value.id}/freezers`
  }

  async function load() {
    freezers.value = await $fetch<Freezer[]>(path())
  }

  async function add(body: NewFreezer) {
    const freezer = await $fetch<Freezer>(path(), { method: 'POST', body })
    await load()
    return freezer
  }

  async function addCompartment(freezer: Freezer, name: string) {
    await $fetch(`/api/freezers/${freezer.id}/compartments`, { method: 'POST', body: { name } })
    await load()
  }

  type Kind = 'freezers' | 'compartments'

  async function change(kind: Kind, id: string, body: { name: string } | { position: number }) {
    await $fetch(`/api/${kind}/${id}`, { method: 'PATCH', body })
    await load()
  }

  /** `moveTo` : l'emplacement où vont les articles. Sans lui, le serveur répond 409 s'il en reste. */
  async function remove(kind: Kind, id: string, moveTo?: string) {
    await $fetch(`/api/${kind}/${id}`, { method: 'DELETE', query: { moveTo } })
    await load()
  }

  return { freezers, load, add, addCompartment, change, remove }
}

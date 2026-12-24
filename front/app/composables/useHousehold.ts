/**
 * Le foyer courant : le premier de la personne connectée.
 * `undefined` tant que le serveur ne l'a pas dit, `null` sans foyer.
 */
export function useHousehold() {
  const household = useState<Household | null | undefined>('household', () => undefined)

  async function load() {
    const [first] = await $fetch<Household[]>('/api/households')
    household.value = first ?? null
  }

  return { household, load }
}

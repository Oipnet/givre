/**
 * Le foyer courant : le premier de la personne connectée.
 * `undefined` tant que le serveur ne l'a pas dit, `null` sans foyer.
 */
export function useHousehold() {
  const { data, store } = useLocal()
  const none = useState('no-household', () => false)
  const household = computed(() => data.value.household ?? (none.value ? null : undefined))

  async function load() {
    const [first] = await $fetch<Household[]>('/api/households')
    none.value = !first
    await store.setHousehold(first)
  }

  async function create(body: NewHousehold) {
    await store.setHousehold(await $fetch<Household>('/api/households', { method: 'POST', body }))
  }

  return { household, load, create }
}

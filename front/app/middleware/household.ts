/** Pour une page qui montre un foyer : sans foyer, l'assistant s'ouvre. */
export default defineNuxtRouteMiddleware(async () => {
  const { household, load } = useHousehold()
  // Une panne laisse `household` à `undefined` : la page le dit, sans ouvrir l'assistant à tort.
  if (!household.value) await load().catch(() => {})
  if (household.value === null) return navigateTo('/bienvenue')
})

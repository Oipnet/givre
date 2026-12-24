/** Pour les pages qui montrent le foyer courant : sans foyer, retour à l'accueil. */
export default defineNuxtRouteMiddleware(async () => {
  const { household, load } = useHousehold()
  if (!household.value) await load()
  if (!household.value) return navigateTo('/')
})

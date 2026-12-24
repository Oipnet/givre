/** Pages ouvertes sans connexion. Toutes les autres renvoient à la connexion. */
const PUBLIC_PAGES = ['/connexion', '/connexion/lien', '/inscription', '/invitation', '/installer', '/composants']

export default defineNuxtRouteMiddleware(async (to) => {
  if (PUBLIC_PAGES.includes(to.path.replace(/(.)\/$/, '$1'))) return

  const { account, load } = useAccount()
  if (!account.value) await load()
  if (account.value === null) return navigateTo('/connexion')
})

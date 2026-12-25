import { keepReturnAddress } from '~/lib/return-address'

/** Sans connexion, seules les pages publiques s'ouvrent. La page demandée s'ouvre après la connexion. */
export default defineNuxtRouteMiddleware(async (to) => {
  if (isPublicPage(to.path)) return

  const { account, load } = useAccount()
  if (!account.value) await load()
  if (account.value !== null) return
  keepReturnAddress(localStorage, to.fullPath)
  return navigateTo('/connexion')
})

import { FetchError } from 'ofetch'
import { keepReturnAddress, takeReturnAddress } from '~/lib/return-address'

/** Vrai quand le serveur a répondu que personne n'est connecté. */
const signedOut = ref(false)

/** Le compte connecté. `undefined` tant que le serveur ne l'a pas dit, `null` sans connexion. */
export function useAccount() {
  const { data, store } = useLocal()
  const account = computed(() => data.value.account ?? (signedOut.value ? null : undefined))

  /** Demande le compte au serveur. L'appareil le garde ensuite, pour s'ouvrir sans réseau. */
  async function load() {
    try {
      const loaded = await $fetch<Account>('/api/me')
      signedOut.value = false
      await store.signIn(loaded)
    }
    catch (error) {
      // Sans réseau ou pendant une panne, on ne sait pas : la personne n'est pas renvoyée à la connexion.
      if (!(error instanceof FetchError) || error.statusCode !== 401) return
      signedOut.value = true
      await store.expire()
    }
  }

  /** À appeler après une connexion : ce n'est pas forcément la même personne qu'avant. */
  async function signedIn() {
    signedOut.value = false
    await store.expire()
  }

  /** Le serveur n'accepte plus la session. Ce qui n'est pas envoyé reste sur l'appareil. */
  async function endSession() {
    signedOut.value = true
    await store.expire()
    const { path, fullPath } = useRouter().currentRoute.value
    // Une page publique peut porter un jeton, et n'a pas besoin de la connexion.
    if (!isPublicPage(path)) keepReturnAddress(localStorage, fullPath)
    await navigateTo('/connexion')
  }

  /** Efface aussi les données de l'appareil, et les changements pas encore envoyés. */
  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    signedOut.value = true
    await useNotifications().forget().catch(() => {})
    await store.clear()
    takeReturnAddress(localStorage)
    // Rien d'un compte ne doit rester pour le suivant.
    clearNuxtState(['no-household', 'chosen-freezer', 'undo-message', 'undo-action', 'meal-people'])
    await navigateTo('/connexion')
  }

  return { account, load, signedIn, endSession, logout }
}

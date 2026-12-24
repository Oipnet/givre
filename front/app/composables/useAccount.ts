import { FetchError } from 'ofetch'

/** Le compte connecté. `undefined` tant que le serveur ne l'a pas dit, `null` sans connexion. */
export function useAccount() {
  const account = useState<Account | null | undefined>('account', () => undefined)

  async function load() {
    try {
      account.value = await $fetch<Account>('/api/me')
    }
    catch (error) {
      // Sans réseau ou pendant une panne, on ne sait pas : la personne n'est pas renvoyée à la connexion.
      if (error instanceof FetchError && error.statusCode === 401) account.value = null
    }
  }

  async function logout() {
    await $fetch('/api/auth/logout', { method: 'POST' })
    account.value = null
    // Rien d'un compte ne doit rester pour le suivant.
    clearNuxtState(['household', 'freezers', 'items', 'undo-message', 'undo-action'])
    await navigateTo('/connexion')
  }

  return { account, load, logout }
}

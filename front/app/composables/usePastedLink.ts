import { readPastedLink } from '~/lib/invitation'

/** Ouvre le lien de connexion collé dans l'appli installée. */
export function usePastedLink() {
  const error = ref('')

  async function open(text: string) {
    const hash = readPastedLink(text)
    error.value = hash ? '' : 'Ce n’est pas un lien de connexion à Givre.'
    if (hash) await navigateTo({ path: '/connexion/lien', hash })
  }

  return { error, open }
}

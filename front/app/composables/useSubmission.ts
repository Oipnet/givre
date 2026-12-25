import { noErrors, toFormErrors } from '~/lib/form-errors'

/**
 * Envoi d'un formulaire ou d'une action : un seul à la fois, et les erreurs prêtes à afficher.
 *
 * Avec `once`, un envoi réussi est le dernier : l'écran va se fermer, et un deuxième appui rapide, avant qu'il disparaisse,
 * ne doit rien compter de plus. `send` rend alors `false` s'il n'a rien fait, pour un champ à corriger par exemple.
 */
export function useSubmission<Args extends unknown[]>(send: (...args: Args) => Promise<unknown>, { once = false } = {}) {
  const pending = ref(false)
  const errors = ref(noErrors())

  async function submit(...args: Args) {
    if (pending.value) return
    pending.value = true
    errors.value = noErrors()
    try {
      const sent = await send(...args)
      pending.value = once && sent !== false
    }
    catch (error) {
      errors.value = toFormErrors(error)
      pending.value = false
    }
  }

  return { pending, errors, submit }
}

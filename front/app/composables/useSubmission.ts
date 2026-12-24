import { noErrors, toFormErrors } from '~/lib/form-errors'

/** Envoi d'un formulaire ou d'une action : un seul à la fois, et les erreurs prêtes à afficher. */
export function useSubmission<Args extends unknown[]>(send: (...args: Args) => Promise<unknown>) {
  const pending = ref(false)
  const errors = ref(noErrors())

  async function submit(...args: Args) {
    if (pending.value) return
    pending.value = true
    errors.value = noErrors()
    try {
      await send(...args)
    }
    catch (error) {
      errors.value = toFormErrors(error)
    }
    finally {
      pending.value = false
    }
  }

  return { pending, errors, submit }
}

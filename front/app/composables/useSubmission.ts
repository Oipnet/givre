import { noErrors, toFormErrors } from '~/lib/form-errors'

/** Envoi d'un formulaire : un seul à la fois, et les erreurs prêtes à afficher. */
export function useSubmission(send: () => Promise<unknown>) {
  const pending = ref(false)
  const errors = ref(noErrors())

  async function submit() {
    if (pending.value) return
    pending.value = true
    errors.value = noErrors()
    try {
      await send()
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

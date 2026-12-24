export interface FormErrors {
  /** Message par champ, d'après les refus de Symfony. */
  fields: Record<string, string>
  /** Message à montrer sous le formulaire, quand aucun champ n'est en cause. */
  message: string
}

export const noErrors = (): FormErrors => ({ fields: {}, message: '' })

/** Lit l'erreur d'un appel à une route de server/api. */
export function toFormErrors(error: unknown): FormErrors {
  const body = read(error, 'data')
  if (body === undefined) return { fields: {}, message: 'Pas de réponse. Vérifiez le réseau, puis réessayez.' }

  const fields: Record<string, string> = {}
  const violations = read(read(body, 'data'), 'violations')
  for (const violation of Array.isArray(violations) ? violations : []) {
    const field = read(violation, 'propertyPath')
    const message = read(violation, 'message')
    if (typeof field === 'string' && typeof message === 'string') fields[field] ??= message
  }
  if (Object.keys(fields).length) return { fields, message: '' }

  const message = read(body, 'message')
  return { fields, message: typeof message === 'string' ? message : 'La demande a échoué. Réessayez.' }
}

function read(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>)[key] : undefined
}

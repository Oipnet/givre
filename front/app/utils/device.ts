import { uuidv7 } from '~/lib/uuid'

const KEY = 'givre-appareil'

/** Identifiant tiré au hasard et gardé par l'appareil. Il accompagne chaque mouvement, sans rien dire du téléphone. */
export function deviceId(): string {
  const known = localStorage.getItem(KEY)
  if (known) return known

  const id = uuidv7()
  localStorage.setItem(KEY, id)
  return id
}

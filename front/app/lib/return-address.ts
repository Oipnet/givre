/** Une adresse à rouvrir après la connexion : celle d'une étiquette scannée sans session, par exemple. */
interface Kept {
  address: string
  /** En millisecondes. */
  until: number
}

type Storage = Pick<globalThis.Storage, 'getItem' | 'setItem' | 'removeItem'>

const KEY = 'givre-retour'
/** Un lien de connexion dure 15 minutes. Au-delà, la personne ne s'attend plus à retrouver cette page. */
const LIFETIME = 30 * 60_000

/**
 * Le lien de connexion s'ouvre dans un autre onglet : l'adresse reste donc sur l'appareil, et non dans celle de la page.
 * La dernière page demandée remplace la précédente.
 */
export function keepReturnAddress(storage: Storage, address: string, now = Date.now()): void {
  storage.setItem(KEY, JSON.stringify({ address, until: now + LIFETIME } satisfies Kept))
}

/** Rend l'adresse gardée, une seule fois. */
export function takeReturnAddress(storage: Storage, now = Date.now()): string | undefined {
  const text = storage.getItem(KEY)
  storage.removeItem(KEY)
  if (!text) return undefined
  const { address, until } = JSON.parse(text) as Kept
  return now < until ? address : undefined
}

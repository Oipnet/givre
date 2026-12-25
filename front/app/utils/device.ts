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

/** Sur iPhone et iPad seulement, Safari dit si la page est ouverte depuis l'écran d'accueil. */
const standalone = () => (navigator as { standalone?: boolean }).standalone

/** Givre installée sur un iPhone. Elle ne partage pas les cookies de Safari, où s'ouvrent les liens des emails. */
export const isIphoneApp = () => standalone() === true

/** Givre dans un navigateur d'iPhone. */
export const isIphoneBrowser = () => standalone() === false

/** Un téléphone ou une tablette. */
export const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches

/** Givre ouverte depuis son icône, sur tout appareil. */
export const isInstalledApp = () => isIphoneApp() || window.matchMedia('(display-mode: standalone)').matches

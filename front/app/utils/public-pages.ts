/** Pages ouvertes sans connexion. Toutes les autres renvoient à la connexion. */
const PUBLIC_PAGES = ['/connexion', '/connexion/lien', '/inscription', '/invitation', '/installer', '/composants']

export const isPublicPage = (path: string) => PUBLIC_PAGES.includes(path.replace(/(.)\/$/, '$1'))

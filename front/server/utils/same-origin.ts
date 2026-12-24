const READ_ONLY = ['GET', 'HEAD', 'OPTIONS']

/**
 * Dit si une requête peut modifier des données : elle doit venir d'une page de Givre.
 *
 * `Sec-Fetch-Site` est rempli par le navigateur, qu'une page ne peut pas tromper. Il manque en HTTP
 * sur le réseau local et dans d'anciens navigateurs : `Origin` est alors comparé à l'adresse demandée.
 */
export function isAllowedOrigin(method: string, headers: { site?: string, origin?: string, host?: string }): boolean {
  if (READ_ONLY.includes(method)) return true
  if (headers.site) return headers.site === 'same-origin'
  if (!headers.origin || !headers.host || !URL.canParse(headers.origin)) return false
  return new URL(headers.origin).host === headers.host
}

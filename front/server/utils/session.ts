import type { H3Event } from 'h3'
import { deleteCookie, getCookie, setCookie } from 'h3'

const ACCESS_COOKIE = 'givre_access'
const REFRESH_COOKIE = 'givre_refresh'

/** Réponse de Symfony à une connexion ou à un renouvellement. Durées en secondes. */
export interface SessionTokens {
  accessToken: string
  accessTokenLifetime: number
  refreshToken: string
  refreshTokenLifetime: number
}

/** Cookies illisibles par la page, et jamais envoyés par une requête venue d'un autre site. */
const COOKIE = {
  path: '/',
  httpOnly: true,
  sameSite: 'strict',
  // En développement, un téléphone ouvre l'appli en HTTP sur le réseau local.
  secure: !import.meta.dev,
} as const

export function saveSessionCookies(event: H3Event, tokens: SessionTokens) {
  setCookie(event, ACCESS_COOKIE, tokens.accessToken, { ...COOKIE, maxAge: tokens.accessTokenLifetime })
  setCookie(event, REFRESH_COOKIE, tokens.refreshToken, { ...COOKIE, maxAge: tokens.refreshTokenLifetime })
}

export function clearSessionCookies(event: H3Event) {
  deleteCookie(event, ACCESS_COOKIE, COOKIE)
  deleteCookie(event, REFRESH_COOKIE, COOKIE)
}

export function readSessionCookies(event: H3Event) {
  return { accessToken: getCookie(event, ACCESS_COOKIE), refreshToken: getCookie(event, REFRESH_COOKIE) }
}

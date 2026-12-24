import type { H3Event } from 'h3'
import { createError, getRequestIP } from 'h3'
import { FetchError, ofetch } from 'ofetch'
import type { SessionTokens } from './session'
import { clearSessionCookies, readSessionCookies, saveSessionCookies } from './session'

interface SymfonyOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Record<string, string | number | boolean | undefined>
  body?: Record<string, unknown>
  headers?: Record<string, string>
}

/**
 * Seul point de passage vers l'API Symfony : les routes de server/ l'utilisent,
 * le navigateur n'appelle que ces routes.
 *
 * L'appel est fait au nom de la personne connectée. Si son jeton a expiré, il est renouvelé une fois.
 */
export async function symfony<T>(event: H3Event, path: string, options: SymfonyOptions = {}): Promise<T> {
  const { accessToken, refreshToken } = readSessionCookies(event)

  try {
    if (accessToken) {
      try {
        return await send<T>(event, path, options, accessToken)
      }
      catch (error) {
        if (!isUnauthorized(error) || !refreshToken) throw error
      }
    }

    return await send<T>(event, path, options, refreshToken && await renew(event, refreshToken))
  }
  catch (error) {
    throw createError(toHttpError(error))
  }
}

/** Appel sans session, pour l'inscription et la connexion. */
export async function symfonyPublic<T>(event: H3Event, path: string, options: SymfonyOptions = {}): Promise<T> {
  try {
    return await send<T>(event, path, options)
  }
  catch (error) {
    throw createError(toHttpError(error))
  }
}

function send<T>(event: H3Event, path: string, options: SymfonyOptions, accessToken?: string): Promise<T> {
  const { symfonyUrl } = useRuntimeConfig(event)
  const clientIp = getRequestIP(event, { xForwardedFor: true })

  return ofetch<T>(path, {
    ...options,
    baseURL: symfonyUrl,
    headers: {
      accept: 'application/json',
      ...(options.method === 'PATCH' && { 'content-type': 'application/merge-patch+json' }),
      ...(accessToken && { authorization: `Bearer ${accessToken}` }),
      ...(clientIp && { 'x-forwarded-for': clientIp }),
      ...options.headers,
    },
    retry: 0,
  })
}

async function renew(event: H3Event, refreshToken: string): Promise<string> {
  try {
    const tokens = await send<SessionTokens>(event, '/api/auth/sessions/refresh', { method: 'POST', body: { token: refreshToken } })
    saveSessionCookies(event, tokens)
    return tokens.accessToken
  }
  catch (error) {
    // Une panne ne déconnecte pas : seul un refus de Symfony termine la session.
    if (isUnauthorized(error)) clearSessionCookies(event)
    throw error
  }
}

function isUnauthorized(error: unknown) {
  return error instanceof FetchError && error.statusCode === 401
}

/**
 * Transmet au navigateur le statut et le détail donnés par Symfony.
 * Une panne ou une adresse injoignable devient une erreur 503 qui ne révèle rien de l'infrastructure.
 */
export function toHttpError(error: unknown) {
  if (!(error instanceof FetchError) || error.statusCode === undefined || error.statusCode >= 500) {
    return { status: 503, message: 'Le service est momentanément indisponible.' }
  }

  const detail: unknown = error.data?.detail

  return {
    status: error.statusCode,
    message: typeof detail === 'string' ? detail : 'La demande a été refusée.',
    data: error.data,
  }
}

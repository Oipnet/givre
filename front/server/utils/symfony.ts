import type { H3Event } from 'h3'
import { FetchError, ofetch } from 'ofetch'

interface SymfonyOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Record<string, string | number | boolean | undefined>
  body?: Record<string, unknown>
  headers?: Record<string, string>
}

/**
 * Seul point de passage vers l'API Symfony : les routes de server/ l'utilisent,
 * le navigateur n'appelle que ces routes.
 */
export async function symfony<T>(event: H3Event, path: string, options: SymfonyOptions = {}): Promise<T> {
  const { symfonyUrl } = useRuntimeConfig(event)

  try {
    return await ofetch<T>(path, {
      ...options,
      baseURL: symfonyUrl,
      headers: { accept: 'application/json', ...options.headers },
      retry: 0,
    })
  }
  catch (error) {
    throw createError(toHttpError(error))
  }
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

import type { H3Event } from 'h3'
import { createError, getRouterParam } from 'h3'

export const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i

/** Identifiant donné dans l'adresse. Il est vérifié avant d'entrer dans une adresse de Symfony. */
export function readRouteId(event: H3Event): string {
  const id = getRouterParam(event, 'id') ?? ''
  if (!UUID.test(id)) throw createError({ status: 404, message: 'Cette page n’existe pas ou plus.' })
  return id
}

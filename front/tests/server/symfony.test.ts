import { createFetchError } from 'ofetch'
import { describe, expect, it } from 'vitest'
import { toHttpError, toJson } from '../../server/utils/symfony'

function symfonyError(status: number, data: unknown) {
  return createFetchError({
    request: 'http://app:8080/api/items',
    options: { headers: new Headers() },
    response: Object.assign(new Response(null, { status }), { _data: data }),
  })
}

describe('toHttpError', () => {
  it('transmet le statut et le détail d’un refus de Symfony', () => {
    const data = { detail: 'Le nom est obligatoire.', violations: [] }

    expect(toHttpError(symfonyError(422, data))).toEqual({ status: 422, message: 'Le nom est obligatoire.', data })
  })

  it('masque le contenu d’une panne de Symfony', () => {
    expect(toHttpError(symfonyError(500, { detail: 'SQLSTATE[08006] host=database' }))).toEqual({
      status: 503,
      message: 'Le service est momentanément indisponible.',
    })
  })

  it('masque l’adresse de Symfony quand elle est injoignable', () => {
    expect(toHttpError(new Error('connect ECONNREFUSED app:8080'))).toEqual({
      status: 503,
      message: 'Le service est momentanément indisponible.',
    })
  })
})

describe('toJson', () => {
  it('remplace une moitié d’emoji, que PHP ne sait pas lire', () => {
    const body = { changes: [{ item: { name: 'Glace 🍦'.slice(0, -1), weight: null } }] }

    expect(JSON.parse(toJson(body))).toEqual({ changes: [{ item: { name: 'Glace \uFFFD', weight: null } }] })
  })

  it('laisse un emoji entier', () => {
    expect(toJson({ name: 'Glace 🍦' })).toBe('{"name":"Glace 🍦"}')
  })
})

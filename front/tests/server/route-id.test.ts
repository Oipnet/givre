import type { H3Event } from 'h3'
import { describe, expect, it } from 'vitest'
import { readRouteId } from '../../server/utils/route-id'

const eventFor = (id?: string) => ({ context: { params: { id } } }) as unknown as H3Event

describe('readRouteId', () => {
  it('rend un identifiant bien formé', () => {
    expect(readRouteId(eventFor('01a2a8e1-5c15-7045-ac0b-a2d5a4c991d7'))).toBe('01a2a8e1-5c15-7045-ac0b-a2d5a4c991d7')
  })

  it('refuse ce qui changerait l’adresse appelée', () => {
    for (const id of [undefined, '', '..', '%2e%2e', '1/members', '01a2a8e1-5c15-7045-ac0b-a2d5a4c991d7?a=1']) {
      expect(() => readRouteId(eventFor(id)), id).toThrow('Cette page n’existe pas ou plus.')
    }
  })
})

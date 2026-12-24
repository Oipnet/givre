import { describe, expect, it } from 'vitest'
import { isAllowedOrigin } from '../../server/utils/same-origin'

const host = 'givre.example.com'

describe('isAllowedOrigin', () => {
  it('laisse passer les lectures, d’où qu’elles viennent', () => {
    expect(isAllowedOrigin('GET', { site: 'cross-site', host })).toBe(true)
  })

  it('accepte une modification demandée par une page de Givre', () => {
    expect(isAllowedOrigin('POST', { site: 'same-origin', host })).toBe(true)
    expect(isAllowedOrigin('POST', { origin: 'http://192.168.1.20:8080', host: '192.168.1.20:8080' })).toBe(true)
  })

  it.each([
    ['un autre site', { site: 'cross-site', origin: 'https://ailleurs.example', host }],
    ['un sous-domaine voisin', { site: 'same-site', origin: 'https://autre.example.com', host }],
    ['un autre site, sans Sec-Fetch-Site', { origin: 'https://ailleurs.example', host }],
    ['une origine masquée', { origin: 'null', host }],
    ['une origine inconnue', { host }],
  ])('refuse une modification demandée par %s', (_, headers) => {
    expect(isAllowedOrigin('POST', headers)).toBe(false)
    expect(isAllowedOrigin('DELETE', headers)).toBe(false)
  })
})

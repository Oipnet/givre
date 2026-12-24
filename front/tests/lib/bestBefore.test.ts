import { afterEach, describe, expect, it, vi } from 'vitest'
import { bestBefore, today } from '../../app/lib/bestBefore'
import { categories } from '../../shared/types/category'

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('bestBefore', () => {
  const expected = {
    meat: '2026-04-15',
    poultry: '2026-10-15',
    fish: '2026-07-15',
    vegetables: '2027-01-15',
    fruits: '2027-01-15',
    homemade: '2026-04-15',
    bread: '2026-04-15',
    desserts: '2026-07-15',
    herbs: '2026-07-15',
    other: '2026-04-15',
  }

  it.each(categories)('ajoute la durée de la catégorie %s à la date de congélation', (category) => {
    expect(bestBefore({ category, frozenOn: '2026-01-15' })).toBe(expected[category])
  })

  it.each([
    ['2026-11-30', '2027-02-28', 'février'],
    ['2027-11-30', '2028-02-29', 'février bissextile'],
    ['2026-01-31', '2026-04-30', 'un mois de 30 jours'],
    ['2026-02-28', '2026-05-28', 'un mois plus long, sans glisser à sa fin'],
    ['2026-10-31', '2027-01-31', 'un mois de 31 jours, l’année suivante'],
  ])('depuis le %s, donne le %s : %s', (frozenOn, limit) => {
    expect(bestBefore({ category: 'meat', frozenOn })).toBe(limit)
  })

  it('part du 29 février et arrive au 28 un an plus tard', () => {
    expect(bestBefore({ category: 'vegetables', frozenOn: '2028-02-29' })).toBe('2029-02-28')
  })

  it('part d’aujourd’hui sans date de congélation', () => {
    vi.useFakeTimers({ now: new Date(2026, 11, 24, 12) })

    expect(bestBefore({ category: 'meat' })).toBe('2027-03-24')
  })

  it('garde la date saisie à la main quand la catégorie ou la congélation change', () => {
    const manualBestBefore = '2026-03-01'

    expect(bestBefore({ category: 'meat', frozenOn: '2026-01-15', manualBestBefore })).toBe(manualBestBefore)
    expect(bestBefore({ category: 'vegetables', frozenOn: '2026-02-20', manualBestBefore })).toBe(manualBestBefore)
  })

  it.each([null, ''])('reprend le calcul quand la date saisie est effacée (%j)', (manualBestBefore) => {
    expect(bestBefore({ category: 'meat', frozenOn: '2026-01-15', manualBestBefore })).toBe('2026-04-15')
  })

  it.each(['', '2026-02-30', '15/01/2026'])('refuse la date de congélation « %s »', (frozenOn) => {
    expect(() => bestBefore({ category: 'meat', frozenOn })).toThrow(RangeError)
  })
})

describe('today', () => {
  it('donne le jour du téléphone quand l’UTC est encore à la veille', () => {
    vi.stubEnv('TZ', 'Europe/Paris')

    expect(today(new Date('2026-07-14T22:30:00Z'))).toBe('2026-07-15')
  })
})

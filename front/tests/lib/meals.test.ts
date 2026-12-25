import { describe, expect, it } from 'vitest'
import type { KeptMeals } from '../../app/lib/meals'
import { areFresh, describeAge, mealExits, mealProducts, mealRequest, possibleIdeas, urgentUses, usedLines } from '../../app/lib/meals'
import type { Item } from '../../shared/types/item'
import type { MealIdea, MealUse } from '../../shared/types/meal'

const now = '2026-12-25'
const item = (id: string, name: string, quantity: number, bestBefore: string, compartmentId = 'c1', fields: Partial<Item> = {}): Item => ({
  id, compartmentId, name, category: 'other', frozenOn: '2026-10-01', bestBefore, bestBeforeManual: false, weight: null, barcode: null,
  addedBy: 'Camille', quantity, balance: quantity, photoId: null, ...fields,
})
const items = [
  item('pois', 'Petits pois', 1, '2027-09-01', 'c2'),
  item('steaks-2', 'Steak haché', 3, '2027-03-01', 'g1', { category: 'meat' }),
  item('steaks-1', 'Steaks hachés', 1, '2027-01-03', 'c1', { category: 'meat', weight: 125 }),
  item('soupe', 'Soupe de potiron', 3, '2026-12-21'),
  item('vide', 'Glace', 0, '2026-12-01'),
]
const freezers = [
  { id: 'c', name: 'Cuisine', compartments: [{ id: 'c1', name: 'Tiroir 1' }, { id: 'c2', name: 'Tiroir 2' }] },
  { id: 'g', name: 'Garage', compartments: [{ id: 'g1', name: 'Étagère' }] },
]
const products = mealProducts(items)
const use = (name: string, quantity = 1, perPerson = true): MealUse => ({ name, quantity, perPerson })
const idea = (name: string, ...uses: MealUse[]): MealIdea => ({ name, minutes: 20, products: uses, extras: [], steps: ['Servir.'] })

describe('mealProducts', () => {
  it('réunit les tiroirs, le plus urgent en premier, sans les produits épuisés', () => {
    expect(products.map(({ name, quantity, bestBefore, lots }) => [name, quantity, bestBefore, lots.map(({ id }) => id)])).toEqual([
      ['Soupe de potiron', 3, '2026-12-21', ['soupe']],
      ['Steaks hachés', 4, '2027-01-03', ['steaks-1', 'steaks-2']],
      ['Petits pois', 1, '2027-09-01', ['pois']],
    ])
  })
})

describe('mealRequest', () => {
  it('compte les jours et ne dit rien des tiroirs ni des personnes', () => {
    const request = mealRequest(products, 2, 'quick', ['Tartiflette'], now)
    expect(request.products.slice(0, 2)).toEqual([
      { name: 'Soupe de potiron', category: 'other', quantity: 3, weight: null, days: -4 },
      { name: 'Steaks hachés', category: 'meat', quantity: 4, weight: 125, days: 9 },
    ])
    expect(request).toMatchObject({ people: 2, wish: 'quick', avoid: ['Tartiflette'] })
    expect(JSON.stringify(request)).not.toMatch(/Tiroir|Camille/)
  })

  it('respecte les limites du serveur, en gardant le plus urgent et le plus récent', () => {
    const many = mealProducts(Array.from({ length: 250 }, (_, index) => item(`i${index}`, `Plat numéro ${index}`, 1, '2027-01-01')))
    const request = mealRequest(many, 2, 'any', Array.from({ length: 40 }, (_, index) => `Repas ${index}`), now)
    expect(request.products).toHaveLength(200)
    expect(request.avoid).toHaveLength(30)
    expect(request.avoid.at(-1)).toBe('Repas 39')
  })
})

describe('possibleIdeas', () => {
  it('met en premier le repas qui finit le plus urgent, et retire celui qui n’est plus possible', () => {
    const ideas = [idea('Pois', use('Petits pois')), idea('Glace', use('Glace')), idea('Steaks et soupe', use('Steaks hachés'), use('Soupe de potiron'))]
    expect(possibleIdeas(ideas, products).map(({ name }) => name)).toEqual(['Steaks et soupe', 'Pois'])
  })
})

describe('urgentUses', () => {
  it('ne nomme que les produits à finir', () => {
    expect(urgentUses(idea('Tout', use('Soupe de potiron'), use('Steaks hachés'), use('Petits pois')), products, now)).toEqual([
      { etat: 'depasse', texte: 'Soupe de potiron, dépassé de 4 j' },
      { etat: 'bientot', texte: 'Steaks hachés, 9 j' },
    ])
  })
})

describe('mealExits', () => {
  const exits = (uses: MealUse[], people = 2, chosen = {}) => mealExits(idea('Repas', ...uses), products, freezers, people, chosen, now)

  it('compte par personne ou pour tout le repas, et prend le lot le plus urgent d’abord', () => {
    const [steaks, soup] = exits([use('Steaks hachés'), use('Soupe de potiron', 1, false)])
    expect(steaks).toMatchObject({ quantity: 2, stock: 4, detail: 'Cuisine, Tiroir 1 et Garage, Étagère', plan: [{ itemId: 'steaks-1', quantity: 1 }, { itemId: 'steaks-2', quantity: 1 }] })
    expect(soup).toMatchObject({ quantity: 1, detail: 'Cuisine, Tiroir 1', deadline: { etat: 'depasse' } })
  })

  it('laisse au congélateur un sac seulement entamé', () => {
    expect(exits([use('Petits pois', 0)])).toEqual([{ name: 'Petits pois', quantity: 0, stock: 1, detail: 'Cuisine, Tiroir 2. Entamé, il reste au congélateur.', plan: [] }])
    expect(exits([use('Petits pois', 0)], 2, { 'Petits pois': 1 })[0]).toMatchObject({ quantity: 1, detail: 'Cuisine, Tiroir 2' })
  })

  it('ne sort jamais plus que le stock, et le dit', () => {
    expect(exits([use('Soupe de potiron')], 6)[0]).toMatchObject({ quantity: 3, detail: 'Cuisine, Tiroir 1. Il n’en reste que 3.' })
    expect(exits([use('Glace')])[0]).toMatchObject({ quantity: 0, stock: 0, detail: 'Il n’en reste plus.', plan: [] })
  })
})

describe('usedLines', () => {
  it('désigne les lignes d’un repas dans tous les tiroirs', () => {
    expect(usedLines(idea('Steaks', use('Steaks hachés')), items)).toHaveLength(2)
  })
})

describe('l’âge des idées', () => {
  const at = (date: string) => ({ at: new Date(date).toISOString() }) as KeptMeals
  const noon = new Date('2026-12-25T12:00:00')

  it('ne remontre d’elles-mêmes que celles du jour', () => {
    expect(areFresh(at('2026-12-25T00:10:00'), noon)).toBe(true)
    expect(areFresh(at('2026-12-24T23:50:00'), noon)).toBe(false)
  })

  it('se dit en mots', () => {
    expect(['2026-12-25T08:00:00', '2026-12-24T19:00:00', '2026-12-24T12:00:00', '2026-12-01T12:00:00'].map(date => describeAge(at(date).at, noon)))
      .toEqual(['idées d’aujourd’hui', 'idées d’hier soir', 'idées d’hier', 'idées du 1er décembre'])
  })
})

import { describe, expect, it } from 'vitest'
import { describeScan, planExit, readBarcode, sameProduct } from '../../app/lib/scan'
import type { Freezer } from '../../shared/types/household'
import type { Item } from '../../shared/types/item'

const PEAS = '3012345678902'

const item = (id: string, changes: Partial<Item> = {}): Item => ({
  id,
  compartmentId: 'haut',
  name: 'Petits pois',
  category: 'vegetables',
  frozenOn: '2026-12-01',
  bestBefore: '2027-12-01',
  bestBeforeManual: false,
  weight: 750,
  addedBy: null,
  quantity: 1,
  balance: 1,
  photoId: null,
  barcode: PEAS,
  ...changes,
})

const freezers: Freezer[] = [{ id: 'cuisine', name: 'Cuisine', position: 0, compartments: [
  { id: 'haut', name: 'Tiroir 1 (haut)', position: 0 },
  { id: 'bas', name: 'Tiroir 2 (bas)', position: 1 },
] }]

const describeAt = (items: Item[], found?: Parameters<typeof describeScan>[2]) => describeScan(PEAS, { items, freezers }, found)

describe('readBarcode', () => {
  it.each([
    ['3017620422003', '3017620422003'],
    ['96385074', '96385074'],
    ['036000291452', '0036000291452'],
    ['0036000291452', '0036000291452'],
  ])('lit %s', (text, code) => {
    expect(readBarcode(text)).toBe(code)
  })

  it.each(['3017620422004', '301762042200', '', 'https://example.com', '3017620422003 '])('refuse « %s »', (text) => {
    expect(readBarcode(text)).toBeUndefined()
  })
})

describe('describeScan', () => {
  it('ne sait rien d’un code nouveau, sans Open Food Facts', () => {
    expect(describeAt([item('1', { barcode: null })])).toBeUndefined()
  })

  it('reprend tout du dernier article scanné, même épuisé, dernier tiroir compris', () => {
    const items = [item('1'), item('2', { name: 'Petits pois fins', category: 'homemade', compartmentId: 'bas', weight: 450, quantity: 0, balance: 0 })]
    expect(describeAt(items, { name: 'Autre nom', category: 'fish', weight: 1 }))
      .toMatchObject({ known: true, name: 'Petits pois fins', category: 'homemade', compartmentId: 'bas', weight: 450, quantity: 1 })
  })

  it('propose un autre tiroir quand le dernier a été retiré', () => {
    expect(describeAt([item('1', { compartmentId: 'retiré' })])).toMatchObject({ known: true, compartmentId: 'haut' })
  })

  it('décrit un nouveau produit d’après Open Food Facts', () => {
    expect(describeAt([], { name: 'crousti-fromage', category: 'homemade', weight: 300 }))
      .toMatchObject({ known: false, name: 'Crousti-fromage', category: 'homemade', weight: 300, compartmentId: 'haut', quantity: 0, barcode: PEAS })
  })

  it('devine la catégorie quand Open Food Facts ne la donne pas', () => {
    expect(describeAt([], { name: 'Filets de colin', category: null, weight: null })).toMatchObject({ category: 'fish' })
  })

  it('compte aussi les lots du même nom ajoutés à la main, le plus ancien en premier', () => {
    const items = [
      item('récent', { frozenOn: '2026-12-20' }),
      item('ancien', { frozenOn: '2026-10-01', barcode: null, name: 'Petit pois', compartmentId: 'bas', quantity: 3 }),
      // Le plus ancien sort en premier, même si un autre est à finir avant.
      item('urgent', { frozenOn: '2026-11-01', bestBefore: '2026-12-31' }),
      item('vide', { frozenOn: '2026-01-01', quantity: 0 }),
      item('autre', { frozenOn: '2026-01-01', barcode: null, name: 'Pain' }),
    ]
    const scanned = describeAt(items)
    expect(scanned?.lots.map(({ id }) => id)).toEqual(['ancien', 'urgent', 'récent'])
    expect(scanned?.quantity).toBe(5)
  })
})

describe('planExit', () => {
  const lots = [item('a', { quantity: 2 }), item('b', { quantity: 3 }), item('c')]

  it.each([
    [1, [['a', 1]]],
    [2, [['a', 2]]],
    [4, [['a', 2], ['b', 2]]],
    [6, [['a', 2], ['b', 3], ['c', 1]]],
    [9, [['a', 2], ['b', 3], ['c', 1]]],
  ])('pour en sortir %i, vide un lot avant de passer au suivant', (quantity, expected) => {
    expect(planExit(lots, quantity).map(({ itemId, quantity }) => [itemId, quantity])).toEqual(expected)
  })

  it('ne sort rien sans stock', () => {
    expect(planExit([], 1)).toEqual([])
  })
})

describe('sameProduct', () => {
  it('donne les autres lots du code, et le dernier ajouté même épuisé : le prochain scan le lira', () => {
    const items = [item('1'), item('2', { quantity: 0 }), item('3'), item('4', { quantity: 0 }), item('5', { barcode: null })]
    expect(sameProduct(items, items[0]!).map(({ id }) => id)).toEqual(['3', '4'])
    expect(sameProduct(items, items[4]!)).toEqual([])
  })
})

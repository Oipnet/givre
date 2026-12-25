import { describe, expect, it } from 'vitest'
import { chooseExit, describeSettled, exitLots, planExits, toDraft, toExit } from '../../app/lib/dictation'
import type { DictatedProduct } from '../../shared/types/dictation'
import type { Freezer } from '../../shared/types/household'
import type { Item } from '../../shared/types/item'

// Ce que Symfony rend après avoir interrogé Claude : ces réponses sont simulées.
const said = (name: string, changes: Partial<DictatedProduct> = {}): DictatedProduct =>
  ({ action: 'entry', name, quantity: 1, weight: null, category: 'other', compartmentId: null, ...changes })
const out = (name: string, changes: Partial<DictatedProduct> = {}) => said(name, { action: 'exit', ...changes })

const item = (id: string, name: string, changes: Partial<Item> = {}): Item => ({
  id,
  name,
  compartmentId: 'haut',
  category: 'other',
  frozenOn: '2026-12-01',
  bestBefore: '2027-12-01',
  bestBeforeManual: false,
  weight: null,
  addedBy: null,
  quantity: 1,
  balance: 1,
  photoId: null,
  barcode: null,
  ...changes,
})

const freezers: Freezer[] = [
  { id: 'cuisine', name: 'Cuisine', compartments: [{ id: 'haut', name: 'Tiroir 1 (haut)' }, { id: 'bas', name: 'Tiroir 2 (bas)' }] },
  { id: 'garage', name: 'Garage', compartments: [{ id: 'coffre', name: 'Coffre' }] },
]
const stockOf = (...items: Item[]) => ({ items, freezers })

describe('toDraft', () => {
  it('reprend la quantité, la catégorie, le poids et l’emplacement dits', () => {
    expect(toDraft(said('haricots verts', { quantity: 3, weight: 750, category: 'vegetables', compartmentId: 'coffre' }), stockOf()))
      .toMatchObject({ name: 'Haricots verts', quantity: 3, weight: '750', category: 'vegetables', compartmentId: 'coffre' })
  })

  it.each([null, 'retiré'])('sans emplacement connu (%s), reprend le dernier utilisé', (compartmentId) => {
    expect(toDraft(said('Glace', { compartmentId }), stockOf(item('1', 'Pain', { compartmentId: 'bas' }))).compartmentId).toBe('bas')
  })

  it('garde le nom et la catégorie que le foyer utilise déjà', () => {
    expect(toDraft(said('steak haché', { category: 'other' }), stockOf(item('1', 'Steaks hachés', { category: 'meat' }))))
      .toMatchObject({ name: 'Steaks hachés', category: 'meat' })
  })
})

describe('toExit', () => {
  it.each([
    ['steaks', 'Steaks hachés'],
    ['steak haché', 'Steaks hachés'],
    ['sauce à la tomate', undefined],
    ['pizza au fromage', 'Pizza'],
  ])('cherche « %s »', (name, found) => {
    expect(toExit(out(name), stockOf(item('1', 'Steaks hachés'), item('2', 'Pizza'))).name).toBe(found ?? '')
  })

  it('ne propose rien quand rien ne correspond, ou quand il n’en reste plus', () => {
    const exit = toExit(out('Pizza'), stockOf(item('1', 'Pizza', { quantity: 0 })))
    expect(exit).toMatchObject({ choices: [], name: '', quantity: 0 })
    expect(planExits([exit], stockOf(item('1', 'Pizza')))).toEqual([[]])
  })

  it('préfère le nom exact, sinon laisse choisir en commençant par le plus ancien', () => {
    const stock = stockOf(item('1', 'Soupe de potiron'), item('2', 'Soupe de légumes', { frozenOn: '2026-10-01' }))
    expect(toExit(out('soupe'), stock)).toMatchObject({ choices: ['Soupe de légumes', 'Soupe de potiron'], name: 'Soupe de légumes' })
    expect(toExit(out('soupe'), stockOf(...stock.items, item('3', 'Soupe'))).choices).toEqual(['Soupe'])
  })

  it('ne sort pas plus que ce qu’il reste, du produit choisi', () => {
    const stock = stockOf(item('1', 'Soupe de potiron', { quantity: 2 }), item('2', 'Soupe de légumes', { quantity: 5 }))
    const exit = toExit(out('soupe', { quantity: 4 }), stock)
    expect(exit.quantity).toBe(2)
    expect(chooseExit(exit, 'Soupe de légumes', stock).quantity).toBe(4)
  })
})

describe('exitLots et planExits', () => {
  const stock = stockOf(
    item('récent', 'Pain', { frozenOn: '2026-12-01', compartmentId: 'coffre' }),
    item('ancien', 'Pain', { frozenOn: '2026-09-01', compartmentId: 'bas', quantity: 2 }),
    item('moyen', 'pains', { frozenOn: '2026-11-01' }),
  )

  it('prend le plus ancien d’abord', () => {
    expect(planExits([toExit(out('pain', { quantity: 3 }), stock)], stock)).toEqual([[{ itemId: 'ancien', quantity: 2 }, { itemId: 'moyen', quantity: 1 }]])
  })

  it('commence par l’endroit dit, puis le même congélateur', () => {
    expect(exitLots(toExit(out('pain', { compartmentId: 'haut' }), stock), stock).map(({ id }) => id)).toEqual(['moyen', 'ancien', 'récent'])
  })

  it('ne prend pas deux fois la même unité', () => {
    const exits = [toExit(out('pain', { quantity: 3 }), stock), toExit(out('pains', { quantity: 2 }), stock)]
    expect(planExits(exits, stock)[1]).toEqual([{ itemId: 'récent', quantity: 1 }])
  })
})

describe('describeSettled', () => {
  const steaks = { name: 'Steaks', quantity: 3 }
  const pizza = { name: 'Pizza', quantity: 1 }

  it.each([
    [[steaks], [], 'Rangé : 3 × Steaks'],
    [[], [pizza], 'Sorti : 1 × Pizza'],
    [[steaks, pizza], [], '2 produits rangés'],
    [[], [steaks, pizza], '2 produits sortis'],
    [[steaks], [pizza], '1 produit rangé, 1 sorti'],
  ])('résume %#', (entries, exits, text) => {
    expect(describeSettled(entries, exits)).toBe(text)
  })
})

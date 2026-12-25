import { describe, expect, it } from 'vitest'
import { draftsToStore, goesToFreezer, inStock, nameEntry, placeEntry, toSeenEntry } from '../../app/lib/photo'
import type { Freezer } from '../../shared/types/household'
import type { Item } from '../../shared/types/item'
import type { SeenProduct } from '../../shared/types/photo'

// Ce que Symfony rend après avoir interrogé Claude : ces réponses sont simulées.
const seen = (name: string | null, changes: Partial<SeenProduct> = {}): SeenProduct =>
  ({ name, description: 'Sachet blanc', quantity: 1, weight: null, category: 'other', freezable: true, ...changes })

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
const steaks = item('1', 'Steaks hachés', { category: 'meat', compartmentId: 'coffre', quantity: 4 })

describe('toSeenEntry', () => {
  it('garde le nom, la catégorie et la place que le foyer utilise déjà', () => {
    expect(toSeenEntry(seen('steak haché', { quantity: 2, weight: 500 }), stockOf(steaks)).draft)
      .toMatchObject({ name: 'Steaks hachés', category: 'meat', compartmentId: 'coffre', quantity: 2, weight: '500' })
  })

  it('devine la catégorie quand Claude dit « Autres »', () => {
    expect(toSeenEntry(seen('Haricots verts'), stockOf()).draft.category).toBe('vegetables')
  })

  it('va dans le tiroir choisi pour tout, puis revient à sa place', () => {
    const entry = toSeenEntry(seen('Steaks hachés'), stockOf(steaks), 'bas')
    expect(entry.draft.compartmentId).toBe('bas')
    expect(placeEntry(entry, '').draft.compartmentId).toBe('coffre')
  })
})

describe('nameEntry', () => {
  it('donne sa place et sa catégorie à un produit nommé à la main, sans toucher au texte', () => {
    const unknown = toSeenEntry(seen(null, { quantity: 2 }), stockOf(steaks))
    expect(unknown.draft.name).toBe('')
    const named = nameEntry(unknown, 'steak haché ', stockOf(steaks))
    expect(named.draft).toMatchObject({ itemId: unknown.draft.itemId, name: 'steak haché ', category: 'meat', compartmentId: 'coffre', quantity: 2 })
    expect(nameEntry(unknown, 'steak', stockOf(steaks), 'bas').draft.compartmentId).toBe('bas')
  })
})

describe('draftsToStore', () => {
  it('laisse de côté ce qui n’a pas de nom ou est à zéro', () => {
    const stock = stockOf(steaks)
    const none = toSeenEntry(seen('Frites'), stock)
    none.draft.quantity = 0
    const entries = [toSeenEntry(seen(null), stock), none, nameEntry(toSeenEntry(seen(null), stock), 'steak haché', stock)]
    expect(draftsToStore(entries, stock).map(({ name }) => name)).toEqual(['Steaks hachés'])
  })
})

describe('goesToFreezer', () => {
  it('suit Claude, sauf pour un produit déjà congelé par le foyer ou inconnu', () => {
    const milk = seen('Lait', { freezable: false })
    expect(goesToFreezer(milk, [])).toBe(false)
    expect(goesToFreezer(milk, [item('1', 'lait', { quantity: 0 })])).toBe(true)
    expect(goesToFreezer(seen(null, { freezable: false }), [])).toBe(true)
    expect(goesToFreezer(seen('Frites'), [])).toBe(true)
  })
})

it('compte ce qu’il reste du produit dans tous les tiroirs', () => {
  expect(inStock('steak haché', stockOf(steaks, item('2', 'Steaks hachés', { quantity: 2 })))).toBe(6)
})

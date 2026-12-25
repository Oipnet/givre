import { describe, expect, it } from 'vitest'
import { guessCategory } from '../../app/lib/categories'
import { BASE_PRODUCTS, describeProduct, placeName, readQuantity, suggestProducts, writtenProduct } from '../../app/lib/suggestions'
import type { Item } from '../../shared/types/item'

const freezers = [
  { id: 'cuisine', name: 'Cuisine', compartments: [{ id: 'c1', name: 'Tiroir 1 (haut)' }, { id: 'c2', name: 'Tiroir 2 (bas)' }] },
  { id: 'garage', name: 'Garage', compartments: [{ id: 'g1', name: 'Tiroir' }] },
]

let created = 0
const item = (name: string, compartmentId: string, quantity = 1, category = guessCategory(name)): Item => ({
  id: String(++created).padStart(4, '0'),
  compartmentId,
  name,
  category,
  frozenOn: '2026-12-24',
  bestBefore: '2027-03-24',
  bestBeforeManual: false,
  weight: null,
  addedBy: 'Camille',
  quantity,
  balance: quantity,
  photoId: null,
  barcode: null,
})

describe('describeProduct', () => {
  it('reprend la catégorie, l’emplacement et l’écriture du dernier article du même nom', () => {
    const items = [item('Épinards', 'c1', 0), item('Épinards', 'g1', 2, 'homemade'), item('Glace', 'c2')]

    expect(describeProduct('epinards', { items, freezers })).toEqual({ name: 'Épinards', category: 'homemade', compartmentId: 'g1', quantity: 2 })
  })

  it('range un nouveau produit avec ceux de sa catégorie', () => {
    const items = [item('Petits pois', 'g1'), item('Glace', 'c2')]

    expect(describeProduct('haricots verts', { items, freezers })).toEqual({ name: 'Haricots verts', category: 'vegetables', compartmentId: 'g1', quantity: 0 })
  })

  it('propose sinon le dernier tiroir utilisé, puis le premier', () => {
    expect(describeProduct('Pain', { items: [item('Petits pois', 'g1'), item('Glace', 'c2')], freezers }).compartmentId).toBe('c2')
    expect(describeProduct('Pain', { items: [], freezers }).compartmentId).toBe('c1')
    expect(describeProduct('Pain', { items: [], freezers: [] }).compartmentId).toBeUndefined()
  })

  it('oublie un tiroir retiré', () => {
    expect(describeProduct('Glace', { items: [item('Glace', 'parti')], freezers }).compartmentId).toBe('c1')
  })
})

describe('suggestProducts', () => {
  const names = (query: string, items: Item[] = []) => suggestProducts(query, { items, freezers }).map(({ name }) => name)

  it('cherche le début de chaque mot, sans accents ni majuscules', () => {
    expect(names('hari ver')).toEqual(['Haricots verts'])
    expect(names('EPIN')).toEqual(['Épinards'])
    expect(names('boeuf')).toEqual(['Bœuf à braiser', 'Bœuf bourguignon'])
  })

  it('montre d’abord les produits du foyer, même épuisés, une seule fois chacun', () => {
    const items = [item('Poulet de mamie', 'c1', 0), item('Poulet entier', 'c1'), item('poulet entier', 'c2')]

    expect(names('poulet', items)).toEqual(['poulet entier', 'Poulet de mamie', 'Blancs de poulet'])
  })

  it('montre d’abord les noms qui commencent par le texte', () => {
    expect(names('pou')).toEqual(['Poulet entier', 'Blancs de poulet', 'Cuisses de poulet'])
  })

  it('met en premier le nom écrit en entier', () => {
    expect(names('pain')[0]).toBe('Pain')
  })

  it('reprend les derniers produits quand rien n’est écrit', () => {
    expect(names('', [item('Lasagnes', 'c1'), item('Mangue', 'c1')]).slice(0, 2)).toEqual(['Mangue', 'Lasagnes'])
  })
})

describe('writtenProduct', () => {
  const stock = { items: [], freezers }

  it('propose le nom écrit quand aucune suggestion ne le porte', () => {
    expect(writtenProduct(' gâteau de Noël ', [], stock)?.name).toBe('Gâteau de Noël')
    expect(writtenProduct('epinards', suggestProducts('epinards', stock), stock)).toBeUndefined()
    expect(writtenProduct(' … ', [], stock)).toBeUndefined()
  })
})

describe('placeName', () => {
  it('nomme le congélateur et l’emplacement', () => {
    expect(placeName(freezers, 'g1')).toBe('Garage, Tiroir')
    expect(placeName(freezers, 'parti')).toBeUndefined()
  })
})

describe('BASE_PRODUCTS', () => {
  it('a une catégorie pour chaque produit, sauf trois', () => {
    expect(BASE_PRODUCTS.filter(name => guessCategory(name) === 'other')).toEqual(['Beurre', 'Fromage râpé', 'Glaçons'])
  })
})

describe('readQuantity', () => {
  it.each([
    ['6 steaks hachés', 'steaks hachés', 6],
    ['12 x Baguettes', 'Baguettes', 12],
    [' 3× pain', 'pain', 3],
    ['6 ', '', 6],
    ['steaks', 'steaks', 1],
    ['2 kg de viande', '2 kg de viande', 1],
    ['750 g de haricots', '750 g de haricots', 1],
    ['4 glaces', 'glaces', 4],
    ['2 gâteaux au chocolat', 'gâteaux au chocolat', 2],
    ['3 légumes', 'légumes', 3],
    ['6 clémentines', 'clémentines', 6],
    ['2 l. de bouillon', '2 l. de bouillon', 1],
    ['0 pain', '0 pain', 1],
    ['7up', '7up', 1],
    ['', '', 1],
  ])('lit « %s »', (text, name, quantity) => {
    expect(readQuantity(text)).toEqual({ name, quantity })
  })
})

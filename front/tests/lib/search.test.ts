import { describe, expect, it } from 'vitest'
import { askStock, availableFilters, isFilter } from '../../app/lib/search'
import type { KeptLine } from '../../app/lib/stock'
import { lineOf } from '../../app/lib/stock'
import type { Category } from '../../shared/types/category'
import type { Item } from '../../shared/types/item'

const NOW = '2026-12-24'
const item = (name: string, category: Category, bestBefore: string, quantity = 1): Item => ({
  id: name,
  compartmentId: 'haut',
  name,
  category,
  frozenOn: '2026-12-01',
  bestBefore,
  bestBeforeManual: false,
  weight: null,
  addedBy: null,
  quantity,
  balance: quantity,
})

const stock = [
  item('Poulet entier', 'poultry', '2027-08-01'),
  item('Bœuf haché', 'meat', '2027-03-01', 4),
  item('Blancs de poulet', 'poultry', '2026-12-30', 5),
  item('Nuggets de poulet', 'poultry', '2026-12-28', 0),
  item('Pavés de saumon', 'fish', '2026-12-20', 2),
  item('Croissants', 'bread', '2027-02-01', 6),
]
const ask = (query: string, filter: Parameters<typeof askStock>[2] = 'all', items = stock, kept?: KeptLine) => {
  const { found, answer } = askStock(items, query, filter, kept, NOW)
  return [found.map(({ name }) => name), answer.titre, answer.sousTitre]
}

describe('askStock', () => {
  it('additionne ce qu’il reste et met le plus urgent en premier, sans les articles à zéro', () => {
    expect(ask('poulet')).toEqual([['Blancs de poulet', 'Poulet entier'], 'Oui, il en reste 6', 'Le plus urgent est en premier.'])
  })

  it.each(['BŒUF', 'boeuf hache', 'bœufs', 'hach'])('trouve « Bœuf haché » avec « %s »', (query) => {
    expect(ask(query)[0]).toEqual(['Bœuf haché'])
  })

  it('trouve une catégorie écrite en entier, sans confondre le pain et les croissants', () => {
    expect(ask('poissons')[0]).toEqual(['Pavés de saumon'])
    expect(ask('pain')).toEqual([[], 'Non, il n’y en a plus', 'Vous pouvez l’ajouter ici.'])
  })

  it('garde la ligne d’un article qui vient de tomber à zéro, sans le compter', () => {
    const last = [item('Pain', 'bread', '2026-12-26', 0)]
    expect(ask('pain', 'all', last, lineOf(last, 'Pain'))).toEqual([['Pain'], 'Non, il n’y en a plus', 'Vous pouvez l’ajouter ici.'])
    expect(ask('poulet', 'all', stock, lineOf(stock, 'Nuggets de poulet')).slice(0, 2))
      .toEqual([['Nuggets de poulet', 'Blancs de poulet', 'Poulet entier'], 'Oui, il en reste 6'])
  })

  it('garde dans « À finir » la ligne dont le lot suivant n’est plus pressé, sans la compter', () => {
    const before = [item('Pain', 'bread', '2026-12-26'), { ...item('Pain', 'bread', '2027-02-01', 3), id: 'second' }]
    const after = before.map(lot => lot.id === 'Pain' ? { ...lot, quantity: 0, balance: 0 } : lot)
    expect(ask('pain', 'soon', after)[0]).toEqual([])
    expect(ask('pain', 'soon', after, lineOf(before, 'Pain')))
      .toEqual([['Pain'], 'Rien dans « À finir »', 'Il en reste 3 hors de ce filtre.'])
  })

  it('cumule les lots d’un même tiroir', () => {
    const { found } = askStock([item('Pain', 'bread', '2026-12-26'), { ...item('pains', 'bread', '2027-02-01', 3), id: 'second' }], 'pain', 'all', undefined, NOW)
    expect(found.map(({ quantity }) => quantity)).toEqual([4])
  })

  it('montre tout le stock sans texte, et compte ce qui presse', () => {
    expect(ask(' ')).toEqual([
      ['Pavés de saumon', 'Blancs de poulet', 'Croissants', 'Bœuf haché', 'Poulet entier'],
      'Tout le stock',
      '2 articles à finir en priorité.',
    ])
    expect(ask('', 'all', stock.slice(0, 2))[2]).toBe('Rien à finir en priorité.')
    expect(ask('', 'all', stock.slice(0, 3))[2]).toBe('1 article à finir en priorité.')
  })

  it('filtre par catégorie ou par « à finir », dépassé compris', () => {
    expect(ask('', 'poultry')).toEqual([['Blancs de poulet', 'Poulet entier'], 'Volaille', 'Le plus urgent est en premier.'])
    expect(ask('', 'soon')[0]).toEqual(['Pavés de saumon', 'Blancs de poulet'])
    expect(ask('poulet', 'soon').slice(0, 2)).toEqual([['Blancs de poulet'], 'Oui, il en reste 5'])
  })

  it('ne répond pas « non » quand le filtre cache le produit', () => {
    expect(ask('poulet', 'fish')).toEqual([[], 'Rien dans « Poisson »', 'Il en reste 6 hors de ce filtre.'])
    expect(ask('', 'herbs')).toEqual([[], 'Herbes', 'Rien pour le moment.'])
  })
})

describe('availableFilters', () => {
  it('propose les catégories en stock, et garde le filtre choisi', () => {
    expect(availableFilters(stock, 'all')).toEqual(['all', 'soon', 'meat', 'poultry', 'fish', 'bread'])
    expect(availableFilters([], 'herbs')).toEqual(['all', 'soon', 'herbs'])
  })
})

describe('isFilter', () => {
  it('refuse un filtre inconnu dans l’adresse', () => {
    expect(isFilter('soon')).toBe(true)
    expect(['toString', 'viande', undefined, ['meat']].some(isFilter)).toBe(false)
  })
})

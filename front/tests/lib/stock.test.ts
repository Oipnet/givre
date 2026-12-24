import { describe, expect, it } from 'vitest'
import { deadline, stockByCompartment } from '../../app/lib/stock'
import type { Item } from '../../shared/types/item'

describe('deadline', () => {
  it.each([
    ['2025-12-24', 'depasse', 'Dépassé de 365 j'],
    ['2026-12-23', 'depasse', 'Dépassé de 1 j'],
    ['2026-12-24', 'bientot', 'Dernier jour'],
    ['2026-12-25', 'bientot', 'Encore 1 j'],
    ['2027-01-07', 'bientot', 'Encore 14 j'],
    ['2027-01-08', 'bon', 'Jusqu’à janv. 2027'],
    ['2027-09-01', 'bon', 'Jusqu’à sept. 2027'],
  ])('le 24 décembre 2026, un article limité au %s est « %s »', (bestBefore, etat, texte) => {
    expect(deadline(bestBefore, '2026-12-24')).toEqual({ etat, texte })
  })

  it('compte des jours entiers au changement d’heure', () => {
    expect(deadline('2027-03-29', '2027-03-27').texte).toBe('Encore 2 j')
  })
})

describe('stockByCompartment', () => {
  const item = (name: string, compartmentId: string, bestBefore: string, quantity = 1): Item => ({
    id: name,
    compartmentId,
    name,
    category: 'other',
    frozenOn: '2026-12-01',
    bestBefore,
    bestBeforeManual: false,
    weight: null,
    addedBy: null,
    quantity,
    balance: quantity,
  })
  const names = (items: Item[]) =>
    Object.fromEntries([...stockByCompartment(items)].map(([id, content]) => [id, content.map(({ name }) => name)]))

  it('range chaque article dans son emplacement, le plus urgent en premier', () => {
    expect(names([
      item('Petits pois', 'bas', '2027-09-06'),
      item('Lasagnes', 'haut', '2027-01-03'),
      item('Soupe', 'bas', '2026-12-20'),
      item('Épinards', 'bas', '2027-09-06'),
    ])).toEqual({ haut: ['Lasagnes'], bas: ['Soupe', 'Épinards', 'Petits pois'] })
  })

  it('laisse de côté les articles à zéro', () => {
    expect(names([item('Lasagnes', 'haut', '2027-01-03', 0)])).toEqual({})
  })
})

import { describe, expect, it } from 'vitest'
import { countChecked, linesToCheck, planCount, reasonToCheck, weeklyChecks } from '../../app/lib/check'
import { lineOf } from '../../app/lib/stock'
import type { Item } from '../../shared/types/item'

const now = new Date()
const daysAgo = (days: number) => new Date(now.getTime() - days * 86_400_000).toISOString()

/** Un article touché il y a tant de jours. */
const item = (name: string, touched: number, changes: Partial<Item> = {}): Item => ({
  id: name,
  compartmentId: 'haut',
  name,
  category: 'other',
  frozenOn: '2026-01-01',
  bestBefore: '2099-01-01',
  bestBeforeManual: false,
  weight: null,
  addedBy: null,
  quantity: 1,
  balance: 1,
  photoId: null,
  barcode: null,
  checkedAt: null,
  movedAt: daysAgo(touched),
  ...changes,
})

const names = (items: Item[]) => linesToCheck(items, now).map(({ name }) => name)

describe('linesToCheck', () => {
  it('commence par ce que personne n’a touché depuis le plus longtemps', () => {
    expect(names([item('Pain', 3), item('Soupe', 90), item('Pois', 30)])).toEqual(['Soupe', 'Pois', 'Pain'])
  })

  it('le même jour, commence par le plus urgent', () => {
    expect(names([item('Pain', 3), item('Soupe', 3.2, { bestBefore: '2027-01-01' })])).toEqual(['Soupe', 'Pain'])
  })

  it('laisse de côté les produits épuisés', () => {
    expect(names([item('Pain', 3, { quantity: 0, balance: 0 })])).toEqual([])
  })

  it('ne redemande pas un produit vérifié cette semaine, et le remet en dernier la semaine suivante', () => {
    const items = [item('Soupe', 90, { checkedAt: daysAgo(3) }), item('Pain', 1)]
    expect(names(items)).toEqual(['Pain'])
    expect(names([item('Soupe', 90, { checkedAt: daysAgo(7) }), item('Pain', 1)])).toEqual(['Pain', 'Soupe'])
    expect(names([item('Soupe', 90, { checkedAt: daysAgo(30) }), item('Pain', 1)])).toEqual(['Soupe', 'Pain'])
  })

  it('juge un produit sur tous ses lots, même épuisés', () => {
    const old = item('Soupe', 90)
    expect(names([old, item('Soupes', 1, { quantity: 0, balance: 0 }), item('Pain', 5)])).toEqual(['Pain', 'Soupe'])
  })

  it('se contente de la date de congélation si le dernier mouvement manque', () => {
    expect(names([item('Pain', 60), item('Soupe', 0, { movedAt: undefined, checkedAt: undefined, frozenOn: '2020-01-01' })])).toEqual(['Soupe', 'Pain'])
  })
})

describe('weeklyChecks', () => {
  const stock = Array.from({ length: 8 }, (_, index) => item(`Produit ${index}`, 100 - index))

  it('en propose cinq', () => {
    expect(weeklyChecks(stock, now).map(({ name }) => name)).toEqual(['Produit 0', 'Produit 1', 'Produit 2', 'Produit 3', 'Produit 4'])
  })

  it('compte ceux que les autres ont vérifiés, même épuisés depuis', () => {
    const checked = stock.map((item, index) => index < 3 ? { ...item, checkedAt: daysAgo(1), quantity: index } : item)
    expect(countChecked(checked, now)).toBe(3)
    expect(weeklyChecks(checked, now).map(({ name }) => name)).toEqual(['Produit 3', 'Produit 4'])
  })

  it('compte une fois un produit en plusieurs lots', () => {
    expect(countChecked([item('Soupe', 9, { checkedAt: daysAgo(1) }), item('Soupes', 9, { checkedAt: daysAgo(1) })], now)).toBe(1)
  })
})

describe('reasonToCheck', () => {
  const reason = (stock: Item) => reasonToCheck(lineOf([stock], stock.id)!, [stock], now)

  it.each([
    [1, 'Pas touché depuis 1 jour'],
    [13, 'Pas touché depuis 13 jours'],
    [20, 'Pas touché depuis 2 semaines'],
    [61, 'Pas touché depuis 2 mois'],
    [155, 'Pas touché depuis 5 mois'],
    [800, 'Pas touché depuis 2 ans'],
  ])('après %i jours : « %s »', (days, text) => {
    expect(reason(item('Pain', days))).toBe(text)
  })

  it('dit quand il a été vérifié, si c’est plus récent', () => {
    expect(reason(item('Pain', 90, { checkedAt: daysAgo(30) }))).toBe('Vérifié il y a 4 semaines')
  })

  it('l’échéance passe d’abord si elle est proche ou dépassée, et reste pour un produit du jour', () => {
    expect(reason(item('Pain', 90, { bestBefore: '2020-01-01' }))).toMatch(/^Dépassé de/)
    expect(reason(item('Pain', 0))).toBe('Jusqu’à janv. 2099')
  })
})

describe('planCount', () => {
  const lots = [item('Soupe', 90, { quantity: 2, balance: 2, bestBefore: '2098-01-01' }), item('Soupes', 10, { quantity: 3, balance: 3 })]
  const plan = (counted: number) => planCount(lineOf(lots, 'Soupe')!, counted).map(({ itemId, quantity }) => [itemId, quantity])

  it('retire ce qui manque du lot le plus urgent d’abord', () => {
    expect(plan(4)).toEqual([['Soupe', -1]])
    expect(plan(1)).toEqual([['Soupe', -2], ['Soupes', -2]])
    expect(plan(0)).toEqual([['Soupe', -2], ['Soupes', -3]])
  })

  it('ajoute ce qu’il y a en plus, et ne corrige rien si le compte est bon', () => {
    expect(plan(7)).toEqual([['Soupe', 2]])
    expect(plan(5)).toEqual([])
  })
})

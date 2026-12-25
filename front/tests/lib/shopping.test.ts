import { describe, expect, it } from 'vitest'
import { replay, replayShopping } from '../../app/lib/replay'
import {
  basketFields, boughtLines, describeShopping, emptyLine, isListed, quantityFields, removedFields, renamedLines, shoppingRows, soldOut, toShoppingDraft, wantedLine,
} from '../../app/lib/shopping'
import type { Item } from '../../shared/types/item'
import type { ShoppingLine } from '../../shared/types/shopping'
import type { Change } from '../../shared/types/sync'

const NOON = '2026-12-24T12:00:00.000Z'
const LATER = '2026-12-24T13:00:00.000Z'

const item = (name: string, quantity: number, fields: Partial<Item> = {}): Item => ({
  id: `${name}-${fields.compartmentId ?? 'haut'}`, compartmentId: 'haut', name, category: 'other', frozenOn: '2026-12-01', bestBefore: '2027-06-01', bestBeforeManual: false,
  weight: null, addedBy: 'Camille', quantity, balance: quantity, photoId: null, barcode: null, movedAt: NOON, ...fields,
})
const line = (name: string, fields: Partial<ShoppingLine> = {}): ShoppingLine => ({ ...emptyLine(name), ...fields })
const shown = (items: Item[], lines: ShoppingLine[]) => shoppingRows(items, lines).map(({ name, quantity, note }) => [name, quantity, note])
const row = (items: Item[], lines: ShoppingLine[]) => shoppingRows(items, lines)[0]!

describe('shoppingRows', () => {
  it('compte ce qui manque sous le minimum, tous tiroirs confondus', () => {
    const items = [item('Steaks hachés', 3), item('Steak haché', 1, { compartmentId: 'bas' }), item('Pizza', 2)]
    expect(shown(items, [line('Steaks hachés', { minimum: 6 }), line('Pizza', { minimum: 2 })])).toEqual([['Steaks hachés', 2, 'Il en reste 4, minimum 6']])
  })

  it('montre d’abord ce qui passe sous son minimum, puis ce qu’on a ajouté', () => {
    const lines = [line('Lait', { quantity: 2 }), line('Frites', { quantity: 1 }), line('Crème', { quantity: 1, note: 'Pour : quiche' }), line('Épinards', { minimum: 1 })]
    expect(shown([item('Épinards', 0), item('Frites', 3)], lines))
      .toEqual([['Épinards', 1, 'Il n’y en a plus'], ['Lait', 2, ''], ['Frites', 1, 'Il en reste 3'], ['Crème', 1, 'Pour : quiche']])
  })

  it('laisse de côté un produit retiré, jusqu’à la sortie suivante', () => {
    const lines = [line('Pizza', { minimum: 3, dismissedAt: LATER })]
    expect(shown([item('Pizza', 1)], lines)).toEqual([])
    expect(shown([item('Pizza', 0, { movedAt: '2026-12-24T14:00:00Z' })], lines)).toEqual([['Pizza', 3, 'Il n’y en a plus']])
  })

  it('résume la liste', () => {
    const lines = [line('Lait', { quantity: 1 }), line('Sel', { quantity: 1, inBasket: true })]
    expect(describeShopping(shoppingRows([], lines))).toBe('1 à acheter, 1 dans le panier')
    expect(describeShopping(shoppingRows([], lines.slice(0, 1)))).toBe('1 à acheter')
    expect(describeShopping(shoppingRows([], lines.slice(1)))).toBe('Tout est dans le panier')
    expect(describeShopping([])).toBe('Rien à acheter')
  })
})

describe('le nombre à acheter', () => {
  const items = [item('Pizza', 1)]
  const lines = [line('Pizza', { minimum: 3 })]

  it('suit le stock, sauf si la personne en veut un autre', () => {
    expect(quantityFields(row(items, lines), 5)).toEqual({ quantity: 5 })
    expect(quantityFields(row(items, [line('Pizza', { minimum: 3, quantity: 5 })]), 2)).toEqual({ quantity: null })
  })

  it('ne bouge plus dans le panier, et suit de nouveau le stock une fois ressorti', () => {
    expect(basketFields(row(items, lines), true)).toEqual({ quantity: 2, inBasket: true })
    expect(basketFields(row(items, [line('Pizza', { minimum: 3, quantity: 2, inBasket: true })]), false)).toEqual({ quantity: null, inBasket: false })
  })

  it('se retire sans perdre le minimum', () => {
    expect(removedFields(lines[0]!, LATER)).toEqual({ quantity: null, inBasket: false, note: '', dismissedAt: LATER })
    expect(removedFields(line('Lait', { quantity: 1 }), LATER).dismissedAt).toBeNull()
  })
})

describe('wantedLine', () => {
  it('lit un nombre devant le nom', () => {
    expect(wantedLine('6 œufs', [])).toEqual({ name: 'Œufs', fields: { quantity: 6, inBasket: false, dismissedAt: null } })
    expect(wantedLine('2 kg de farine', [])).toMatchObject({ name: '2 kg de farine', fields: { quantity: 1 } })
    expect(wantedLine('  ', [])).toBeUndefined()
  })

  it('ne met pas deux fois le même produit', () => {
    const rows = shoppingRows([], [line('Œufs', { quantity: 6, inBasket: true })])
    expect(wantedLine('oeuf', rows)).toMatchObject({ name: 'Œufs', fields: { quantity: 6, inBasket: false } })
    expect(wantedLine('12 œufs', rows)).toMatchObject({ name: 'Œufs', fields: { quantity: 12 } })
  })
})

describe('soldOut', () => {
  const now = Date.parse(LATER)

  it('propose les produits épuisés depuis peu, le dernier sorti d’abord', () => {
    const items = [item('Crevettes', 0, { movedAt: '2026-12-20T12:00:00Z' }), item('Frites', 0), item('Pizza', 2), item('Vieux pain', 0, { movedAt: '2026-10-01T12:00:00Z' })]
    expect(soldOut(items, [], now)).toEqual(['Frites', 'Crevettes'])
  })

  it('ne propose ni un plat maison, ni ce qui est déjà sur la liste, ni ce qui a un minimum', () => {
    const items = [item('Soupe', 0, { category: 'homemade' }), item('Frites', 0), item('Pizza', 0)]
    expect(soldOut(items, [line('Frites', { quantity: 1 }), line('Pizza', { minimum: 1, dismissedAt: LATER })], now)).toEqual([])
  })
})

describe('ranger', () => {
  it('satisfait les lignes à acheter, même écrites autrement', () => {
    const lines = [line('Steaks hachés', { quantity: 2 }), line('Pizza', { minimum: 2 }), line('Lait', { quantity: 1 })]
    expect(boughtLines(lines, ['steak haché', 'Pizza']).map(({ name }) => name)).toEqual(['Steaks hachés'])
  })

  it('remet un produit connu à sa place habituelle', () => {
    const stock = { items: [item('Frites', 0, { compartmentId: 'bas', category: 'vegetables' })], freezers: [{ id: 'f', name: 'Cuisine', compartments: [{ id: 'haut', name: 'Haut' }, { id: 'bas', name: 'Bas' }] }] }
    expect(toShoppingDraft(row(stock.items, [line('frite', { quantity: 3 })]), stock)).toMatchObject({ name: 'Frites', compartmentId: 'bas', category: 'vegetables', quantity: 3 })
  })
})

describe('renamedLines', () => {
  const lines = [line('Frites', { minimum: 2 })]

  it('garde le minimum d’un produit renommé', () => {
    expect(renamedLines(lines, [], 'Frites', 'Frites fines')).toMatchObject([{ name: 'Frites fines', fields: { minimum: 2 } }, { name: 'Frites', fields: { minimum: 0 } }])
  })

  it('ne change rien si un autre lot garde l’ancien nom, ou si le nouveau a déjà sa ligne', () => {
    expect(renamedLines(lines, [item('Frite', 1)], 'Frites', 'Frites fines')).toEqual([])
    expect(renamedLines([...lines, line('Potatoes', { minimum: 1 })], [], 'Frites', 'Potatoes')).toEqual([])
    expect(renamedLines(lines, [], 'Frites', 'frite')).toEqual([])
  })
})

it('une sortie hors ligne sous le minimum met le produit sur la liste', () => {
  const exit: Change = { id: '1', at: LATER, kind: 'movement', movement: { id: '1', itemId: 'Pizza-haut', type: 'exit', quantity: -1, occurredAt: LATER, device: 'd' } }
  const minimum: Change = { id: '2', at: LATER, kind: 'shopping.update', key: 'pizza', name: 'Pizza', fields: { minimum: 2 } }
  const lines = replayShopping([], [minimum, exit])
  expect(isListed([item('Pizza', 2)], lines, 'Pizza')).toBe(false)
  expect(isListed(replay([item('Pizza', 2)], [minimum, exit]), lines, 'Pizza')).toBe(true)
})

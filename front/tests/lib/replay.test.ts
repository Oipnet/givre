import { describe, expect, it } from 'vitest'
import { latestMovements, replay } from '../../app/lib/replay'
import type { Item, Movement, NewItem, NewMovement } from '../../shared/types/item'
import type { Change } from '../../shared/types/sync'

const at = '2026-12-24T18:00:00.000Z'
const newItem = (id: string): NewItem =>
  ({ id, compartmentId: 'haut', name: id, category: 'other', frozenOn: '2026-12-24', bestBefore: '2027-03-24', bestBeforeManual: false, weight: null, barcode: null })
const item = (id: string, balance: number): Item =>
  ({ ...newItem(id), addedBy: 'Camille', quantity: Math.max(0, balance), balance, photoId: null })

const movement = (id: string, itemId: string, type: NewMovement['type'], quantity: number, occurredAt = at): Change =>
  ({ id, at, kind: 'movement', movement: { id, itemId, type, quantity, occurredAt, device: 'd' } })

const stock = (items: Item[]) => items.map(({ id, quantity, balance }) => [id, quantity, balance])

describe('replay', () => {
  it('additionne les mouvements en attente au stock du serveur, sans toucher les autres articles', () => {
    const server = [item('Steaks', 4), item('Soupe', 5)]
    expect(stock(replay(server, [movement('a', 'Steaks', 'exit', -1), movement('b', 'Steaks', 'exit', -1)])))
      .toEqual([['Steaks', 2, 2], ['Soupe', 5, 5]])
    expect(server[0]!.quantity).toBe(4)
  })

  it('garde la somme exacte sous zéro, comme le serveur', () => {
    const below = [movement('a', 'Steaks', 'exit', -3)]
    expect(stock(replay([item('Steaks', 2)], below))).toEqual([['Steaks', 0, -1]])
    expect(stock(replay([item('Steaks', 2)], [...below, movement('b', 'Steaks', 'correction', 3)]))).toEqual([['Steaks', 2, 2]])
  })

  it('montre un article ajouté hors ligne, puis modifié et sorti', () => {
    const [added] = replay([], [
      { id: 'a', at, kind: 'item.create', item: newItem('Lasagnes') },
      movement('b', 'Lasagnes', 'entry', 3),
      { id: 'c', at, kind: 'item.update', itemId: 'Lasagnes', fields: { name: 'Lasagnes maison' } },
      movement('d', 'Lasagnes', 'exit', -1),
    ], 'Arnaud')
    expect(added).toMatchObject({ name: 'Lasagnes maison', compartmentId: 'haut', quantity: 2, addedBy: 'Arnaud', photoId: null })
  })

  it('retient l’heure du dernier mouvement, dans tout ordre d’arrivée', () => {
    const [soup] = replay([{ ...item('Soupe', 4), movedAt: '2026-12-24T19:30:00+01:00' }], [
      movement('a', 'Soupe', 'exit', -1, '2026-12-24T19:00:00.000Z'),
      movement('b', 'Soupe', 'exit', -1, '2026-12-24T17:00:00.000Z'),
    ])
    expect(soup!.movedAt).toBe('2026-12-24T19:00:00.000Z')
  })

  it('ignore un changement sur un article inconnu', () => {
    expect(replay([], [movement('a', 'Perdu', 'exit', -1)])).toEqual([])
  })
})

describe('latestMovements', () => {
  const sent: Movement[] = [
    { id: '1', itemId: 'Soupe', type: 'entry', quantity: 2, occurredAt: '2026-12-24T17:00:00+00:00', author: 'Camille' },
    { id: '2', itemId: 'Steaks', type: 'entry', quantity: 4, occurredAt: '2026-12-24T19:00:00+00:00', author: 'Camille' },
  ]
  const waiting = [movement('3', 'Steaks', 'exit', -1)]

  it('mêle ceux du serveur et ceux de la file, le plus récent en premier', () => {
    const latest = latestMovements(sent, waiting, { firstName: 'Arnaud', limit: 50 })
    expect(latest.map(({ id, author }) => [id, author])).toEqual([['2', 'Camille'], ['3', 'Arnaud'], ['1', 'Camille']])
  })

  it('se limite à des articles et à un nombre', () => {
    expect(latestMovements(sent, waiting, { itemIds: ['Steaks'], limit: 50 }).map(({ id }) => id)).toEqual(['2', '3'])
    expect(latestMovements(sent, waiting, { limit: 1 }).map(({ id }) => id)).toEqual(['2'])
  })
})

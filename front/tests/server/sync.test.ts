import { expect, it } from 'vitest'
import { fromChange, toSyncResponse } from '../../server/utils/sync'
import type { Change } from '../../shared/types/sync'

const at = '2026-12-24T18:00:00.000Z'

it('remplace les identifiants d’un changement par des adresses', () => {
  const movement = { id: 'm1', type: 'exit', quantity: -1, occurredAt: at, device: 'd1' } as const
  const item = { id: 'i1', name: 'Pain', category: 'bread', frozenOn: '2026-12-24', bestBefore: '2027-03-24', bestBeforeManual: false, weight: null } as const

  expect(fromChange({ id: 'c1', at, kind: 'item.create', item: { ...item, compartmentId: 't1' } }))
    .toEqual({ id: 'c1', at, kind: 'item.create', item: { ...item, compartment: '/api/compartments/t1' } })
  expect(fromChange({ id: 'c2', at, kind: 'item.update', itemId: 'i1', fields: { compartmentId: 't2', weight: null } }))
    .toEqual({ id: 'c2', at, kind: 'item.update', item: '/api/items/i1', fields: { compartment: '/api/compartments/t2', weight: null } })
  expect(fromChange({ id: 'c3', at, kind: 'movement', movement: { ...movement, itemId: 'i1' } }))
    .toEqual({ id: 'c3', at, kind: 'movement', movement: { ...movement, item: '/api/items/i1' } })
})

it('laisse Symfony refuser un changement inconnu', () => {
  const change = { id: 'c1', at, kind: 'photo' } as unknown as Change
  expect(fromChange(change)).toEqual(change)
})

it('remplace les adresses de la réponse par des identifiants', () => {
  const movement = { id: 'm1', type: 'exit', quantity: -1, occurredAt: at, author: 'Camille' } as const
  const item = { id: 'i1', name: 'Pain', category: 'bread', frozenOn: '2026-12-24', bestBefore: '2027-03-24', bestBeforeManual: false, weight: null, addedBy: null, quantity: 1, balance: 1, photoId: null, barcode: null } as const
  const rest = { cursor: '12', reset: false, refused: [{ id: 'c1', message: 'Non.' }], adjusted: [], freezers: [] }

  expect(toSyncResponse({ ...rest, items: [{ ...item, compartment: '/api/compartments/t1' }], movements: [{ ...movement, item: '/api/items/i1', device: 'd1' }] }))
    .toEqual({ ...rest, items: [{ ...item, compartmentId: 't1' }], movements: [{ ...movement, itemId: 'i1' }] })
})

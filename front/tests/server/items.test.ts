import { expect, it } from 'vitest'
import { fromItem, toItem, toMovement } from '../../server/utils/items'

it('remplace l’adresse de l’emplacement par son identifiant', () => {
  const item = {
    id: '01a2a8e1-5c15-7045-ac0b-a2d5a4c991d7',
    name: 'Lasagnes',
    category: 'homemade',
    frozenOn: '2026-10-03',
    bestBefore: '2027-01-03',
    bestBeforeManual: false,
    weight: null,
    addedBy: 'Camille',
    quantity: 0,
    balance: -1,
    photoId: null,
    barcode: null,
  } as const

  expect(toItem({ ...item, compartment: '/api/compartments/01a2a8e1-5c15-7045-ac0b-a2d5a4c991d8' }))
    .toEqual({ ...item, compartmentId: '01a2a8e1-5c15-7045-ac0b-a2d5a4c991d8' })
})

it('n’envoie que les champs présents', () => {
  expect(fromItem({ name: 'Pain', compartmentId: 'c1' })).toEqual({ name: 'Pain', compartment: '/api/compartments/c1' })
  expect(fromItem({ weight: null })).toEqual({ weight: null })
})

it('désigne l’article d’un mouvement par son identifiant, sans montrer l’appareil', () => {
  const movement = { id: 'm1', type: 'exit', quantity: -1, occurredAt: '2026-12-24T12:10:00+01:00', author: 'Camille' } as const

  expect(toMovement({ ...movement, item: '/api/items/i1', device: 'd1' })).toEqual({ ...movement, itemId: 'i1' })
})

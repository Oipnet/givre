import { expect, it } from 'vitest'
import { fromItem } from '../../server/utils/items'

it('n’envoie que les champs présents', () => {
  expect(fromItem({ name: 'Pain', compartmentId: 'c1' })).toEqual({ name: 'Pain', compartment: '/api/compartments/c1' })
  expect(fromItem({ weight: null })).toEqual({ weight: null })
})

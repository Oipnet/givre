import { expect, it } from 'vitest'
import { longDate } from '../../app/lib/dates'

it('écrit une date en toutes lettres', () => {
  expect(longDate('2027-03-24')).toBe('24 mars 2027')
  expect(longDate('2027-01-01')).toBe('1er janvier 2027')
})

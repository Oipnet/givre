import { expect, it } from 'vitest'
import { uuidv7 } from '../../app/lib/uuid'

it('crée un UUID v7 qui commence par l’heure', () => {
  const id = uuidv7(Date.UTC(2026, 11, 24))

  expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  expect(parseInt(id.replace('-', '').slice(0, 12), 16)).toBe(Date.UTC(2026, 11, 24))
  expect(id < uuidv7(Date.UTC(2026, 11, 25))).toBe(true)
})

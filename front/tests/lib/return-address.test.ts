import { beforeEach, describe, expect, it } from 'vitest'
import { keepReturnAddress, takeReturnAddress } from '../../app/lib/return-address'

const MINUTE = 60_000

describe('l’adresse à rouvrir après la connexion', () => {
  let values: Map<string, string>
  const storage = {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
  beforeEach(() => {
    values = new Map()
  })

  it('ne sert qu’une fois', () => {
    keepReturnAddress(storage, '/e/ABC')

    expect(takeReturnAddress(storage)).toBe('/e/ABC')
    expect(takeReturnAddress(storage)).toBeUndefined()
  })

  it('est la dernière demandée', () => {
    keepReturnAddress(storage, '/e/ABC')
    keepReturnAddress(storage, '/')

    expect(takeReturnAddress(storage)).toBe('/')
  })

  it('dure plus longtemps que le lien reçu par email, mais pas jusqu’au lendemain', () => {
    keepReturnAddress(storage, '/e/ABC', 0)
    expect(takeReturnAddress(storage, 15 * MINUTE)).toBe('/e/ABC')

    keepReturnAddress(storage, '/e/ABC', 0)
    expect(takeReturnAddress(storage, 24 * 60 * MINUTE)).toBeUndefined()
  })
})

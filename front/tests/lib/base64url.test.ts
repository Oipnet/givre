import { describe, expect, it } from 'vitest'
import { toBase64Url } from '../../app/lib/base64url'

describe('toBase64Url', () => {
  it('écrit une clé comme le serveur l’attend', () => {
    expect(toBase64Url(new Uint8Array([4, 255, 239, 190]).buffer)).toBe('BP_vvg')
  })
})

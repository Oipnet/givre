import { inflateSync } from 'node:zlib'
import { describe, expect, it } from 'vitest'
import { writePdf } from '../../app/lib/pdf'

const bitmap = { width: 9, height: 2, bits: new Uint8Array([0xFF, 0x80, 0x00, 0x00]) }

async function read(...args: Parameters<typeof writePdf>) {
  const file = Buffer.from(await (await writePdf(...args)).arrayBuffer())
  const text = file.toString('latin1')
  const streams = [...text.matchAll(/\/Length (\d+) >>\nstream\n/g)].map(match =>
    inflateSync(file.subarray(match.index + match[0].length, match.index + match[0].length + Number(match[1]))))
  return { text, streams }
}

describe('writePdf', () => {
  it('garde les dimensions, et demande de ne rien réduire', async () => {
    const { text, streams } = await read([{ width: 210, height: 297, images: [{ x: 25.4, y: 25.4, width: 50.8, height: 25.4, bitmap }] }])
    expect(text).toContain('/MediaBox [0 0 595.276 841.890]')
    expect(text).toContain('/PrintScaling /None')
    expect([...streams[0]!]).toEqual([...bitmap.bits])
    // Un pouce vaut 72 points, et la page se compte depuis le bas.
    expect(streams[1]!.toString()).toContain('q 144.000 0 0 72.000 72.000 697.890 cm')
  })

  it('dit où commence chaque objet', async () => {
    const page = { width: 62, height: 40, images: [{ x: 0, y: 0, width: 62, height: 40, bitmap }], outlines: [{ x: 3, y: 3, width: 56, height: 34 }] }
    const { text } = await read([page, page])
    const offsets = [...text.matchAll(/^(\d{10}) 00000 n /gm)].map(([, offset]) => Number(offset))
    expect(offsets).toHaveLength(8)
    for (const [index, offset] of offsets.entries()) expect(text.slice(offset).startsWith(`${index + 1} 0 obj`)).toBe(true)
    expect(text.slice(Number(/startxref\n(\d+)/.exec(text)![1])).startsWith('xref')).toBe(true)
  })
})

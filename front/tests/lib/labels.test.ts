import { describe, expect, it } from 'vitest'
import { DEFAULT_FORMATS, SHEET_PRESETS, sheetPadding, THERMAL_PRESETS } from '../../app/lib/label-formats'
import type { LabelLayout } from '../../app/lib/labels'
import { labelAddress, labelsOf, layoutLabel, readLabelAddress, shortCode } from '../../app/lib/labels'
import { uuidv7 } from '../../app/lib/uuid'
import type { Item } from '../../shared/types/item'

const id = '01a2a8e1-5c15-7045-ac0b-a2d5a4c991d7'
const origin = 'https://givre.example'
const item = (fields: Partial<Item> = {}): Item => ({
  id, compartmentId: 'haut', name: 'Lasagnes', category: 'homemade', frozenOn: '2026-10-03', bestBefore: '2027-01-03', bestBeforeManual: false,
  weight: null, addedBy: 'Camille', quantity: 2, balance: 2, photoId: null, ...fields,
})
const label = (name = 'Lasagnes') => labelsOf(item({ name }), { onePerPortion: false, origin })[0]!

/** Comme Lexend, dont une lettre fait un peu plus d'une demi-hauteur. */
const measure = (text: string, bold: boolean) => text.length * (bold ? 0.6 : 0.56)

function expectInside({ width, height, texts, qr }: LabelLayout) {
  for (const { text, x, y, size, bold, centered } of texts) {
    const length = measure(text, bold) * size
    const left = centered ? x - length / 2 : x
    expect(left).toBeGreaterThanOrEqual(0)
    expect(left + length).toBeLessThanOrEqual(width + 1e-6)
    expect(y - size).toBeGreaterThanOrEqual(-size / 2)
    expect(y).toBeLessThanOrEqual(height)
  }
  if (qr) expect(Math.min(qr.x, qr.y, width - qr.x - qr.size, height - qr.y - qr.size)).toBeGreaterThanOrEqual(0)
}

describe('adresse du QR code', () => {
  it('se relit, quel que soit le domaine', () => {
    for (const itemId of [id, uuidv7(), '00000000-0000-7000-8000-000000000000', 'ffffffff-ffff-ffff-ffff-ffffffffffff']) {
      expect(readLabelAddress(labelAddress(itemId, origin))).toBe(itemId)
      expect(readLabelAddress(labelAddress(itemId, 'http://localhost:8080').toLowerCase())).toBe(itemId)
    }
  })

  it('n’a que des caractères du mode compact des QR codes', () => {
    expect(labelAddress(id, origin)).toMatch(/^HTTPS:\/\/GIVRE\.EXAMPLE\/E\/[0-9A-Z]{26}$/)
  })

  it('ignore un autre QR code', () => {
    for (const address of ['', 'https://givre.example/produits/1', 'WIFI:S:maison;;', `${origin}/E/ZZZZZZZZZZZZZZZZZZZZZZZZZZ`]) {
      expect(readLabelAddress(address)).toBeUndefined()
    }
  })

  it('finit par l’identifiant court', () => {
    expect(shortCode(id)).toHaveLength(4)
    expect(labelAddress(id, origin).endsWith(shortCode(id))).toBe(true)
  })
})

describe('labelsOf', () => {
  it('fait une étiquette par portion, ou une seule', () => {
    const portions = (quantity: number, onePerPortion: boolean) => labelsOf(item({ quantity }), { onePerPortion, origin }).map(({ portion }) => portion)
    expect(portions(3, true)).toEqual(['Portion 1 sur 3', 'Portion 2 sur 3', 'Portion 3 sur 3'])
    expect(portions(3, false)).toEqual(['3 portions'])
    expect(portions(1, true)).toEqual(['1 portion'])
  })
})

describe('layoutLabel', () => {
  const sizes = [
    ...SHEET_PRESETS.map(({ name, format }) => ({ name, box: { width: format.width, height: format.height, padding: sheetPadding(format) } })),
    ...THERMAL_PRESETS.map(({ name, format }) => ({ name, box: format })),
    { name: 'en hauteur, 40 × 60', box: { width: 40, height: 60, padding: 2 } },
  ]

  it.each(sizes)('$name : tout tient, avec un QR code lisible', ({ box }) => {
    for (const name of ['Lasagnes', 'Gratin de courgettes et pommes de terre au fromage de chèvre', 'Anticonstitutionnellement'.repeat(4)]) {
      const layout = layoutLabel(label(name), box, measure)
      expectInside(layout)
      expect(layout.qr!.size / layout.qr!.modules.length).toBeGreaterThanOrEqual(0.4)
      expect(layout.texts.map(({ text }) => text).join(' ')).toMatch(/2 portions Congelé (le )?03\/10\/2026 À finir (le )?03\/01\/2027/)
    }
  })

  it('écrit plus gros sur une étiquette plus grande', () => {
    const nameSize = (width: number, height: number) => layoutLabel(label(), { width, height, padding: 2 }, measure).texts[0]!.size
    expect(nameSize(100, 50)).toBeGreaterThan(nameSize(40, 30))
  })

  it('se passe de QR code quand il serait illisible', () => {
    const layout = layoutLabel(label(), { width: 38, height: 14, padding: 1 }, measure)
    expect(layout.qr).toBeUndefined()
    expect(layout.texts[0]!.text).toBe('Lasagnes')
    expectInside(layout)
  })

  it('garde le nom et les dates l’un au-dessus de l’autre', () => {
    const { texts } = layoutLabel(label('Un nom vraiment très long '.repeat(5).trim()), { ...DEFAULT_FORMATS.thermal }, measure)
    const lines = texts.filter(({ centered }) => !centered)
    for (const [index, line] of lines.entries()) if (index) expect(line.y - lines[index - 1]!.y).toBeGreaterThan(line.size * 0.9)
  })
})

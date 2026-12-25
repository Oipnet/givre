import { describe, expect, it } from 'vitest'
import { DEFAULT_FORMATS, formatTexts, placeOnSheets, readFormat, SHEET_PRESETS, sheetCells, sheetProblem, THERMAL_PRESETS } from '../../app/lib/label-formats'

const { sheet } = DEFAULT_FORMATS

describe('sheetCells', () => {
  it('place les 21 étiquettes, de gauche à droite puis de haut en bas', () => {
    const cells = sheetCells(sheet)
    expect(cells).toHaveLength(21)
    expect(cells[0]).toEqual({ x: 7.25, y: 15.15, width: 63.5, height: 38.1 })
    expect(cells[1]!.x).toBeCloseTo(73.25)
    expect(cells[3]).toMatchObject({ x: 7.25 })
    expect(cells[3]!.y).toBeCloseTo(53.25)
    // Les marges de droite et du bas sont égales à celles de gauche et du haut.
    expect(210 - cells[20]!.x - cells[20]!.width).toBeCloseTo(7.25)
    expect(297 - cells[20]!.y - cells[20]!.height).toBeCloseTo(15.15)
  })

  it('compte l’espace entre les rangées', () => {
    expect(sheetCells({ ...sheet, rows: 2, gapY: 4 })[3]!.y).toBeCloseTo(15.15 + 38.1 + 4)
  })
})

describe('placeOnSheets', () => {
  const cells = sheetCells(sheet)

  it('commence à la première case libre, et continue au début d’une autre feuille', () => {
    expect(placeOnSheets(sheet, 2, 4)).toEqual([[cells[4], cells[5]]])
    expect(placeOnSheets(sheet, 24, 20)).toEqual([[cells[20]], cells, [cells[0], cells[1]]])
  })
})

describe('sheetProblem', () => {
  it.each(SHEET_PRESETS)('$name tient sur la feuille', ({ format }) => {
    expect(sheetProblem(format)).toBeUndefined()
  })

  it('dit de combien ça dépasse, et dans quel sens', () => {
    expect(sheetProblem({ ...sheet, marginLeft: 20 })).toContain('5,5 mm en largeur.')
    expect(sheetProblem({ ...sheet, rows: 8 })).toContain('23 mm en hauteur.')
    expect(sheetProblem({ ...sheet, columns: 4, gapY: 10 })).toMatch(/en largeur et .* en hauteur/)
  })

  it('accepte une planche qui va jusqu’au bord', () => {
    expect(sheetProblem({ columns: 3, rows: 8, width: 70, height: 37.125, marginTop: 0, marginLeft: 0, gapX: 0, gapY: 0 })).toBeUndefined()
  })
})

describe('readFormat', () => {
  it('relit ce qu’il a écrit, avec des virgules', () => {
    const texts = formatTexts<'sheet'>(sheet)
    expect(texts.width).toBe('63,5')
    expect(readFormat('sheet', texts)).toEqual({ format: sheet, errors: {} })
    for (const { format } of THERMAL_PRESETS) expect(readFormat('thermal', formatTexts<'thermal'>(format)).format).toEqual(format)
  })

  it('signale chaque champ incorrect', () => {
    const { format, errors } = readFormat('sheet', { ...formatTexts<'sheet'>(sheet), columns: '2,5', rows: '0', width: '', height: 'x', gapX: '-1' })
    expect(format).toBeUndefined()
    expect(errors).toEqual({
      columns: 'Écrivez un nombre entier.',
      rows: 'Entre 1 et 40.',
      width: 'Écrivez un nombre, comme 38,1.',
      height: 'Écrivez un nombre, comme 38,1.',
      gapX: 'Écrivez un nombre, comme 38,1.',
    })
  })

  it('refuse une marge intérieure qui mange l’étiquette', () => {
    expect(readFormat('thermal', { width: '40', height: '30', padding: '14' }).problem).toBeDefined()
  })
})

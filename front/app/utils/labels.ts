import type { Bitmap } from '~/lib/pdf'
import type { LabelLayout, Measure } from '~/lib/labels'

const FONT = '"Lexend Variable"'
const fontOf = (size: number, bold: boolean) => `${bold ? 700 : 400} ${size}px ${FONT}, sans-serif`

/** Attend la police : sans elle, les largeurs mesurées seraient fausses. `text` choisit les alphabets à charger. */
export const loadLabelFont = (text: string) => Promise.all([400, 700].map(weight => document.fonts.load(`${weight} 20px ${FONT}`, text)))

export function createMeasure(): Measure {
  const context = document.createElement('canvas').getContext('2d')!
  return (text, bold) => {
    context.font = fontOf(100, bold)
    return context.measureText(text).width / 100
  }
}

/** Dessine une étiquette, en noir sur blanc. `scale` : nombre de points par millimètre. */
export function drawLabel(canvas: HTMLCanvasElement, { width, height, texts, qr }: LabelLayout, scale: number) {
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#000'

  for (const { text, x, y, size, bold, centered } of texts) {
    context.font = fontOf(size * scale, bold)
    context.textAlign = centered ? 'center' : 'left'
    context.fillText(text, x * scale, y * scale)
  }
  if (!qr) return
  const side = qr.size / qr.modules.length * scale
  const edge = (start: number, index: number) => Math.round(start * scale + index * side)
  for (const [row, modules] of qr.modules.entries()) {
    for (const [column, dark] of modules.entries()) {
      // Chaque carré commence où finit le précédent : ni trait blanc, ni chevauchement.
      const left = edge(qr.x, column)
      const top = edge(qr.y, row)
      if (dark) context.fillRect(left, top, edge(qr.x, column + 1) - left, edge(qr.y, row + 1) - top)
    }
  }
}

/** 600 points par pouce, la finesse d'une imprimante laser. */
const PRINT_SCALE = 600 / 25.4
/** Safari sur iPhone refuse un dessin de plus de 16 millions de points. */
const MAX_PIXELS = 16_000_000

/** L'étiquette en noir et blanc, sans gris : une imprimante thermique les rendrait flous. */
export function printLabel(layout: LabelLayout): Bitmap {
  const canvas = document.createElement('canvas')
  drawLabel(canvas, layout, Math.min(PRINT_SCALE, Math.sqrt(MAX_PIXELS / (layout.width * layout.height))))
  const { width, height } = canvas
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, width, height)
  const stride = Math.ceil(width / 8)
  const bits = new Uint8Array(stride * height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4]! > 127) bits[y * stride + (x >> 3)]! |= 0x80 >> (x & 7)
    }
  }
  return { width, height, bits }
}

const OUTPUT_KEY = 'givre-etiquettes'

/** La dernière sortie choisie sur cet appareil : l'imprimante d'une personne n'est pas celle d'une autre. */
export const labelOutput = (): LabelOutput => localStorage.getItem(OUTPUT_KEY) === 'thermal' ? 'thermal' : 'sheet'

export const saveLabelOutput = (output: LabelOutput) => localStorage.setItem(OUTPUT_KEY, output)

/** La fiche du lot dont on vient de scanner l'étiquette. */
export const labelledProduct = (itemId: string) => ({ path: `/produits/${itemId}`, query: { etiquette: null } })

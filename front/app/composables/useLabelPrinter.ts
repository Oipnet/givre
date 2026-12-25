import type { Box } from '~/lib/label-formats'
import { A4, formatNumber, placeOnSheets, sheetCells, sheetPadding } from '~/lib/label-formats'
import type { Label, LabelLayout } from '~/lib/labels'
import { layoutLabel } from '~/lib/labels'
import type { PdfPage } from '~/lib/pdf'
import { writePdf } from '~/lib/pdf'

/** Met en page les étiquettes et les imprime, sans réseau. */
export function useLabelPrinter() {
  const measure = createMeasure()
  /** Change quand la police arrive : les mises en page se refont. */
  const fonts = ref(0)

  /** Charge la police des textes à écrire. */
  async function prepare(text = '') {
    await loadLabelFont(`${text}0123456789…`)
    fonts.value++
  }

  const boxOf = ({ output, format }: LabelFormat) => output === 'sheet'
    ? { width: format.width, height: format.height, padding: sheetPadding(format) }
    : format

  /** Une étiquette telle qu'elle sera imprimée. */
  function layout(label: Label, format: LabelFormat): LabelLayout {
    void fonts.value
    return layoutLabel(label, boxOf(format), measure)
  }

  /** `first` : première case libre de la planche, comptée depuis 0. */
  async function print(labels: readonly Label[], { output, format }: LabelFormat, first: number) {
    await prepare(labels[0]?.name)
    const images = labels.map(label => ({ bitmap: printLabel(layout(label, { output, format } as LabelFormat)) }))
    if (output === 'thermal') {
      const { width, height } = format
      return deliver(images.map(image => ({ width, height, images: [{ ...image, x: 0, y: 0, width, height }] })))
    }
    let printed = 0
    return deliver(placeOnSheets(format, labels.length, first)
      .map(cells => ({ ...A4, images: cells.map(cell => ({ ...images[printed++]!, ...cell })) })))
  }

  /** Une page à poser contre une vraie planche : les contours seuls, et un cadre pour vérifier que l'échelle est juste. */
  async function printTest({ output, format }: LabelFormat) {
    await prepare()
    if (output === 'thermal') {
      const { width, height, padding } = format
      const frame = { x: padding, y: padding, width: width - 2 * padding, height: height - 2 * padding }
      return deliver([{ width, height, images: [caption(`${formatNumber(frame.width)} × ${formatNumber(frame.height)} mm`, frame)], outlines: [frame] }])
    }
    const ruler = { x: (A4.width - 100) / 2, y: (A4.height - 14) / 2, width: 100, height: 14 }
    return deliver([{ ...A4, outlines: [...sheetCells(format), ruler], images: [caption('Ce cadre mesure 100 mm de large.', ruler)] }])
  }

  /** Un texte centré dans un cadre, sans en recouvrir le trait. */
  function caption(text: string, frame: Box) {
    const box = { x: frame.x + 0.5, y: frame.y + 0.5, width: frame.width - 1, height: frame.height - 1 }
    const size = Math.min(4, box.height / 2, box.width * 0.9 / measure(text, false))
    const texts = [{ text, x: box.width / 2, y: box.height / 2 + size * 0.35, size, bold: false, centered: true }]
    return { ...box, bitmap: printLabel({ width: box.width, height: box.height, texts }) }
  }

  return { prepare, layout, print, printTest }
}

/**
 * Sur téléphone, le menu de partage propose l'imprimante, ou l'appli d'une imprimante thermique.
 * Ailleurs, le PDF s'ouvre dans un onglet, d'où on l'imprime.
 */
async function deliver(pages: PdfPage[]) {
  const file = new File([await writePdf(pages)], 'etiquettes.pdf', { type: 'application/pdf' })
  if (isTouchDevice() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] })
    }
    catch (error) {
      // Le menu a été refermé sans rien choisir.
      if (!(error instanceof DOMException && error.name === 'AbortError')) throw error
    }
    return
  }
  const url = URL.createObjectURL(file)
  if (!window.open(url, '_blank')) {
    const link = document.createElement('a')
    link.href = url
    link.download = file.name
    link.click()
  }
}

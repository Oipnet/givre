import type { Box } from './label-formats'

/** Une image en noir et blanc : un bit par point, 1 pour le blanc, chaque ligne complétée à l'octet. */
export interface Bitmap {
  width: number
  height: number
  bits: Uint8Array<ArrayBuffer>
}

/** Une page. Les mesures sont en millimètres, depuis le coin en haut à gauche. */
export interface PdfPage {
  width: number
  height: number
  images: (Box & { bitmap: Bitmap })[]
  /** Des contours, au trait fin. */
  outlines?: Box[]
}

const POINTS_PER_MM = 72 / 25.4
const points = (mm: number) => (mm * POINTS_PER_MM).toFixed(3)

/**
 * Écrit un PDF. C'est le seul format dont un navigateur garantit les dimensions à l'impression, sur iPhone compris.
 * Il demande à l'imprimante de ne rien réduire (`PrintScaling`).
 */
export async function writePdf(pages: readonly PdfPage[]): Promise<Blob> {
  const objects: Uint8Array<ArrayBuffer>[] = []
  const add = (...parts: (string | Uint8Array)[]) => objects.push(join(parts))
  const stream = async (dictionary: string, content: Uint8Array<ArrayBuffer>) => {
    const data = await deflate(content)
    return add(`<< ${dictionary} /Filter /FlateDecode /Length ${data.length} >>\nstream\n`, data, '\nendstream')
  }

  // Les objets 1 et 2 sont écrits à la fin, quand les pages sont connues.
  objects.push(new Uint8Array(), new Uint8Array())
  const pageNumbers: number[] = []
  for (const { width, height, images, outlines = [] } of pages) {
    // Un PDF compte depuis le bas de la page.
    const place = (box: Box) => ({ x: points(box.x), y: points(height - box.y - box.height), width: points(box.width), height: points(box.height) })
    const names: string[] = []
    const drawing = ['0.5 w']
    for (const { bitmap, ...box } of images) {
      const number = await stream(`/Type /XObject /Subtype /Image /Width ${bitmap.width} /Height ${bitmap.height} /ColorSpace /DeviceGray /BitsPerComponent 1`, bitmap.bits)
      names.push(`/I${number} ${number} 0 R`)
      const at = place(box)
      drawing.push(`q ${at.width} 0 0 ${at.height} ${at.x} ${at.y} cm /I${number} Do Q`)
    }
    for (const box of outlines) {
      const at = place(box)
      drawing.push(`${at.x} ${at.y} ${at.width} ${at.height} re S`)
    }
    const content = await stream('', bytes(drawing.join('\n')))
    pageNumbers.push(add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${points(width)} ${points(height)}] /Contents ${content} 0 R /Resources << /XObject << ${names.join(' ')} >> >> >>`))
  }
  objects[0] = bytes('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /PrintScaling /None >> >>')
  objects[1] = bytes(`<< /Type /Pages /Count ${pages.length} /Kids [${pageNumbers.map(number => `${number} 0 R`).join(' ')}] >>`)

  const parts = [bytes('%PDF-1.6\n')]
  const offsets: number[] = []
  let length = parts[0]!.length
  for (const [index, object] of objects.entries()) {
    offsets.push(length)
    const part = join([`${index + 1} 0 obj\n`, object, '\nendobj\n'])
    parts.push(part)
    length += part.length
  }
  const table = offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')
  parts.push(bytes(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${table}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${length}\n%%EOF\n`))
  return new Blob(parts, { type: 'application/pdf' })
}

const bytes = (text: string) => new TextEncoder().encode(text)

function join(parts: readonly (string | Uint8Array)[]): Uint8Array<ArrayBuffer> {
  const chunks = parts.map(part => typeof part === 'string' ? bytes(part) : part)
  const joined = new Uint8Array(chunks.reduce((total, { length }) => total + length, 0))
  let offset = 0
  for (const chunk of chunks) {
    joined.set(chunk, offset)
    offset += chunk.length
  }
  return joined
}

async function deflate(content: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  return new Uint8Array(await new Response(new Blob([content]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer())
}

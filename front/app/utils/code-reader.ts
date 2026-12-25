import type { ReadInputBarcodeFormat } from 'zxing-wasm/reader'

/** Ce que Givre sait lire. Les noms sont ceux de BarcodeDetector. */
export type CodeFormat = 'ean_13' | 'ean_8' | 'upc_a' | 'qr_code'

export interface ReadCode {
  text: string
  format: CodeFormat
}

/** Cherche les codes d'une image. Un emballage porte souvent un QR code publicitaire à côté de son code-barres. */
export type CodeReader = (image: HTMLVideoElement | ImageBitmap) => Promise<ReadCode[]>

/** Absent des types de TypeScript : tous les navigateurs ne l'ont pas. */
interface NativeDetector {
  detect: (image: CanvasImageSource) => Promise<{ rawValue: string, format: string }[]>
}
interface NativeDetectorClass {
  new (options: { formats: readonly CodeFormat[] }): NativeDetector
  getSupportedFormats: () => Promise<string[]>
}

const ZXING_FORMATS: Record<CodeFormat, ReadInputBarcodeFormat> = {
  ean_13: 'EAN13',
  ean_8: 'EAN8',
  upc_a: 'UPCA',
  qr_code: 'QRCode',
}

/** Une photo de téléphone est réduite : au-delà, la lecture est lente sans être meilleure. */
const MAX_SIZE = 1920

/** Le lecteur du navigateur quand il connaît ces formats, sinon ZXing : Safari n'en a pas. */
export async function createCodeReader(formats: readonly CodeFormat[]): Promise<CodeReader> {
  const native = await createNativeDetector(formats)
  let reader: CodeReader | undefined
  if (!native) return createZxingReader(formats)

  return async (image) => {
    if (reader) return reader(image)
    try {
      const codes = await native.detect(image)
      return codes.map(({ rawValue, format }) => ({ text: rawValue, format: format as CodeFormat }))
    }
    catch {
      // Sur Android, le lecteur vient des services Google, qui peuvent manquer.
      reader = await createZxingReader(formats)
      return reader(image)
    }
  }
}

async function createNativeDetector(formats: readonly CodeFormat[]): Promise<NativeDetector | undefined> {
  const Detector = (globalThis as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector
  try {
    const supported = await Detector?.getSupportedFormats() ?? []
    return Detector && formats.every(format => supported.includes(format)) ? new Detector({ formats }) : undefined
  }
  catch {
    return undefined
  }
}

async function createZxingReader(formats: readonly CodeFormat[]): Promise<CodeReader> {
  const [{ prepareZXingModule, readBarcodes }, { default: wasm }] = await Promise.all([
    import('zxing-wasm/reader'),
    import('zxing-wasm/reader/zxing_reader.wasm?url'),
  ])
  // Sans cela, ZXing se télécharge depuis un CDN : ni hors ligne, ni discret.
  await prepareZXingModule({ overrides: { locateFile: () => wasm }, fireImmediately: true })

  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  const names = new Map(formats.map(format => [ZXING_FORMATS[format] as string, format]))

  return async (image) => {
    const [width, height] = image instanceof HTMLVideoElement ? [image.videoWidth, image.videoHeight] : [image.width, image.height]
    if (!width || !height) return []
    const scale = Math.min(1, MAX_SIZE / Math.max(width, height))
    canvas.width = Math.round(width * scale)
    canvas.height = Math.round(height * scale)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    const codes = await readBarcodes(context.getImageData(0, 0, canvas.width, canvas.height), { formats: [...names.keys()] as ReadInputBarcodeFormat[] })
    return codes.flatMap(({ text, format: name }) => {
      const format = names.get(name)
      return format ? [{ text, format }] : []
    })
  }
}

import type { Page } from '@playwright/test'
import { encode } from 'uqr'

interface Codes {
  barcode?: string
  /** Les carrés d'un QR code. */
  qr?: boolean[][]
}

/** Dessine un code EAN-13, un QR code, ou les deux, et rend l'image en PNG. S'exécute dans la page. */
export function drawCodes({ barcode, qr }: Codes) {
  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 480
  const context = canvas.getContext('2d')!
  context.fillStyle = 'white'
  context.fillRect(0, 0, 640, 480)
  context.fillStyle = 'black'

  if (barcode) {
    const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
    const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
    const invert = (bits: string) => bits.replace(/./g, bit => bit === '0' ? '1' : '0')
    const reverse = (bits: string) => [...bits].reverse().join('')
    const digits = [...barcode].map(Number)
    const left = digits.slice(1, 7).map((digit, index) => PARITY[digits[0]!]![index] === 'L' ? L[digit]! : reverse(invert(L[digit]!)))
    const right = digits.slice(7).map(digit => invert(L[digit]!))
    const bits = `101${left.join('')}01010${right.join('')}101`
    for (const [index, bit] of [...bits].entries()) if (bit === '1') context.fillRect(130 + index * 4, 30, 4, 180)
  }
  if (qr) {
    const side = Math.floor(200 / qr.length)
    for (const [y, row] of qr.entries()) {
      for (const [x, dark] of row.entries()) if (dark) context.fillRect(220 + x * side, 250 + y * side, side, side)
    }
  }
  return canvas.toDataURL()
}

/** Remplace la caméra par l'image visée avec `aim()`, relue à chaque ouverture du scanner. Sans elle, l'accès est refusé. */
export function setCamera(page: Page) {
  return page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const url = localStorage.getItem('image-visée')
      if (!url) throw new DOMException('Refusé', 'NotAllowedError')
      const image = new Image()
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      // Une image fixe n'envoie rien dans le flux : il faut la redessiner.
      setInterval(() => canvas.getContext('2d')!.drawImage(image, 0, 0), 50)
      return canvas.captureStream()
    }
  })
}

/** Place des codes devant la caméra. */
export async function aim(page: Page, barcode?: string, qrText?: string) {
  const url = await page.evaluate(drawCodes, { barcode, qr: qrText ? encode(qrText, { border: 0 }).data : undefined })
  await page.evaluate(url => localStorage.setItem('image-visée', url), url)
}

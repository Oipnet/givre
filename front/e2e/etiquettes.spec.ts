import type { Page } from '@playwright/test'
import { inflateSync } from 'node:zlib'
import { expect, test } from '@playwright/test'
import { countWaiting, openWith } from './helpers'

/** Garde les PDF produits, au lieu de les ouvrir. */
async function catchPdf(page: Page) {
  await page.addInitScript(() => {
    const shown = window as unknown as { pdf?: Promise<string> }
    navigator.canShare = () => false
    URL.createObjectURL = (blob) => {
      shown.pdf = new Response(blob as Blob).arrayBuffer().then(buffer => Array.from(new Uint8Array(buffer), byte => String.fromCharCode(byte)).join(''))
      return 'about:blank'
    }
  })
}

/** Les pages du dernier PDF, et la place des images de chacune, en millimètres. */
async function readPdf(page: Page) {
  await page.waitForFunction(() => 'pdf' in window)
  const text = await page.evaluate(() => {
    const shown = window as unknown as { pdf?: Promise<string> }
    const { pdf } = shown
    delete shown.pdf
    return pdf!
  })
  const mm = (points: string) => Math.round(Number(points) / 72 * 25.4 * 100) / 100
  const sizes = [...text.matchAll(/\/MediaBox \[0 0 ([\d.]+) ([\d.]+)\]/g)].map(([, width, height]) => [mm(width!), mm(height!)])
  const drawings = [...text.matchAll(/<< {2}\/Filter \/FlateDecode \/Length (\d+) >>\nstream\n/g)].map((match) => {
    const start = match.index + match[0].length
    return inflateSync(Buffer.from(text.slice(start, start + Number(match[1])), 'latin1')).toString()
  })
  return sizes.map((size, index) => ({
    size,
    images: [...drawings[index]!.matchAll(/q ([\d.]+) 0 0 ([\d.]+) ([\d.]+) ([\d.]+) cm/g)]
      .map(([, width, height, x, y]) => [mm(x!), Math.round((size[1]! - mm(y!) - mm(height!)) * 100) / 100, mm(width!), mm(height!)]),
  }))
}

const drawer = (page: Page) => page.getByRole('region', { name: 'Tiroir 1 (haut)' })

const openLabel = async (page: Page, name: RegExp) => {
  await drawer(page).getByRole('button', { name }).first().click()
  await page.getByRole('link', { name: 'Étiquette' }).click()
}

test('imprimer les étiquettes d’un plat, sans réseau, à partir d’une case libre', async ({ page }) => {
  await catchPdf(page)
  await openWith(page, [{ name: 'Lasagnes', quantity: 2 }])
  await expect(drawer(page)).toContainText('Lasagnes')
  await page.route('**/api/**', route => route.abort())
  await openLabel(page, /Lasagnes/)

  await expect(page.getByRole('img', { name: /^Étiquette \w{4} : Lasagnes, Portion 1 sur 2, congelé le 1er décembre 2026, à finir le 1er janvier 2030$/ })).toBeVisible()
  await page.getByRole('button', { name: 'Case 21' }).click()
  await expect(page.getByText('Il faudra 2 feuilles.')).toBeVisible()
  await page.getByRole('button', { name: 'Imprimer 2 étiquettes' }).click()
  expect(await readPdf(page)).toEqual([
    { size: [210, 297], images: [[139.25, 243.75, 63.5, 38.1]] },
    { size: [210, 297], images: [[7.25, 15.15, 63.5, 38.1]] },
  ])

  await page.getByRole('switch', { name: 'Une par portion' }).click()
  await page.getByRole('button', { name: /^Thermique/ }).click()
  await page.getByRole('button', { name: 'Imprimer 1 étiquette' }).click()
  expect(await readPdf(page)).toEqual([{ size: [62, 40], images: [[0, 0, 62, 40]] }])

  // Le téléphone retient sur quoi il imprime.
  await page.reload()
  await expect(page.getByRole('button', { name: /^Thermique/ })).toHaveAttribute('aria-pressed', 'true')
})

test('régler les formats du foyer, qui servent ensuite aux étiquettes', async ({ page }) => {
  await catchPdf(page)
  await openWith(page, [{ name: 'Lasagnes', quantity: 2 }])
  await openLabel(page, /Lasagnes/)
  await page.getByRole('link', { name: 'Régler les formats' }).click()

  await page.getByRole('textbox', { name: 'Marge gauche (mm)' }).fill('20')
  await expect(page.getByRole('alert')).toContainText('Ça dépasse de la feuille A4 : 5,5 mm en largeur.')
  await expect(page.getByRole('button', { name: 'Enregistrer' })).toBeDisabled()

  await page.getByRole('button', { name: '24 par feuille, 70 × 37' }).click()
  await expect(page.getByText('24 par feuille', { exact: true })).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Largeur (mm)' })).toHaveValue('70')
  await page.getByRole('button', { name: 'Page de test' }).click()
  expect(await readPdf(page)).toMatchObject([{ size: [210, 297] }])

  await page.getByRole('button', { name: 'Thermique' }).click()
  await page.getByRole('textbox', { name: 'Largeur (mm)' }).fill('30')
  await page.getByRole('textbox', { name: 'Hauteur (mm)' }).fill('15')
  await expect(page.getByText('Trop petit pour un QR code lisible')).toBeVisible()
  await page.getByRole('button', { name: 'Enregistrer' }).click()

  await expect(page.getByRole('button', { name: 'Planche A4 24 par feuille' })).toBeVisible()
  // Le serveur les donne ensuite aux autres membres.
  await expect.poll(() => countWaiting(page)).toBe(0)
  const [household] = await (await page.request.get('/api/households')).json()
  const answer = await page.request.post(`/api/households/${household.id}/sync`, {
    headers: { origin: new URL(page.url()).origin },
    data: { since: null, sentAt: new Date().toISOString(), changes: [] },
  })
  expect((await answer.json()).labelFormats).toMatchObject([{ output: 'sheet', format: { rows: 8 } }, { output: 'thermal', format: { width: 30, height: 15 } }])
  await expect(page.getByRole('button', { name: 'Thermique 30 × 15 mm' })).toBeVisible()
})

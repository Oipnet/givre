import type { Page } from '@playwright/test'
import type { Product } from '../shared/types/product'
import { expect, test } from '@playwright/test'
import { countWaiting, readItems, signUpWithFreezers } from './helpers'

const PEAS = '3012345678902'
const PIZZA = '3017620422003'

/** Dessine un code EAN-13, comme sur un emballage. S'exécute dans la page. */
function drawBarcode(code: string) {
  const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
  const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']
  const invert = (bits: string) => bits.replace(/./g, bit => bit === '0' ? '1' : '0')
  const reverse = (bits: string) => [...bits].reverse().join('')
  const digits = [...code].map(Number)
  const left = digits.slice(1, 7).map((digit, index) => PARITY[digits[0]!]![index] === 'L' ? L[digit]! : reverse(invert(L[digit]!)))
  const right = digits.slice(7).map(digit => invert(L[digit]!))
  const bits = `101${left.join('')}01010${right.join('')}101`

  const canvas = document.createElement('canvas')
  canvas.width = 640
  canvas.height = 480
  const context = canvas.getContext('2d')!
  context.fillStyle = 'white'
  context.fillRect(0, 0, 640, 480)
  context.fillStyle = 'black'
  for (const [index, bit] of [...bits].entries()) if (bit === '1') context.fillRect(130 + index * 4, 140, 4, 200)
  return canvas
}

/** Remplace la caméra par l'image d'un code, relue à chaque ouverture du scanner. Sans code, l'accès est refusé. */
async function setCamera(page: Page) {
  await page.addInitScript(`window.drawBarcode = ${drawBarcode.toString()}`)
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const code = localStorage.getItem('code-visé')
      if (!code) throw new DOMException('Refusé', 'NotAllowedError')
      const { drawBarcode } = window as unknown as { drawBarcode: (code: string) => HTMLCanvasElement }
      const canvas = drawBarcode(code)
      // Une image fixe n'envoie rien dans le flux : il faut la redessiner.
      setInterval(() => canvas.getContext('2d')!.drawImage(canvas, 0, 0), 50)
      return canvas.captureStream()
    }
  })
}

const aim = (page: Page, code: string) => page.evaluate(code => localStorage.setItem('code-visé', code), code)
const answer = (page: Page, code: string, product: Product) => page.route(`**/api/products/${code}`, route => route.fulfill({ json: product }))
const openScanner = (page: Page) => page.getByRole('button', { name: 'Scanner un code-barres' }).click()
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const drawer = (page: Page, name: string) => page.getByRole('region', { name })
const chosen = (page: Page, group: string) => page.getByRole('group', { name: group }).getByRole('button', { pressed: true })

test.beforeEach(async ({ page }) => {
  await setCamera(page)
  await signUpWithFreezers(page, ['Cuisine'])
})

test('un nouveau produit se vérifie, puis se range en un appui au scan suivant, même sans réseau', async ({ page }) => {
  await aim(page, PEAS)
  await answer(page, PEAS, { name: 'Petits pois', category: 'vegetables', weight: 750 })

  await openScanner(page)
  await expect(page.getByRole('heading', { name: 'Petits pois' })).toBeVisible()
  await expect(page.getByText('D’après Open Food Facts.')).toBeVisible()
  await expect(button(page, 'Sortir')).toBeDisabled()
  await button(page, 'Ranger').click()

  await expect(chosen(page, 'Catégorie')).toHaveText('Légumes')
  await expect(page.getByRole('textbox', { name: 'Poids en grammes' })).toHaveValue('750')
  await button(page, 'Tiroir 2').click()
  await page.getByRole('textbox', { name: 'Nom' }).fill('Petits pois fins')
  await button(page, 'Ranger').click()
  await expect(drawer(page, 'Tiroir 2')).toContainText(/1\s*Petits pois fins/)
  expect(await readItems(page)).toMatchObject([{ name: 'Petits pois fins', category: 'vegetables', weight: 750, barcode: PEAS, quantity: 1 }])

  // Le nom corrigé et le tiroir reviennent, sans rien demander au serveur.
  await page.route('**/api/**', route => route.abort())
  await openScanner(page)
  await expect(page.getByRole('heading', { name: 'Petits pois fins' })).toBeVisible()
  await expect(page.getByText('Il en reste 1 : Cuisine, Tiroir 2')).toBeVisible()
  await page.getByRole('button', { name: 'Un de plus, Petits pois fins' }).click()
  await button(page, 'Ranger').click()
  await expect(page.getByText('Rangé dans Tiroir 2 : 2 × Petits pois fins, 3 en tout')).toBeVisible()
  await expect(page).toHaveURL('/')

  await page.unroute('**/api/**')
  expect(await readItems(page)).toMatchObject([{ barcode: PEAS }, { barcode: PEAS, weight: 750 }])
})

test('une correction sur la fiche d’un lot vaut pour le scan suivant', async ({ page }) => {
  await aim(page, PEAS)
  await answer(page, PEAS, { name: 'Petits pois', category: 'vegetables', weight: null })
  await openScanner(page)
  await button(page, 'Ranger').click()
  await button(page, 'Ranger').click()
  await openScanner(page)
  await button(page, 'Ranger').click()
  await expect(drawer(page, 'Tiroir 1 (haut)')).toContainText(/2\s*Petits pois/)

  // Le premier lot, alors que le scan lit le dernier.
  const [first] = (await readItems(page)).sort((a, b) => a.id.localeCompare(b.id))
  await page.goto(`/produits/${first!.id}/modifier`)
  await page.getByRole('textbox', { name: 'Nom' }).fill('Pois gourmands')
  await button(page, 'Enregistrer').click()
  // La page de modification montre déjà le nouveau nom : la fiche ne s'ouvre qu'une fois la correction écrite.
  await expect(page).toHaveURL(`/produits/${first!.id}`)
  await expect(page.getByRole('heading', { name: 'Pois gourmands' })).toBeVisible()

  await page.goto('/scanner')
  await expect(page.getByRole('heading', { name: 'Pois gourmands' })).toBeVisible()
  await expect(page.getByText('Il en reste 2 :')).toBeVisible()
})

test('hors ligne, un code inconnu se range avec un nom écrit à la main, puis se retrouve', async ({ page }) => {
  await aim(page, PIZZA)
  await page.route('**/api/**', route => route.abort())
  await openScanner(page)
  await expect(page.getByText('Sans réseau, Givre ne reconnaît que les produits déjà scannés.')).toBeVisible()
  await page.getByRole('textbox', { name: 'Nom du produit' }).fill('pizza')
  await button(page, 'Continuer').click()
  await expect(page.getByRole('heading', { name: 'Pizza' })).toBeVisible()
  await button(page, 'Ranger').click()
  await expect(drawer(page, 'Tiroir 1 (haut)')).toContainText(/1\s*Pizza/)

  await openScanner(page)
  await expect(page.getByRole('heading', { name: 'Pizza' })).toBeVisible()
  await page.unroute('**/api/**')
  expect(await readItems(page)).toMatchObject([{ name: 'Pizza', barcode: PIZZA }])
})

test('un produit inconnu d’Open Food Facts ouvre la saisie', async ({ page }) => {
  await aim(page, PIZZA)
  await page.route('**/api/products/*', route => route.fulfill({ status: 404, json: {} }))
  await openScanner(page)
  await expect(page.getByText('Open Food Facts ne connaît pas ce produit.')).toBeVisible()
  await expect(page.getByRole('textbox', { name: 'Nom du produit' })).toBeVisible()
})

test('« Sortir » vide le lot le plus ancien, continue dans le suivant, et s’annule', async ({ page }) => {
  await aim(page, PEAS)
  const add = async (frozenOn: string, quantity: number, place: string) => {
    await page.goto(`/ajouter?nom=Petits pois&quantite=${quantity}&code=${PEAS}`)
    await page.getByLabel('Congelé le').fill(frozenOn)
    await button(page, place).click()
    await button(page, 'Ranger').click()
    await expect(page).toHaveURL('/')
  }
  await add('2026-12-01', 3, 'Tiroir 1 (haut)')
  await add('2026-10-01', 2, 'Tiroir 2')

  await openScanner(page)
  await expect(page.getByText('Il en reste 5 : Cuisine, Tiroir 2 ; Cuisine, Tiroir 1 (haut)')).toBeVisible()
  await button(page, 'Sortir').click()
  await expect(page.getByText('Sorti de Cuisine, Tiroir 2 : 1 × Petits pois, il en reste 4')).toBeVisible()
  await expect(drawer(page, 'Tiroir 2')).toContainText(/1\s*Petits pois/)

  await openScanner(page)
  await page.getByRole('button', { name: 'Un de plus, Petits pois' }).click()
  await button(page, 'Sortir').click()
  await expect(page.getByText('Sorti de 2 tiroirs : 2 × Petits pois, il en reste 2')).toBeVisible()
  await expect(drawer(page, 'Tiroir 2')).toContainText('C’est vide.')
  await expect(drawer(page, 'Tiroir 1 (haut)')).toContainText(/2\s*Petits pois/)

  await button(page, 'Annuler').click()
  await expect(drawer(page, 'Tiroir 2')).toContainText(/1\s*Petits pois/)
  await expect(drawer(page, 'Tiroir 1 (haut)')).toContainText(/3\s*Petits pois/)
  await expect.poll(() => countWaiting(page), { timeout: 15_000 }).toBe(0)
})

test('sans accès à la caméra, une photo du code ou le nom suffisent', async ({ page }) => {
  await answer(page, PEAS, { name: 'Petits pois', category: 'vegetables', weight: null })
  await openScanner(page)
  await expect(page.getByRole('alert')).toContainText('Givre n’a pas accès à la caméra.')
  await expect(page.getByRole('link', { name: 'Écrire le nom' })).toBeVisible()

  const photo = async (code?: string) => {
    const url = await page.evaluate((code) => {
      const { drawBarcode } = window as unknown as { drawBarcode: (code: string) => HTMLCanvasElement }
      return (code ? drawBarcode(code) : document.createElement('canvas')).toDataURL()
    }, code)
    await page.getByLabel('Photo du code-barres').setInputFiles({ name: 'code.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1]!, 'base64') })
  }
  await photo()
  await expect(page.getByRole('status')).toContainText('Aucun code lisible sur cette photo.')
  await photo(PEAS)
  await expect(page.getByRole('heading', { name: 'Petits pois' })).toBeVisible()

  await button(page, 'Scanner encore').click()
  await page.getByRole('link', { name: 'Écrire le nom' }).click()
  await expect(page).toHaveURL('/?q=')
})

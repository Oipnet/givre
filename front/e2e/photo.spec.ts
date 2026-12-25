import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { aim, drawCodes, setCamera } from './camera'
import { answerPhotos, openWith, readItems } from './helpers'

const drawer = (page: Page, name = 'Tiroir 1 (haut)') => page.getByRole('region', { name })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const card = (page: Page, name: string) => page.locator('section').filter({ has: page.getByRole('heading', { name, exact: true }) })
const waiting = (page: Page) => page.locator('section').filter({ has: page.getByRole('heading', { name: /^Photo / }) })
const place = (page: Page) => page.getByRole('combobox', { name: 'Où ranger ?' })

/** Ouvre l'appli avec une caméra qui montre une image. */
async function start(page: Page, stock: { name: string, quantity: number }[] = [{ name: 'Pain', quantity: 2 }]) {
  await setCamera(page)
  await openWith(page, stock)
  await aim(page)
}

async function takePhoto(page: Page) {
  await button(page, 'Scanner un code-barres').click()
  await page.getByRole('link', { name: 'Photo', exact: true }).click()
  await button(page, 'Prendre la photo').click()
}

const readStock = async (page: Page) => Object.fromEntries((await readItems(page)).map(({ name, balance }) => [name, balance]))

test('photographier ses courses, les vérifier, tout ranger puis tout annuler', async ({ page }) => {
  const images = await answerPhotos(page, [
    { name: 'steak haché', quantity: 2, weight: 500, category: 'meat' },
    { name: 'Frites', quantity: 1, category: 'vegetables' },
    { name: 'Glace' },
    { name: 'Lait', freezable: false },
    { description: 'Sachet blanc, sans étiquette' },
  ])
  await start(page, [{ name: 'Steaks hachés', quantity: 4 }])
  await takePhoto(page)

  await expect(page.getByRole('heading', { name: 'C’est bien ça ?' })).toBeVisible()
  expect(images[0]!.subarray(0, 3)).toEqual(Buffer.from([0xFF, 0xD8, 0xFF]))
  await expect(page.getByText('1 produit à préciser')).toBeVisible()
  await expect(card(page, 'Sachet blanc, sans étiquette')).toContainText('Sans nom, il ne sera pas rangé.')
  await expect(card(page, 'Steaks hachés')).toContainText(/Cuisine, Tiroir 1 \(haut\)\s*Avant le .*\. Il y en a déjà 4\./)
  await expect(button(page, 'Ranger 4 produits')).toBeVisible()

  await page.getByRole('button', { name: 'Un de moins, Glace' }).click()
  await expect(card(page, 'Glace')).toContainText('Ne sera pas rangé.')
  await page.getByRole('textbox', { name: 'Nom : Sachet blanc, sans étiquette' }).fill('petits pois')
  await expect(page.getByText('1 produit à préciser')).toBeHidden()
  await button(page, 'Congeler aussi Lait').click()
  await button(page, 'Modifier Frites').click()
  await page.getByRole('textbox', { name: 'Nom', exact: true }).fill('Potatoes')
  await button(page, 'Ranger 5 produits').click()

  await expect(page).toHaveURL('/')
  await expect(page.getByText('5 produits rangés, photo effacée')).toBeVisible()
  await expect(drawer(page)).toContainText(/6\s*Steaks hachés/)
  await expect(drawer(page)).toContainText(/1\s*Potatoes/)
  await expect(drawer(page)).toContainText(/1\s*Petits pois/)
  await expect(drawer(page)).toContainText(/1\s*Lait/)
  await expect(drawer(page)).not.toContainText('Glace')

  await button(page, 'Annuler').click()
  await expect(drawer(page)).toContainText(/4\s*Steaks hachés/)
  await expect(drawer(page)).not.toContainText('Potatoes')
  const stock = (await readItems(page)).filter(({ balance }) => balance).map(({ name, balance }) => [name, balance])
  expect(stock).toEqual([['Steaks hachés', 4]])
})

test('deux photos de suite se rangent ensemble, dans le tiroir choisi', async ({ page }) => {
  await answerPhotos(page, [{ name: 'Frites' }], [{ name: 'Pizza' }], [])
  await start(page)
  await takePhoto(page)
  await place(page).selectOption({ label: 'Cuisine, Tiroir 2' })
  await expect(card(page, 'Frites')).toContainText('Cuisine, Tiroir 2')

  await button(page, 'Ajouter une photo').click()
  await expect(page.getByRole('link', { name: 'Code-barres' })).toBeHidden()
  await button(page, 'Prendre la photo').click()
  await expect(card(page, 'Pizza')).toContainText('Cuisine, Tiroir 2')

  // Une photo vide ne fait rien perdre.
  await button(page, 'Ajouter une photo').click()
  await button(page, 'Prendre la photo').click()
  await expect(page.getByText(/^Dernière photo :/)).toBeVisible()
  await button(page, 'Ranger 2 produits').click()
  await expect(drawer(page, 'Tiroir 2')).toContainText('Frites')
  await expect(drawer(page, 'Tiroir 2')).toContainText('Pizza')
})

test('sans produit reconnu, on reprend la photo ou on écrit', async ({ page }) => {
  await answerPhotos(page, [], 503)
  await start(page)
  await takePhoto(page)
  await expect(page.getByRole('heading', { name: 'Je ne reconnais rien' })).toBeVisible()
  await button(page, 'Reprendre la photo').click()
  await button(page, 'Prendre la photo').click()
  await expect(page.getByRole('heading', { name: 'La photo n’a pas été lue' })).toBeVisible()
  await expect(button(page, 'Réessayer')).toBeVisible()
  await button(page, 'Écrire à la place').click()
  await expect(page).toHaveURL('/?q=')
})

test('sans caméra, une image du téléphone suffit, et une image illisible se dit', async ({ page }) => {
  await answerPhotos(page, [{ name: 'Frites' }])
  await setCamera(page)
  await openWith(page, [{ name: 'Pain', quantity: 2 }])
  await page.goto('/photo')
  await expect(page.getByRole('alert')).toContainText('Givre n’a pas accès à la caméra.')
  await page.getByLabel('Image à lire').setInputFiles({ name: 'cassée.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('rien') })
  await expect(page.getByText('Cette image ne peut pas être lue. Essayez-en une autre.')).toBeVisible()

  const url = await page.evaluate(drawCodes, {})
  await page.getByLabel('Image à lire').setInputFiles({ name: 'courses.png', mimeType: 'image/png', buffer: Buffer.from(url.split(',')[1]!, 'base64') })
  await expect(card(page, 'Frites')).toBeVisible()
})

test('sans réseau, la photo attend sur l’accueil, puis se vérifie au retour', async ({ page }) => {
  await start(page)
  await expect(drawer(page)).toContainText('Pain')
  await page.route('**/api/**', route => route.abort())
  await takePhoto(page)
  await expect(page).toHaveURL('/')
  await expect(page.getByText('Photo gardée, lue au retour du réseau')).toBeVisible()
  await expect(waiting(page)).toContainText('Photo en attente')

  // L'appli fermée puis rouverte la retrouve.
  await page.goto('/')
  await expect(waiting(page)).toContainText('Elle reste sur ce téléphone.')
  await button(page, 'Supprimer').click()
  await expect(waiting(page)).toBeHidden()
  await button(page, 'Annuler').click()
  await expect(waiting(page)).toBeVisible()

  await page.unroute('**/api/**')
  await answerPhotos(page, [{ name: 'Lasagnes', quantity: 3 }])
  await expect(waiting(page)).toContainText('Photo à vérifier', { timeout: 15_000 })
  await button(page, 'Vérifier').last().click()
  // Refermée sans ranger, elle reste à vérifier.
  await button(page, 'Abandonner la photo').click()
  await button(page, 'Vérifier').last().click()
  await button(page, 'Ranger 3 produits').click()
  await expect(drawer(page)).toContainText(/3\s*Lasagnes/)
  await expect(waiting(page)).toBeHidden()
})

test('« Annuler » abandonne la lecture', async ({ page }) => {
  await start(page)
  await page.route('**/api/households/*/photo-readings', () => {})
  await takePhoto(page)
  await expect(page.getByRole('heading', { name: 'Je regarde la photo' })).toBeVisible()
  await button(page, 'Annuler').click()
  await expect(button(page, 'Prendre la photo')).toBeVisible()
  await button(page, 'Fermer la caméra').click()
  await expect(page).toHaveURL('/')
  expect(await readStock(page)).toEqual({ Pain: 2 })
})

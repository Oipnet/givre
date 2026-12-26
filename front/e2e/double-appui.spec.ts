import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { aim, setCamera } from './camera'
import { answerDictation, answerMeals, answerPhotos, fakeSpeech, openWith, readItems } from './helpers'

/** Avec des gants ou les mains froides, un appui en vaut souvent deux : le deuxième ne doit rien compter de plus. */

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const drawer = (page: Page) => page.getByRole('region', { name: 'Tiroir 1 (haut)' })
const search = (page: Page) => page.getByRole('textbox', { name: 'Chercher ou ajouter' })

/** Deux appuis au même endroit, sans attendre ce que fait le premier. */
async function tapTwice(page: Page, name: string, delay: number) {
  await button(page, name).click({ trial: true })
  const { x, y, width, height } = (await button(page, name).boundingBox())!
  await page.mouse.click(x + width / 2, y + height / 2)
  await page.waitForTimeout(delay)
  await page.mouse.click(x + width / 2, y + height / 2)
}

/** Un téléphone modeste met plus de temps à changer de page. */
async function slowDown(page: Page) {
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 6 })
}

const readStock = async (page: Page) => Object.fromEntries((await readItems(page)).map(({ name, balance }) => [name, balance]))

test('« Ranger » ne range qu’une fois, même avant l’envoi au serveur', async ({ page }) => {
  await openWith(page, [{ name: 'Pain', quantity: 6 }])
  await page.goto('/ajouter?nom=Glace&quantite=3')
  await page.route('**/api/households/*/sync', route => route.abort())
  await slowDown(page)
  await tapTwice(page, 'Ranger', 40)
  await expect(drawer(page)).toContainText(/3\s*Glace/)
  await expect(page.getByText('Rangé dans Tiroir 1 (haut) : 3 × Glace', { exact: true })).toBeVisible()
})

test('« Sortir » d’un produit scanné ne sort qu’une fois', async ({ page }) => {
  await setCamera(page)
  await page.route('**/api/products/*', route => route.fulfill({ json: { name: 'Pain', category: 'bread', weight: null } }))
  await openWith(page, [{ name: 'Pain', quantity: 6 }])
  await aim(page, '3012345678902')
  await button(page, 'Scanner un code-barres').click()
  await expect(button(page, 'Sortir')).toBeVisible()
  await slowDown(page)
  await tapTwice(page, 'Sortir', 40)
  await expect(page).toHaveURL('/')
  expect(await readStock(page)).toEqual({ Pain: 5 })
})

test('un repas ne sort ses produits qu’une fois', async ({ page }) => {
  await answerMeals(page, [{ name: 'Tartines', minutes: 5, products: [{ name: 'Pain', quantity: 2, perPerson: false }], extras: [], steps: ['Griller le pain.'] }])
  await openWith(page, [{ name: 'Pain', quantity: 6 }])
  await button(page, 'Idées de repas').click()
  await page.getByRole('button', { name: /Tartines/ }).click()
  await expect(button(page, 'Sortir 2 du stock')).toBeVisible()
  await slowDown(page)
  await tapTwice(page, 'Sortir 2 du stock', 15)
  await expect(page).toHaveURL('/')
  expect(await readStock(page)).toEqual({ Pain: 4 })
})

test('une phrase dictée ne sort ses produits qu’une fois', async ({ page }) => {
  await fakeSpeech(page, { error: 'no-speech' })
  await answerDictation(page, [{ name: 'Pain', quantity: 2, action: 'exit' }])
  await openWith(page, [{ name: 'Pain', quantity: 6 }])
  await button(page, 'Dicter').click()
  await page.getByRole('textbox', { name: 'Ce que vous rangez ou sortez' }).fill('j’ai pris deux pains')
  await button(page, 'Continuer').click()
  await expect(button(page, 'Tout sortir')).toBeVisible()
  await slowDown(page)
  await tapTwice(page, 'Tout sortir', 40)
  await expect(page).toHaveURL('/')
  expect(await readStock(page)).toEqual({ Pain: 4 })
})

test('une photo n’est lue et rangée qu’une fois', async ({ page }) => {
  await setCamera(page)
  const images = await answerPhotos(page, [{ name: 'Pain', quantity: 2 }])
  // Claude met des secondes à lire une photo. Une réponse immédiate placerait « Ranger » sous le deuxième appui.
  await page.route('**/api/households/*/photo-readings', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 1_500))
    await route.fallback()
  })
  await openWith(page, [{ name: 'Pain', quantity: 6 }])
  await aim(page)
  await page.goto('/photo')
  await slowDown(page)
  await tapTwice(page, 'Prendre la photo', 90)
  await expect(button(page, 'Ranger 2 produits')).toBeVisible()
  await tapTwice(page, 'Ranger 2 produits', 40)
  await expect(page).toHaveURL('/')
  await expect(drawer(page)).toContainText(/8\s*Pain/)
  expect(images).toHaveLength(1)
})

test('le deuxième appui n’ouvre pas la recherche, qui retirerait « Annuler »', async ({ page }) => {
  await openWith(page, [{ name: 'Pain', quantity: 1 }, { name: 'Soupe', quantity: 2 }])
  await drawer(page).getByRole('button', { name: /Pain/ }).first().click()
  await tapTwice(page, 'Sortir 1', 90)
  await expect(page).toHaveURL('/')
  await expect(page.getByText('Pain : c’était le dernier')).toBeVisible()

  // La barre répond de nouveau aussitôt après.
  await search(page).click()
  await expect(page).toHaveURL('/?q=')
})

test('une réponse de la vérification ne vaut pas pour le produit suivant', async ({ page }) => {
  await openWith(page, [{ name: 'Soupe', quantity: 2 }, { name: 'Pain', quantity: 3 }, { name: 'Glace', quantity: 4 }])
  await page.goto('/verification')
  await button(page, 'Oui').click()
  await expect(page.getByRole('heading', { name: 'Pain' })).toBeVisible()
  await tapTwice(page, 'Non', 150)
  await expect(page.getByRole('heading', { name: 'Glace' })).toBeVisible()
  expect(await readStock(page)).toEqual({ Soupe: 2, Pain: 0, Glace: 4 })
})

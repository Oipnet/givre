import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { openWith, readItems } from './helpers'

const main = (page: Page) => page.getByRole('main')
const openCard = (page: Page, name: RegExp) => page.getByRole('region', { name: 'Tiroir 1 (haut)' }).getByRole('button', { name }).first().click()

/** Une petite image, dessinée par le navigateur. */
const draw = (page: Page, type: string) => page.evaluate((type) => {
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 800
  canvas.getContext('2d')!.fillRect(0, 0, 800, 800)
  return canvas.toDataURL(type).split(',')[1]!
}, type)

test('la fiche montre le produit, et ses gestes entrent dans l’historique', async ({ page }) => {
  await openWith(page, [{ name: 'Lasagnes', quantity: 3 }])
  await openCard(page, /Lasagnes/)

  await expect(page.getByRole('heading', { name: 'Lasagnes' })).toBeVisible()
  await expect(page.getByText('Cuisine, Tiroir 1 (haut)')).toBeVisible()
  await expect(main(page)).toContainText(/3\s*en stock.*Congelé le\s*1er décembre 2026.*À finir avant le\s*1er janvier 2030.*Ajouté par\s*Camille/)

  await page.getByRole('button', { name: 'Sortir 1', exact: true }).click()
  await expect(main(page)).toContainText(/2\s*en stock/)
  await page.getByRole('button', { name: 'Remettre 1' }).click()
  await expect(page.getByText('Lasagnes : il y en a 3')).toBeVisible()
  await expect.poll(async () => (await readItems(page))[0]!.balance).toBe(3)

  await page.getByRole('link', { name: 'Historique' }).click()
  await expect(main(page)).toHaveText(/Aujourd’hui\s*\+1\s*Correction\s*Camille\s*\d\d:\d\d\s*−1\s*Sortie\s*Camille\s*\d\d:\d\d\s*\+3\s*Ajout\s*Camille/)
  // Même si l'historique du produit n'est pas encore arrivé.
  await page.reload({ waitUntil: 'commit' })
  await page.getByRole('button', { name: 'Tout le foyer' }).click()
  await expect(main(page)).toContainText(/\+1\s*Lasagnes\s*Corrigé par Camille, Cuisine/)
})

test('modifier un article le déplace et corrige sa quantité', async ({ page }) => {
  await openWith(page, [{ name: 'Soupe', quantity: 4 }, { name: 'Pain', quantity: 1 }])
  await openCard(page, /Soupe/)
  await page.getByRole('link', { name: 'Modifier' }).click()

  await page.getByRole('button', { name: 'Un de moins, Soupe' }).click({ clickCount: 2 })
  await page.getByRole('button', { name: 'Tiroir 2' }).click()
  await page.getByRole('textbox', { name: 'Nom' }).fill('Soupe de potiron')
  await page.getByRole('button', { name: 'Enregistrer' }).click()

  await expect(page.getByRole('heading', { name: 'Soupe de potiron' })).toBeVisible()
  await expect(page.getByText('Cuisine, Tiroir 2')).toBeVisible()
  await expect(main(page)).toContainText(/2\s*en stock/)
  expect((await readItems(page)).find(({ name }) => name === 'Soupe de potiron')).toMatchObject({ balance: 2, bestBefore: '2030-01-01' })

  await page.getByRole('link', { name: 'Historique' }).click()
  await expect(main(page)).toContainText(/−2\s*Correction\s*Camille/)

  // Retour, retour : on retrouve l'accueil, pas l'écran de modification.
  await page.getByRole('link', { name: 'Retour' }).click()
  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page).toHaveURL('/')
})

test('un produit en plusieurs lots les montre tous, et leur historique ensemble', async ({ page }) => {
  await openWith(page, [{ name: 'Steaks hachés', quantity: 1 }, { name: 'Steaks hachés', quantity: 2 }])
  await openCard(page, /Steaks hachés/)

  await expect(main(page)).toContainText(/3\s*en stock/)
  await expect(page.getByRole('link', { name: /^1 × congelé le/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /^2 × congelé le/ })).toBeVisible()

  // Le premier lot est épuisé : la fiche continue avec l'autre, et l'historique garde les deux.
  await page.getByRole('button', { name: 'Sortir 1', exact: true }).click()
  await expect(main(page)).toContainText(/2\s*en stock/)
  await expect(page.getByRole('link', { name: 'Modifier' })).toBeVisible()
  await page.getByRole('link', { name: 'Historique' }).click()
  await expect(main(page)).toContainText(/−1\s*Sortie.*\+2\s*Ajout.*\+1\s*Ajout/)
})

test('sortir le dernier ramène à la recherche, où l’on peut annuler', async ({ page }) => {
  await openWith(page, [{ name: 'Glace', quantity: 1 }])
  await page.goto('/?q=glace')
  await page.getByRole('button', { name: /^1\s*Glace/ }).click()
  await page.getByRole('button', { name: 'Sortir 1', exact: true }).click()

  await expect(page).toHaveURL(/\/\?q=glace/)
  await expect(page.getByText('Glace : c’était le dernier')).toBeVisible()
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect.poll(async () => (await readItems(page))[0]!.balance).toBe(1)
})

test('une photo s’ajoute, réduite en JPEG, et se retire', async ({ page }) => {
  await openWith(page, [{ name: 'Lasagnes', quantity: 1 }])
  await openCard(page, /Lasagnes/)
  const input = page.getByLabel('Choisir une photo')
  const photo = page.getByRole('img', { name: 'Lasagnes' })
  await expect(page.getByRole('button', { name: 'Ajouter une photo' })).toBeVisible()

  await input.setInputFiles({ name: 'texte.png', mimeType: 'image/png', buffer: Buffer.from('pas une image') })
  await expect(page.getByText('Cette image ne peut pas être lue. Essayez-en une autre.')).toBeVisible()

  await input.setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: Buffer.from(await draw(page, 'image/png'), 'base64') })
  await expect(photo).toBeVisible()
  await expect.poll(() => photo.evaluate((image: HTMLImageElement) => [image.naturalWidth, image.naturalHeight])).toEqual([1280, 640])
  const answer = await page.request.get((await photo.getAttribute('src'))!)
  expect(answer.headers()['content-type']).toBe('image/jpeg')

  await page.getByRole('button', { name: 'Retirer la photo' }).click()
  await page.getByRole('button', { name: 'Retirer', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Ajouter une photo' })).toBeVisible()
  expect((await readItems(page))[0]!.photoId).toBeNull()
})

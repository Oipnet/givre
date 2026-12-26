import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { answerMeals, countWaiting, openWith, readItems } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const toBuy = (page: Page) => page.getByRole('region', { name: 'À acheter' })
const inBasket = (page: Page) => page.getByRole('region', { name: 'Dans le panier' })
const box = (page: Page, name: string) => page.getByRole('checkbox', { name })

async function want(page: Page, text: string) {
  await page.getByRole('textbox', { name: 'Ajouter à la liste' }).fill(text)
  await page.keyboard.press('Enter')
}

/** Règle le minimum depuis la fiche, puis revient à l'accueil. */
async function keepAtLeast(page: Page, product: string, minimum: number) {
  await page.getByRole('button', { name: product }).first().click()
  await expect(page.getByText('Sans minimum, il ne va jamais seul sur la liste de courses.')).toBeVisible()
  for (let i = 0; i < minimum; i++) await button(page, 'Un de plus, Garder au moins').click()
  await expect(page.getByText('En dessous, il va sur la liste de courses.')).toBeVisible()
  await page.getByRole('link', { name: 'Retour' }).click()
}

test('un produit passé sous son minimum s’achète, se range à sa place, et tout s’annule', async ({ page }) => {
  await openWith(page, [{ name: 'Steaks hachés', quantity: 3 }, { name: 'Pizza', quantity: 1 }], 1)
  await keepAtLeast(page, 'Steaks hachés', 3)
  await expect(button(page, 'Courses')).toBeVisible()
  await button(page, 'Sortir 1 Steaks hachés').click()
  await expect(page.getByText('Steaks hachés : il en reste 2, ajouté aux courses')).toBeVisible()

  await button(page, 'Courses, 1 à acheter').click()
  await expect(page).toHaveURL('/courses')
  await expect(toBuy(page)).toContainText('Il en reste 2, minimum 3')
  await want(page, '6 œufs')
  await expect(button(page, 'Quantité de Œufs : 6, modifier')).toBeVisible()
  await expect(page.getByText('2 à acheter')).toBeVisible()

  // On en prend un de plus que ce qui manque.
  await button(page, 'Quantité de Steaks hachés : 1, modifier').click()
  await button(page, 'Un de plus, Steaks hachés').click()
  await box(page, 'Steaks hachés').click()
  await expect(page.getByText('1 à acheter, 1 dans le panier')).toBeVisible()
  await box(page, 'Œufs').click()
  await expect(inBasket(page).getByRole('checkbox')).toHaveText(['Steaks hachés', 'Œufs'])
  await expect(page.getByText('Tout est dans le panier', { exact: true })).toBeVisible()

  await button(page, 'J’ai fini mes courses').click()
  await expect(page.getByRole('heading', { name: 'Ranger les courses' })).toBeVisible()
  await expect(page.getByText('Cuisine, Tiroir 2')).toBeVisible()
  await expect(button(page, 'Congeler aussi Œufs')).toBeVisible()
  await button(page, 'Tout ranger').click()

  await expect(page).toHaveURL('/')
  await expect(page.getByText('Courses rangées : 2 de plus au congélateur')).toBeVisible()
  await expect(button(page, 'Courses')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Tiroir 2' })).toContainText(/4\s*Steaks hachés/)
  expect((await readItems(page)).filter(({ name }) => name === 'Steaks hachés').reduce((sum, { quantity }) => sum + quantity, 0)).toBe(4)

  await button(page, 'Annuler').click()
  await expect(page.getByRole('region', { name: 'Tiroir 2' })).toContainText(/2\s*Steaks hachés/)
  await button(page, 'Courses').click()
  await expect(inBasket(page).getByRole('checkbox')).toHaveText(['Steaks hachés', 'Œufs'])
  await expect.poll(() => countWaiting(page)).toBe(0)
})

test('à zéro, un produit quitte la liste, et « Annuler » l’y remet', async ({ page }) => {
  await openWith(page, [{ name: 'Pizza', quantity: 1 }])
  await button(page, 'Courses').click()
  await expect(page.getByText('Il ne manque rien.')).toBeVisible()
  await want(page, 'lait')
  await button(page, 'Quantité de Lait : 1, modifier').click()
  await button(page, 'Un de moins, Lait').click()
  await expect(page.getByText('Lait : retiré de la liste')).toBeVisible()
  await expect(page.getByText('Il ne manque rien.')).toBeVisible()
  await button(page, 'Annuler').click()
  await expect(box(page, 'Lait')).toBeVisible()
})

test('un produit épuisé se rachète d’un appui, et un nouveau peut aller au congélateur', async ({ page }) => {
  await openWith(page, [{ name: 'Crevettes', quantity: 1 }])
  await button(page, 'Sortir 1 Crevettes').click()
  await button(page, 'Courses').click()
  await button(page, 'Crevettes').click()
  await want(page, '2 baguettes')
  await box(page, 'Baguettes').click()
  await button(page, 'J’ai fini mes courses').click()
  await expect(button(page, 'Terminer')).toBeVisible()
  await button(page, 'Congeler aussi Baguettes').click()
  await button(page, 'Tout ranger').click()

  await expect(page.getByText('Courses rangées : 2 de plus au congélateur')).toBeVisible()
  await button(page, 'Courses, 1 à acheter').click()
  await expect(toBuy(page).getByRole('checkbox')).toHaveText([/Crevettes/])
})

test('la liste marche sans réseau, et passe sur l’autre téléphone', async ({ page, context, browser, baseURL }) => {
  await openWith(page, [{ name: 'Pizza', quantity: 1 }])
  await button(page, 'Courses').click()
  await want(page, 'lait')
  await expect.poll(() => countWaiting(page)).toBe(0)

  await context.setOffline(true)
  await box(page, 'Lait').click()
  await want(page, 'sel')
  await expect(page.getByText('1 à acheter, 1 dans le panier')).toBeVisible()
  await expect(page.getByText('Hors ligne, 1 modification en attente')).toBeVisible()
  await context.setOffline(false)
  await expect.poll(() => countWaiting(page), { timeout: 15_000 }).toBe(0)

  const other = await browser.newContext({ baseURL, storageState: await context.storageState() })
  const phone = await other.newPage()
  await phone.goto('/courses')
  await expect(inBasket(phone).getByRole('checkbox')).toHaveText(['Lait'])
  await expect(toBuy(phone).getByRole('checkbox')).toHaveText(['Sel'])
  await other.close()
})

test('ce qui manque pour un repas va sur la liste', async ({ page }) => {
  await answerMeals(page, [{ name: 'Pizza du soir', minutes: 15, products: [{ name: 'Pizza', quantity: 1, perPerson: false }], extras: ['roquette', 'huile d’olive'], steps: ['Cuire.'] }])
  await openWith(page, [{ name: 'Pizza', quantity: 1 }])
  await button(page, 'Idées de repas').click()
  await page.getByRole('button', { name: /Pizza du soir/ }).click()
  await button(page, 'Ajouter aux courses').click()
  await expect(button(page, 'Sur la liste de courses')).toBeDisabled()
  // Le bouton change avant l'écriture sur l'appareil, que recharger la page interromprait.
  await expect.poll(() => countWaiting(page)).toBe(0)

  await page.goto('/courses')
  await expect(toBuy(page).getByRole('checkbox')).toHaveText([/Roquette/, /Huile d’olive/])
  await expect(toBuy(page).getByText('Pour : Pizza du soir')).toHaveCount(2)
})

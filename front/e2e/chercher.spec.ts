import type { Page } from '@playwright/test'
import type { NewItem } from '../shared/types/item'
import { expect, test } from '@playwright/test'
import { answerSync, signUpWithFreezers } from './helpers'

const field = (page: Page) => page.getByRole('textbox', { name: 'Chercher ou ajouter' })
const answer = (page: Page) => page.getByRole('heading', { level: 1 })
const results = (page: Page) => page.getByRole('region', { name: 'En stock' })
const filter = (page: Page, name: string) => page.getByRole('group', { name: 'Filtres' }).getByRole('button', { name })

/** Jour au format AAAA-MM-JJ, à tant de jours d'aujourd'hui, à l'heure du navigateur (`timezoneId`) et non du serveur de tests. */
const day = (offset: number) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Paris' }).format(Date.now() + offset * 86_400_000)

/** Un foyer dont le stock est simulé, pour fixer les dates. */
async function openStock(page: Page) {
  await signUpWithFreezers(page, ['Cuisine', 'Garage'])
  const [household] = await (await page.request.get('/api/households')).json()
  const freezers = await (await page.request.get(`/api/households/${household.id}/freezers`)).json()
  const item = (freezer: number, name: string, category: NewItem['category'], bestBefore: string, quantity: number) => ({
    id: crypto.randomUUID(),
    compartmentId: freezers[freezer].compartments[0].id,
    name,
    category,
    frozenOn: day(-30),
    bestBefore,
    bestBeforeManual: false,
    weight: null,
    addedBy: 'Camille',
    quantity,
    balance: quantity,
    photoId: null,
    barcode: null,
  })
  await answerSync(page, {
    freezers,
    items: [
      item(0, 'Poulet entier', 'poultry', day(200), 1),
      item(1, 'Blancs de poulet', 'poultry', day(5), 5),
      item(1, 'Épinards', 'vegetables', day(100), 3),
      item(0, 'Soupe de potiron', 'homemade', day(-4), 2),
      item(0, 'Lasagnes', 'homemade', day(30), 0),
    ],
  })
  await page.reload()
  await expect(page.getByRole('region', { name: 'Tiroir 1 (haut)' })).toContainText('Poulet entier')
}

test('la réponse arrive pendant la frappe, avec le total et les emplacements', async ({ page }) => {
  await openStock(page)
  await field(page).click()
  await expect(answer(page)).toHaveText('Tout le stock')

  await page.keyboard.type('POUL')
  await expect(answer(page)).toHaveText('Oui, il en reste 6')
  await expect(results(page)).toHaveText(/5\s*Blancs de poulet\s*Encore 5 j\s*Garage, Tiroir 1 \(haut\)\s*−1\s*1\s*Poulet entier.*Cuisine, Tiroir 1 \(haut\)/)
  await field(page).fill('epin')
  await expect(results(page)).toContainText('Épinards')
})

test('s’il n’y a rien, l’ajout est proposé', async ({ page }) => {
  await openStock(page)
  await field(page).click()
  await field(page).fill('lasagnes')

  await expect(answer(page)).toHaveText('Non, il n’y en a plus')
  await expect(results(page)).toBeHidden()
  await page.getByRole('list', { name: 'Produits à ajouter' }).getByRole('button', { name: /^Lasagnes/ }).click()
  await expect(page.getByRole('heading', { name: 'Lasagnes' })).toBeVisible()
})

test('les filtres se combinent avec le texte et survivent au bouton retour', async ({ page }) => {
  await openStock(page)
  await field(page).click()
  await filter(page, 'À finir').click()
  await expect(results(page)).toHaveText(/Soupe de potiron.*Blancs de poulet/)
  await expect(results(page)).not.toContainText('Épinards')

  await filter(page, 'Volaille').click()
  await expect(results(page)).toHaveText(/Blancs de poulet.*Poulet entier/)
  await field(page).fill('soupe')
  await expect(answer(page)).toHaveText('Rien dans « Volaille »')
  await expect(page.getByRole('banner').getByText('Il en reste 2 hors de ce filtre.')).toBeVisible()

  await page.getByRole('list', { name: 'Produits à ajouter' }).getByRole('button', { name: /^Soupe de potiron/ }).click()
  await expect(page.getByRole('heading', { name: 'Soupe de potiron' })).toBeVisible()
  await page.goBack()
  await expect(filter(page, 'Volaille')).toHaveAttribute('aria-pressed', 'true')

  await page.getByRole('button', { name: 'Fermer la recherche' }).click()
  await field(page).click()
  await expect(filter(page, 'Tout')).toHaveAttribute('aria-pressed', 'true')
})

import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { countWaiting, openWith, readItems } from './helpers'

const product = (page: Page) => page.getByRole('main').getByRole('heading', { level: 2 })
const reply = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click()

/** Quantités sur le serveur, par nom, et noms des produits vérifiés. */
async function readStock(page: Page) {
  const items = await readItems(page)
  return {
    stock: Object.fromEntries(items.map(({ name, quantity }) => [name, quantity])),
    checked: items.filter(({ checkedAt }) => checkedAt).map(({ name }) => name).sort(),
  }
}

test('vérifier cinq produits corrige le stock, puis ouvre le résumé', async ({ page }) => {
  await openWith(page, ['Soupe', 'Pain', 'Pois', 'Lasagnes', 'Basilic', 'Glace'].map(name => ({ name, quantity: 3 })))
  await page.getByRole('link', { name: 'Vérifier' }).click()
  await expect(page).toHaveURL('/verification')

  // Tous rangés le même jour : le plus urgent passe d'abord.
  await expect(product(page)).toHaveText('Soupe')
  await expect(page.getByRole('main')).toContainText('1 sur 5')
  await expect(page.getByRole('main')).toContainText('Cuisine, Tiroir 1 (haut)')
  await reply(page, 'Oui')
  await expect(product(page)).toHaveText('Pain')
  await reply(page, 'Non')
  await expect(product(page)).toHaveText('Pois')
  await reply(page, 'Il en reste…')
  await page.getByRole('button', { name: 'Un de moins, Pois' }).click()
  await reply(page, 'Valider')

  await expect(product(page)).toHaveText('Lasagnes')
  await expect(page.getByRole('main')).toContainText('4 sur 5')
  await reply(page, 'Non')
  await expect(product(page)).toHaveText('Basilic')
  await reply(page, 'Revenir au précédent')
  await expect(product(page)).toHaveText('Lasagnes')
  await expect(page.getByRole('main')).toContainText('3 en stock')
  await expect(page.getByRole('main')).toContainText('4 sur 5')
  await reply(page, 'Oui')
  await reply(page, 'Oui')

  await expect(product(page)).toHaveText('C’est à jour.')
  await expect(page.getByRole('listitem')).toHaveText(['Soupe : toujours là', 'Pain : sorti', 'Pois : il en reste 1', 'Lasagnes : toujours là', 'Basilic : toujours là'])
  expect(await readStock(page)).toEqual({
    stock: { Soupe: 3, Pain: 0, Pois: 1, Lasagnes: 3, Basilic: 3, Glace: 3 },
    checked: ['Basilic', 'Lasagnes', 'Pain', 'Pois', 'Soupe'],
  })

  await page.getByRole('link', { name: 'Voir le résumé' }).click()
  await expect(page.getByRole('heading', { name: /^La semaine du/ })).toBeVisible()
  await expect(page.getByRole('main')).toContainText(/18\s*entrés|entrés\s*18/)
  await expect(page.getByRole('main')).toContainText(/5\s*sortis|sortis\s*5/)
  await expect(page.getByRole('main')).toContainText('C’est à jour.')
})

test('un produit vérifié n’est pas redemandé, mais on peut en vérifier d’autres', async ({ page }) => {
  await openWith(page, ['Soupe', 'Pain', 'Pois', 'Lasagnes', 'Basilic', 'Glace'].map(name => ({ name, quantity: 1 })))
  await page.goto('/verification')
  for (const name of ['Soupe', 'Pain', 'Pois', 'Lasagnes', 'Basilic']) {
    await expect(product(page)).toHaveText(name)
    await reply(page, 'Oui')
  }
  await readItems(page)

  await page.reload()
  await expect(page.getByRole('main')).toContainText('Les produits de la semaine sont déjà vérifiés.')
  await reply(page, 'En vérifier d’autres')
  await expect(product(page)).toHaveText('Glace')
  await reply(page, 'Oui')
  await expect(product(page)).toHaveText('C’est à jour.')
  await expect(page.getByRole('button', { name: 'En vérifier d’autres' })).toBeHidden()
})

test('la vérification et le résumé marchent sans réseau', async ({ page }) => {
  await openWith(page, [{ name: 'Soupe', quantity: 4 }, { name: 'Pain', quantity: 2 }])
  await expect(page.getByRole('region', { name: 'Tiroir 1 (haut)' })).toContainText('Soupe')
  await page.route('**/api/**', route => route.abort())

  await page.getByRole('link', { name: 'Vérifier' }).click()
  await expect(page).toHaveURL('/verification')
  await expect(product(page)).toHaveText('Soupe')
  await reply(page, 'Non')
  await expect(product(page)).toHaveText('Pain')
  await reply(page, 'Oui')
  await page.getByRole('link', { name: 'Voir le résumé' }).click()
  await expect(page.getByRole('main')).toContainText(/4\s*sortis|sortis\s*4/)
  expect(await countWaiting(page)).toBe(3)

  await page.unroute('**/api/**')
  expect(await readStock(page)).toEqual({ stock: { Soupe: 0, Pain: 2 }, checked: ['Pain', 'Soupe'] })
})

test('un congélateur vide n’a rien à vérifier', async ({ page }) => {
  await openWith(page, [])
  await page.goto('/verification')
  await expect(page.getByRole('main')).toContainText('Il n’y a rien à vérifier.')
  await page.getByRole('link', { name: 'Voir le résumé' }).click()
  await expect(page.getByRole('main')).toContainText('Rien n’est entré.')
})

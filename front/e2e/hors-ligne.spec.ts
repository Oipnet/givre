import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { countWaiting, openWith, readItems } from './helpers'

const drawer = (page: Page) => page.getByRole('region', { name: 'Tiroir 1 (haut)' })
const status = (page: Page) => page.getByRole('banner').getByRole('status')
const takeOut = (page: Page, name: string) => page.getByRole('button', { name: `Sortir 1 ${name}` })

/** Le serveur de l'appli répond encore, comme le fera l'appli installée, mais plus aucune donnée ne passe. */
const cutNetwork = (page: Page) => page.route('**/api/**', route => route.abort())

test('ajouter, sortir, annuler et modifier marchent sans réseau, et partent à son retour', async ({ page }) => {
  await openWith(page, [{ name: 'Soupe', quantity: 4 }])
  await expect(drawer(page)).toContainText('Soupe')
  await cutNetwork(page)

  await takeOut(page, 'Soupe').click()
  await expect(status(page)).toHaveText('Hors ligne, 1 modification en attente')
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(drawer(page)).toContainText(/4\s*Soupe/)
  await takeOut(page, 'Soupe').click()

  await page.getByRole('textbox', { name: 'Chercher ou ajouter' }).fill('2 lasagnes')
  await page.getByRole('list', { name: 'Produits à ajouter' }).getByRole('button', { name: /Lasagnes/ }).click()
  await page.getByRole('button', { name: 'Ranger' }).click()
  await expect(drawer(page)).toContainText(/2\s*Lasagnes/)

  await drawer(page).getByRole('button', { name: /Soupe/ }).first().click()
  await page.getByRole('link', { name: 'Modifier' }).click()
  await page.getByRole('textbox', { name: 'Nom' }).fill('Soupe de potiron')
  await page.getByRole('button', { name: 'Enregistrer' }).click()
  await page.getByRole('link', { name: 'Historique' }).click()
  await expect(page.getByRole('main')).toContainText(/−1\s*Sortie\s*Camille.*\+1\s*Correction\s*Camille.*−1\s*Sortie\s*Camille/)

  // L'appli fermée puis rouverte retrouve tout, sans rien demander.
  await page.goto('/')
  await expect(drawer(page)).toContainText(/3\s*Soupe de potiron/)
  await expect(drawer(page)).toContainText(/2\s*Lasagnes/)
  await expect(status(page)).toHaveText('Hors ligne, 5 modifications en attente')

  await page.unroute('**/api/**')
  // L'envoi reprend seul.
  await expect(status(page)).toBeEmpty({ timeout: 15_000 })
  const items = await readItems(page)
  expect(items).toHaveLength(2)
  expect(items).toEqual(expect.arrayContaining([
    expect.objectContaining({ name: 'Soupe de potiron', balance: 3 }),
    expect.objectContaining({ name: 'Lasagnes', balance: 2 }),
  ]))
})

test('l’envoi reprend dès que le téléphone retrouve le réseau', async ({ page, context }) => {
  await openWith(page, [{ name: 'Pain', quantity: 2 }])
  await expect(drawer(page)).toContainText('Pain')

  await context.setOffline(true)
  await expect(status(page)).toHaveText('Hors ligne')
  await takeOut(page, 'Pain').click()
  await expect(status(page)).toHaveText('Hors ligne, 1 modification en attente')

  await context.setOffline(false)
  await expect(status(page)).toBeEmpty({ timeout: 3000 })
  expect(await readItems(page)).toMatchObject([{ balance: 1 }])
})

test('l’appli fermée puis rouverte sans réseau garde ce qui a été fait', async ({ page, context }) => {
  const worker = await page.request.get('/sw.js')
  test.skip(!worker.headers()['content-type']?.includes('javascript'), 'Sans service worker en développement.')
  await openWith(page, [{ name: 'Pain', quantity: 2 }])
  await expect(drawer(page)).toContainText('Pain')
  await page.evaluate(async () => void await navigator.serviceWorker.ready)

  await context.setOffline(true)
  await takeOut(page, 'Pain').click()
  await expect(drawer(page)).toContainText(/1\s*Pain/)
  // L'écran change avant l'écriture sur l'appareil, qui suit de quelques millisecondes.
  await expect.poll(() => countWaiting(page)).toBe(1)
  await page.reload()
  await expect(drawer(page)).toContainText(/1\s*Pain/)
  await takeOut(page, 'Pain').click()
  await expect(status(page)).toHaveText('Hors ligne, 2 modifications en attente')

  await context.setOffline(false)
  expect(await readItems(page)).toMatchObject([{ balance: 0 }])
})

test('se déconnecter prévient de ce qui n’est pas envoyé, puis efface l’appareil', async ({ page }) => {
  await openWith(page, [{ name: 'Pain', quantity: 2 }])
  await expect(drawer(page)).toContainText('Pain')
  await page.route('**/api/households/*/sync', route => route.abort())
  await takeOut(page, 'Pain').click()
  await expect(status(page)).toHaveText('Hors ligne, 1 modification en attente')

  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  const warning = page.getByRole('alert').filter({ hasText: '1 modification en attente.' })
  await warning.getByRole('button', { name: 'Rester' }).click()
  await expect(warning).toBeHidden()
  expect(await countWaiting(page)).toBe(1)

  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await warning.getByRole('button', { name: 'Se déconnecter quand même' }).click()
  await expect(page).toHaveURL('/connexion')
  expect(await countWaiting(page)).toBe(0)
  await page.goto('/')
  await expect(page).toHaveURL('/connexion')
})

test('une session terminée garde les modifications jusqu’à la reconnexion', async ({ page, context }) => {
  await openWith(page, [{ name: 'Pain', quantity: 2 }])
  await expect(drawer(page)).toContainText('Pain')
  await context.clearCookies()

  await takeOut(page, 'Pain').click()
  await expect(page).toHaveURL('/connexion')
  await expect(page.getByRole('main')).toContainText('1 modification en attente sur cet appareil.')
  expect(await countWaiting(page)).toBe(1)
})

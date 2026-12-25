import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { labelAddress, shortCode } from '../app/lib/labels'
import { uuidv7 } from '../app/lib/uuid'
import { aim, setCamera } from './camera'
import { openWith, PASSWORD, readItems, readLink, signUpWithFreezers } from './helpers'

const main = (page: Page) => page.getByRole('main')
const NOT_OURS = 'Ce produit n’est pas dans votre foyer.'

/** Le contenu du QR code, tel qu'il est imprimé. */
const addressOf = (page: Page, itemId: string) => labelAddress(itemId, new URL(page.url()).origin)

/** Ce que fait l'appareil photo du téléphone : il ouvre l'adresse. Le navigateur met le domaine en minuscules, pas le reste. */
const openLabel = (page: Page, itemId: string) => page.goto(new URL(addressOf(page, itemId)).href)

test('l’étiquette ouvre la fiche, et « Sortir 1 » compte dans le lot étiqueté', async ({ page }) => {
  await openWith(page, [{ name: 'Lasagnes', quantity: 2 }, { name: 'Lasagnes', quantity: 2 }])
  const [urgent, labelled] = (await readItems(page)).sort((a, b) => a.bestBefore.localeCompare(b.bestBefore))

  await openLabel(page, labelled!.id)
  await expect(page).toHaveURL(`/produits/${labelled!.id}?etiquette`)
  await expect(page.getByRole('heading', { name: 'Lasagnes' })).toBeVisible()
  await expect(page.getByText(`Vous avez scanné l’étiquette ${shortCode(labelled!.id)}`)).toBeVisible()

  await page.getByRole('button', { name: 'Sortir 1', exact: true }).click()
  await expect(main(page)).toContainText(/3\s*en stock/)
  const quantities = new Map((await readItems(page)).map(({ id, quantity }) => [id, quantity]))
  expect(quantities.get(labelled!.id)).toBe(1)
  expect(quantities.get(urgent!.id)).toBe(2)

  await page.getByRole('link', { name: 'Retour' }).click()
  await expect(page).toHaveURL('/')
})

test('dans Givre, l’étiquette se scanne sans réseau', async ({ page }) => {
  await setCamera(page)
  await openWith(page, [{ name: 'Lasagnes', quantity: 2 }])
  await expect(main(page)).toContainText('Lasagnes')
  const [item] = await readItems(page)
  // Imprimée avant un changement de domaine.
  await aim(page, undefined, labelAddress(item!.id, 'https://ancien.example'))
  await page.route('**/api/**', route => route.abort())

  await page.getByRole('button', { name: 'Scanner un code-barres' }).click()
  await expect(page).toHaveURL(`/produits/${item!.id}?etiquette`)
  await expect(page.getByRole('heading', { name: 'Lasagnes' })).toBeVisible()
  await page.getByRole('button', { name: 'Sortir 1', exact: true }).click()
  await expect(main(page)).toContainText(/1\s*en stock/)

  await page.unroute('**/api/**')
  expect(await readItems(page)).toMatchObject([{ quantity: 1 }])
})

test('sans session, la connexion ramène à la fiche, par mot de passe ou par email', async ({ page, browser, baseURL }) => {
  const email = await openWith(page, [{ name: 'Lasagnes', quantity: 2 }])
  const [item] = await readItems(page)

  // Un autre téléphone, jamais connecté.
  const context = await browser.newContext({ baseURL })
  const phone = await context.newPage()
  await phone.goto(labelAddress(item!.id, new URL(page.url()).origin))
  await expect(phone).toHaveURL('/connexion')
  await expect(phone.getByText('Lasagnes')).toBeHidden()
  await phone.getByRole('textbox', { name: 'Votre email' }).fill(email)
  await phone.getByRole('button', { name: 'Recevoir un lien de connexion' }).click()
  await expect(phone.getByRole('heading', { name: 'Regardez vos emails' })).toBeVisible()

  // Le lien de l'email s'ouvre dans un autre onglet.
  const tab = await context.newPage()
  await tab.goto(await readLink(page.request, email))
  await expect(tab).toHaveURL(`/produits/${item!.id}?etiquette`)
  await expect(tab.getByRole('heading', { name: 'Lasagnes' })).toBeVisible()
  await context.close()

  // Ici, l'appareil garde ses données, mais le serveur refuse la session.
  await page.context().clearCookies()
  await openLabel(page, item!.id)
  await expect(page).toHaveURL('/connexion')
  await page.getByRole('button', { name: 'Utiliser un mot de passe' }).click()
  await page.getByRole('textbox', { name: 'Votre email' }).fill(email)
  await page.getByLabel('Votre mot de passe').fill(PASSWORD)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page).toHaveURL(`/produits/${item!.id}?etiquette`)
  await expect(page.getByRole('heading', { name: 'Lasagnes' })).toBeVisible()
})

test('l’étiquette d’un autre foyer répond comme une étiquette qui n’existe pas', async ({ page, browser, baseURL }) => {
  await openWith(page, [{ name: 'Lasagnes', quantity: 2 }])
  const [item] = await readItems(page)

  const context = await browser.newContext({ baseURL })
  const other = await context.newPage()
  await signUpWithFreezers(other, ['Garage'])
  const answers: string[] = []
  for (const id of [item!.id, uuidv7()]) {
    await openLabel(other, id)
    await expect(other.getByText(NOT_OURS)).toBeVisible()
    answers.push(await other.locator('body').innerText())
  }
  expect(answers[0]).toBe(answers[1])
  expect(answers[0]).not.toContain('Lasagnes')
  expect((await other.request.get(`/api/items/${item!.id}/photo`)).status()).toBe(404)
  await context.close()
})

test('un plat rangé à l’instant sur un autre téléphone s’ouvre après une synchronisation', async ({ page }) => {
  await openWith(page, [])
  await expect(main(page)).toContainText('C’est vide.')
  const [household] = await (await page.request.get('/api/households')).json()
  const [freezer] = await (await page.request.get(`/api/households/${household.id}/freezers`)).json()
  const data = { id: uuidv7(), compartmentId: freezer.compartments[0].id, name: 'Chili', category: 'other', frozenOn: '2026-12-01', bestBefore: '2030-01-01', bestBeforeManual: true, weight: null, barcode: null }
  expect((await page.request.post('/api/items', { headers: { origin: new URL(page.url()).origin }, data })).ok()).toBe(true)

  await openLabel(page, data.id)
  await expect(page.getByRole('heading', { name: 'Chili' })).toBeVisible()
  await expect(page.getByText(NOT_OURS)).toBeHidden()
})

test('un code abîmé le dit, sans quitter Givre', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine'])
  await page.goto('/E/ABIME')
  await expect(page.getByText('Cette adresse n’est pas celle d’une étiquette de Givre.')).toBeVisible()
  await page.getByRole('link', { name: 'Aller à l’accueil' }).click()
  await expect(page).toHaveURL('/')
})

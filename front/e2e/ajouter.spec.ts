import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import { readItems, signUpWithFreezers } from './helpers'

const field = (page: Page) => page.getByRole('textbox', { name: 'Chercher ou ajouter' })
const suggestion = (page: Page, name: RegExp) => page.getByRole('list', { name: 'Produits à ajouter' }).getByRole('button', { name })
const chosen = (page: Page, group: string) => page.getByRole('group', { name: group }).getByRole('button', { pressed: true })

test('un nouveau produit, puis le même en deux gestes', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine', 'Garage'])

  await field(page).click()
  await expect(page).toHaveURL('/?q=')
  // Le champ garde le focus, donc le clavier du téléphone reste ouvert.
  await expect(field(page)).toBeFocused()
  await page.keyboard.type('hari')
  await suggestion(page, /^Haricots verts Légumes, Cuisine, Tiroir 1/).click()

  await expect(page.getByRole('heading', { name: 'Haricots verts' })).toBeVisible()
  await expect(page.getByText('Durées conseillées, pas une règle sanitaire.')).toBeVisible()
  await expect(chosen(page, 'Catégorie')).toHaveText('Légumes')
  await page.getByRole('button', { name: 'Un de plus, Haricots verts' }).click({ clickCount: 2 })
  await page.getByRole('group', { name: 'Congélateur' }).getByRole('button', { name: 'Garage' }).click()
  await page.getByRole('button', { name: 'Tiroir 2' }).click()
  await page.getByRole('textbox', { name: 'Poids en grammes' }).fill('750')
  await page.getByRole('button', { name: 'Ranger' }).click()

  await expect(page.getByText('Rangé dans Tiroir 2 : 3 × Haricots verts')).toBeVisible()
  await expect(page).toHaveURL('/')
  await expect(page.getByRole('button', { name: 'Garage' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByRole('region', { name: 'Tiroir 2' })).toContainText('Haricots verts')
  expect(await readItems(page)).toMatchObject([{ name: 'Haricots verts', category: 'vegetables', quantity: 3, weight: 750, bestBeforeManual: false }])

  await field(page).click()
  await suggestion(page, /^Haricots verts Légumes, Garage, Tiroir 2\. Il en reste 3\./).click()
  await page.getByRole('button', { name: 'Ranger' }).click()
  await expect(page.getByText('Rangé dans Tiroir 2 : 1 × Haricots verts, 4 en tout')).toBeVisible()
  // Une seule ligne avec le total, et les deux lots gardés derrière.
  await expect(page.getByRole('region', { name: 'Tiroir 2' })).toContainText(/4\s*Haricots verts/)
  expect(await readItems(page)).toHaveLength(2)
})

test('« 6 steaks » en range six d’un coup, ajoutés à ceux du tiroir', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine'])
  const drawer = page.getByRole('region', { name: 'Tiroir 1 (haut)' })

  await field(page).click()
  await field(page).fill('6 steaks')
  await suggestion(page, /^6 × Steaks hachés/).click()
  const quantity = page.getByRole('textbox', { name: 'Quantité, Steaks hachés' })
  await expect(quantity).toHaveValue('6')
  await page.getByRole('button', { name: 'Ranger' }).click()
  await expect(drawer).toContainText(/6\s*Steaks hachés/)

  // Au singulier, c'est le même produit.
  await field(page).click()
  await field(page).fill('steak haché')
  await field(page).press('Enter')
  await quantity.click()
  await page.keyboard.type('12')
  await page.getByRole('button', { name: 'Ranger' }).click()

  await expect(page.getByText('Rangé dans Tiroir 1 (haut) : 12 × Steaks hachés, 18 en tout')).toBeVisible()
  await expect(drawer).toContainText(/18\s*Steaks hachés/)
  await expect(drawer.getByRole('button', { name: 'Sortir 1 Steaks hachés' })).toHaveCount(1)
})

test('valider juste après avoir écrit ouvre le rangement, et le retour retrouve la recherche', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine'])
  await page.reload()
  await expect(page.getByRole('region', { name: 'Tiroir 1 (haut)' })).toBeVisible()

  // Sans rien attendre entre ces gestes : la recherche est encore en train de s'ouvrir.
  await field(page).click()
  await field(page).fill('gâteau de mamie')
  await field(page).press('Enter')
  await expect(page.getByRole('heading', { name: 'Gâteau de mamie' })).toBeVisible()

  await page.goBack()
  await expect(field(page)).toHaveValue('gâteau de mamie')
  await page.goBack()
  await expect(page).toHaveURL('/')
  await expect(field(page)).toHaveValue('')
})

test('un nom libre se range aussi, et « Annuler » le retire', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine'])

  await field(page).click()
  await field(page).fill('gâteau de mamie')
  await field(page).press('Enter')
  await expect(page.getByRole('heading', { name: 'Gâteau de mamie' })).toBeVisible()
  await expect(chosen(page, 'Catégorie')).toHaveText('Desserts et glaces')
  await page.getByRole('button', { name: 'Ranger' }).click()

  const drawer = page.getByRole('region', { name: 'Tiroir 1 (haut)' })
  await expect(drawer).toContainText('Gâteau de mamie')
  await page.getByRole('button', { name: 'Annuler' }).click()
  await expect(drawer).toContainText('C’est vide.')
  expect(await readItems(page)).toMatchObject([{ name: 'Gâteau de mamie', quantity: 0, balance: 0 }])
})

test('la date limite se calcule, puis garde la valeur choisie', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine'])
  await page.goto('/ajouter?nom=Steaks hachés')
  const frozenOn = page.getByLabel('Congelé le')
  const bestBefore = page.getByLabel('À finir avant le')
  const store = page.getByRole('button', { name: 'Ranger' })

  await frozenOn.fill('2026-11-30')
  await expect(bestBefore).toHaveValue('2027-02-28')
  await page.getByRole('button', { name: 'Légumes' }).click()
  await expect(bestBefore).toHaveValue('2027-11-30')

  await bestBefore.fill('2026-11-01')
  await store.click()
  await expect(bestBefore).toHaveAccessibleDescription('Cette date est avant la congélation.')
  await bestBefore.fill('2027-01-15')
  await page.getByRole('button', { name: 'Viande' }).click()
  await expect(bestBefore).toHaveValue('2027-01-15')
  await expect(page.getByText('À finir avant le 15 janvier 2027')).toBeVisible()

  await store.click()
  await expect(page).toHaveURL('/')
  expect(await readItems(page)).toMatchObject([{ frozenOn: '2026-11-30', bestBefore: '2027-01-15', bestBeforeManual: true }])
})

test('une année tapée avec un chiffre de trop ne bloque pas l’écran', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine'])
  await page.goto('/ajouter?nom=Glace')
  await page.getByLabel('Congelé le').focus()
  await page.keyboard.type('0112' + '20266')
  await expect(page.getByLabel('Congelé le')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/)
  await expect(page.getByText(/À finir avant le \d/)).toBeVisible()
})

test('une réponse perdue ne fait rien compter deux fois', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine'])
  await page.goto('/ajouter?nom=Pain&quantite=2')
  // Le serveur enregistre le produit, mais sa réponse n'arrive pas.
  await page.waitForLoadState('networkidle')
  await page.route('**/api/households/*/sync', async (route) => {
    await route.fetch()
    await route.abort()
  }, { times: 1 })

  await page.getByRole('button', { name: 'Ranger' }).click()
  await expect(page).toHaveURL('/')
  await page.getByRole('button', { name: 'Sortir 1 Pain' }).click()
  await expect(page.getByText('Pain : il en reste 1')).toBeVisible()
  expect(await readItems(page)).toMatchObject([{ name: 'Pain', quantity: 1 }])
})

test('la recherche se ferme avec sa croix ou le bouton retour', async ({ page }) => {
  await signUpWithFreezers(page, ['Cuisine'])
  const drawer = page.getByRole('region', { name: 'Tiroir 2' })

  await field(page).click()
  await field(page).fill('pou')
  await suggestion(page, /^Blancs de poulet/).click()
  await expect(page.getByRole('heading', { name: 'Blancs de poulet' })).toBeVisible()
  await page.goBack()
  await expect(field(page)).toHaveValue('pou')
  await page.getByRole('button', { name: 'Fermer la recherche' }).click()
  await expect(drawer).toBeVisible()
  await expect(field(page)).toHaveValue('')

  await field(page).click()
  await expect(drawer).toBeHidden()
  await page.goBack()
  await expect(drawer).toBeVisible()
})

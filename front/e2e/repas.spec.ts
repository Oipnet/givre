import type { Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { MealIdea } from '../shared/types/meal'
import { answerMeals, openWith, readItems } from './helpers'

const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const drawer = (page: Page) => page.getByRole('region', { name: 'Tiroir 1 (haut)' })
const quantity = (page: Page, name: string) => page.getByRole('textbox', { name: `Quantité, ${name}` })

const stock = [{ name: 'Soupe de potiron', quantity: 3 }, { name: 'Baguettes', quantity: 1 }, { name: 'Petits pois', quantity: 2 }]
const soup: MealIdea = {
  name: 'Soupe et tartines',
  minutes: 15,
  products: [{ name: 'Soupe de potiron', quantity: 1, perPerson: true }, { name: 'Baguettes', quantity: 1, perPerson: false }, { name: 'Petits pois', quantity: 0, perPerson: false }],
  extras: ['Fromage frais', 'Beurre'],
  steps: ['Réchauffer la soupe.', 'Passer la baguette au four.'],
}
const peas: MealIdea = { name: 'Risotto aux petits pois', minutes: 30, products: [{ name: 'Petits pois', quantity: 1, perPerson: false }], extras: ['Riz'], steps: ['Cuire le riz.'] }

test('choisir une idée, la cuisiner, sortir ses produits puis tout annuler', async ({ page }) => {
  const requests = await answerMeals(page, [peas, soup])
  await openWith(page, stock)
  await button(page, 'Idées de repas').click()

  // La plus urgente est en premier, quel que soit l'ordre reçu.
  await expect(page.getByRole('button', { name: / min/ })).toHaveText([/Soupe et tartines/, /Risotto/])
  expect(requests).toHaveLength(1)
  expect(requests[0]).toMatchObject({ people: 2, wish: 'any', avoid: [] })
  expect(requests[0]!.products.map(({ name, quantity }) => [name, quantity])).toEqual(stock.map(({ name, quantity }) => [name, quantity]))

  await page.getByRole('button', { name: 'Un de plus, Personnes' }).click()
  await page.getByRole('button', { name: /Soupe et tartines/ }).click()
  await expect(page.getByRole('heading', { name: 'Soupe et tartines' })).toBeVisible()
  await expect(page.getByText('15 min, pour 3 personnes')).toBeVisible()
  await expect(page.getByText('Fromage frais, Beurre')).toBeVisible()
  await expect(page.getByRole('listitem')).toHaveText(soup.steps)
  await expect(page.getByText(/Recette proposée par une IA/)).toBeVisible()
  await expect(quantity(page, 'Soupe de potiron')).toHaveValue('3')
  await expect(quantity(page, 'Petits pois')).toHaveValue('0')
  await expect(page.getByText(/Entamé, il reste au congélateur/)).toBeVisible()

  await page.getByRole('button', { name: 'Un de moins, Soupe de potiron' }).click()
  await button(page, 'Sortir 3 du stock').click()
  await expect(page).toHaveURL('/')
  await expect(page.getByText('3 sortis pour le repas')).toBeVisible()
  await expect(drawer(page)).toContainText(/1\s*Soupe de potiron/)
  await expect(drawer(page)).not.toContainText('Baguettes')

  await button(page, 'Annuler').click()
  await expect(drawer(page)).toContainText(/3\s*Soupe de potiron/)
  await expect(drawer(page)).toContainText(/1\s*Baguettes/)
  expect((await readItems(page)).map(({ name, balance }) => [name, balance]).sort()).toEqual(stock.map(({ name, quantity }) => [name, quantity]).sort())
})

test('sans rien à prendre, le bouton ne sort rien', async ({ page }) => {
  await answerMeals(page, [{ ...soup, products: [{ name: 'Petits pois', quantity: 0, perPerson: false }] }])
  await openWith(page, stock)
  await button(page, 'Idées de repas').click()
  await page.getByRole('button', { name: /Soupe et tartines/ }).click()
  await expect(button(page, 'Rien à sortir du stock')).toBeDisabled()
})

test('les idées du jour restent, d’autres se demandent, selon l’envie', async ({ page }) => {
  const requests = await answerMeals(page, [soup], [peas], [])
  await openWith(page, stock)
  await button(page, 'Idées de repas').click()
  await page.getByRole('button', { name: /Soupe et tartines/ }).click()

  await expect(page.getByRole('heading', { name: 'Soupe et tartines' })).toBeVisible()

  // Revenir, ou rouvrir l'appli, ne demande rien de nouveau.
  await page.goBack()
  await expect(page.getByRole('button', { name: /Soupe et tartines/ })).toBeVisible()
  await page.reload()
  await expect(page.getByRole('button', { name: /Soupe et tartines/ })).toBeVisible()
  expect(requests).toHaveLength(1)

  await button(page, 'D’autres idées').click()
  await expect(page.getByRole('button', { name: /Risotto/ })).toBeVisible()
  expect(requests[1]).toMatchObject({ avoid: ['Soupe et tartines'] })

  await button(page, 'Sans viande').click()
  await expect(page.getByText('Pas d’idée avec ce qu’il reste. Essayez une autre envie.')).toBeVisible()
  await expect(button(page, 'Sans viande')).toHaveAttribute('aria-pressed', 'true')
  expect(requests[2]).toMatchObject({ wish: 'meatless', avoid: ['Soupe et tartines', 'Risotto aux petits pois'] })
})

test('sans réseau, les dernières idées se lisent encore', async ({ page }) => {
  await answerMeals(page, [soup])
  await openWith(page, stock)
  await button(page, 'Idées de repas').click()
  await expect(page.getByRole('button', { name: /Soupe et tartines/ })).toBeVisible()

  await page.route('**/api/**', route => route.abort())
  await page.reload()
  await expect(page.getByText('Hors ligne, idées d’aujourd’hui')).toBeVisible()
  await expect(page.getByText('Il faut du réseau pour en demander d’autres.')).toBeVisible()
  await expect(button(page, 'D’autres idées')).toBeHidden()
  await page.getByRole('button', { name: /Soupe et tartines/ }).click()
  await button(page, 'Sortir 3 du stock').click()
  await expect(page.getByText('3 sortis pour le repas')).toBeVisible()
})

test('une panne se dit, et une recherche s’abandonne', async ({ page }) => {
  const answers: (() => void)[] = []
  await page.route('**/api/households/*/meal-ideas', route => new Promise<void>((resolve) => {
    answers.push(() => resolve(route.fulfill({ status: 503, json: { message: 'Indisponible' } })))
  }))
  await openWith(page, stock)
  await button(page, 'Idées de repas').click()
  await expect(page.getByText('Je cherche des idées avec')).toBeVisible()
  await expect.poll(() => answers.length).toBe(1)
  await button(page, 'Annuler la recherche').click()
  await expect(page).toHaveURL('/')

  await button(page, 'Idées de repas').click()
  await expect.poll(() => answers.length).toBe(2)
  answers[1]!()
  await expect(page.getByText('La recherche d’idées ne répond pas. Réessayez plus tard.')).toBeVisible()
  await expect(button(page, 'Réessayer')).toBeVisible()
})

import type { Locator, Page } from '@playwright/test'
import { expect, test } from '@playwright/test'
import type { Freezer } from '../shared/types/household'

// Seule la mise en page est vérifiée ici : les réponses du serveur sont simulées.
const freezers: Freezer[] = [
  { id: 'cuisine', name: 'Cuisine', compartments: [{ id: 'c1', name: 'Tiroir 1 (haut)' }, { id: 'c2', name: 'Tiroir 2 (bas)' }] },
  { id: 'garage', name: 'Garage', compartments: [{ id: 'g1', name: 'Tiroir' }] },
]
const responses = {
  '/api/me': { id: 'arnaud', email: 'arnaud@example.com', firstName: 'Arnaud' },
  '/api/households': [{ id: 'foyer', name: 'La maison' }],
  '/api/households/foyer/freezers': freezers,
  '/api/households/foyer/items': [],
  '/api/households/foyer/invitations': [],
  '/api/households/foyer/members': [{ id: 'm1', userId: 'arnaud', firstName: 'Arnaud', role: 'owner' }],
}

async function signIn(page: Page, changes: Partial<Record<keyof typeof responses, unknown>> = {}) {
  for (const [path, json] of Object.entries({ ...responses, ...changes })) {
    await page.route(url => url.pathname === path, route => route.fulfill({ json }))
  }
}

async function box(locator: Locator) {
  await expect(locator).toBeVisible()
  return (await locator.boundingBox())!
}

async function expectSideBySide(left: Locator, right: Locator) {
  const [a, b] = [await box(left), await box(right)]
  expect(a.x + a.width).toBeLessThanOrEqual(b.x)
}

test('la connexion place le formulaire à côté du dessin', async ({ page }) => {
  await page.goto('/connexion')

  await expectSideBySide(page.getByRole('banner'), page.getByRole('textbox', { name: 'Votre email' }))
  expect((await box(page.getByRole('banner'))).height).toBe(page.viewportSize()!.height)
})

test('l’assistant garde son bouton sous le contenu', async ({ page }) => {
  await signIn(page, { '/api/households': [] })
  await page.goto('/bienvenue')

  const field = page.getByRole('textbox', { name: 'Nom du foyer' })
  const next = page.getByRole('button', { name: 'Continuer' })
  await expectSideBySide(page.getByRole('banner'), next)
  expect((await box(next)).y - (await box(field)).y).toBeLessThan(300)
})

test('le foyer montre ses membres et ses congélateurs côte à côte', async ({ page }) => {
  await signIn(page)
  await page.goto('/foyer')

  await expectSideBySide(page.getByRole('heading', { name: 'Membres' }), page.getByRole('heading', { name: 'Congélateurs' }))
  await page.getByRole('link', { name: /^Garage/ }).click()
  await expect(page).toHaveURL('/congelateurs/garage')
})

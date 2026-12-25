import type { Page } from '@playwright/test'
import type { SyncResponse } from '../shared/types/sync'
import { expect, test } from '@playwright/test'
import { answerSync, signUp, signUpWithFreezers } from './helpers'

/** Un foyer avec deux congélateurs, « Cuisine » et « Garage ». Rend aussi les emplacements par « congélateur, emplacement ». */
async function openHousehold(page: Page) {
  await signUp(page)
  const next = page.getByRole('button', { name: 'Continuer' })
  await next.click()
  await page.getByRole('button', { name: 'Cuisine', exact: true }).click()
  await page.getByRole('button', { name: 'Garage', exact: true }).click()
  await next.click()
  const synchronized = page.waitForResponse(response => response.url().endsWith('/sync'))
  await page.getByRole('button', { name: 'Ouvrir Givre' }).click()

  const { freezers } = await (await synchronized).json() as SyncResponse
  const compartments: Record<string, string> = {}
  for (const freezer of freezers) {
    for (const { id, name } of freezer.compartments) compartments[`${freezer.name}, ${name}`] = id
  }
  return { freezers, compartments }
}

/** Jour au format AAAA-MM-JJ, à tant de jours du 24 décembre 2026. */
const day = (offset: number) => new Date(Date.UTC(2026, 11, 24 + offset)).toISOString().slice(0, 10)

test('l’accueil montre ce que contient chaque tiroir', async ({ page }) => {
  const { freezers, compartments } = await openHousehold(page)
  await expect(page.getByRole('region', { name: 'Tiroir 1 (haut)' })).toContainText('C’est vide.')

  // Les articles sont simulés pour fixer leurs dates.
  const item = (place: string, name: string, quantity: number, bestBefore: string) => ({
    id: crypto.randomUUID(),
    compartmentId: compartments[place]!,
    name,
    category: 'other' as const,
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
  await page.clock.setFixedTime('2026-12-24T18:00:00+01:00')
  await answerSync(page, {
    freezers,
    items: [
      item('Cuisine, Tiroir 1 (haut)', 'Petits pois', 12, day(200)),
      item('Cuisine, Tiroir 1 (haut)', 'Steaks hachés', 4, day(14)),
      item('Cuisine, Tiroir 1 (haut)', 'Soupe de potiron', 3, day(-4)),
      item('Cuisine, Tiroir 2', 'Lasagnes', 0, day(10)),
      item('Garage, Tiroir 3 (bas)', 'Pavés de saumon', 2, day(100)),
    ],
  })
  await page.reload()

  const top = page.getByRole('region', { name: 'Tiroir 1 (haut)' })
  await expect(top).toHaveText(/3\s*Soupe de potiron\s*Dépassé de 4 j.*4\s*Steaks hachés\s*Encore 14 j.*12\s*Petits pois\s*Jusqu’à juil\. 2027/)
  await expect(page.getByRole('region', { name: 'Tiroir 2' })).toContainText('C’est vide.')
  await expect(page.getByText('Lasagnes')).toBeHidden()

  await page.getByRole('button', { name: 'Garage' }).click()
  await expect(top).toContainText('C’est vide.')
  await expect(page.getByRole('region', { name: 'Tiroir 3 (bas)' })).toContainText('Pavés de saumon')
  await expect(page.getByText('Petits pois')).toBeHidden()
})

test('à la première ouverture, une panne ne fait pas croire que le congélateur est vide', async ({ page }) => {
  await page.route('**/api/households/*/sync', route => route.fulfill({
    status: 503,
    json: { message: 'Le service est momentanément indisponible.' },
  }))
  await signUpWithFreezers(page, ['Cuisine'])

  await expect(page.getByRole('main')).toContainText('Le service est momentanément indisponible.')
  await expect(page.getByRole('main').getByRole('region')).toHaveCount(0)
})
